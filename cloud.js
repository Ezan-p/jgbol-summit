// An empty event with a configured endpoint lets the organizer change the
// active competition without rebuilding Pages. Other sites retain local scores.
const eventKey = /^[a-zA-Z0-9_-]{1,64}$/
const configFile = '报名配置（data/signup.json）'
const statusApi = '报名状态接口（/api/summit/status）'
const offline = '当前处于离线状态，请联网后重试。'

// Only idempotent GETs use this retry budget. Never replay a submission.
class TransientReadError extends Error {}

async function readOnce(url, missing, label, signal, timeout) {
  if (navigator.onLine === false) throw Error(offline)
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (signal?.aborted) cancel()
  signal?.addEventListener('abort', cancel, {once:true})
  const timer = setTimeout(cancel, timeout)
  let response, body
  try {
    response = await fetch(url, {
      cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
      signal:controller.signal,
    })
    if (response.ok) body = await response.text()
  } catch (err) {
    if (signal?.aborted) throw err
    if (navigator.onLine === false) throw Error(offline)
    if (controller.signal.aborted) throw new TransientReadError(label + '请求超时，请稍后重试。')
    throw new TransientReadError('无法连接' + label + '，请检查网络后重试。')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
  if (missing && response.status === 404) return null
  if (!response.ok) {
    const message = label + '请求失败（HTTP ' + response.status + '），请稍后重试。'
    if ([408, 502, 503, 504, 520, 521, 522, 523, 524].includes(response.status)) throw new TransientReadError(message)
    throw Error(message)
  }
  try { return JSON.parse(body) }
  catch { throw Error(label + '返回的 JSON 格式异常，请联系主办方。') }
}

// Remember only the working transport for this page. The canonical origin
// remains the key for existing drafts, identities and score snapshots.
const routes = new Map()
// On a slow connection the first route may still be the only reachable one.
// Keep it alive when trying the other host. No POST ever uses this function.
async function routedRead(config, path, missing, label, signal, onRetry) {
  const first = config.route
  const other = first === config.gateway ? config.origin : config.gateway
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (signal?.aborted) cancel()
  signal?.addEventListener('abort', cancel, {once:true})
  let timer
  const fetchFrom = async (route, timeout) => {
    const value = await readOnce(route + path, missing, label, controller.signal, timeout)
    return {route, value}
  }
  try {
    const pending = fetchFrom(first, 20000)
    const slow = new Promise(resolve => { timer = setTimeout(resolve, 3500) })
    let result
    try {
      result = await Promise.race([pending, slow])
    } catch (err) {
      if (!(err instanceof TransientReadError) || signal?.aborted || navigator.onLine === false) throw err
    }
    if (!result) {
      onRetry?.()
      try {
        result = await Promise.any([pending, fetchFrom(other, 16500)])
      } catch (err) {
        throw err.errors?.[0] || err
      }
    }
    config.route = result.route
    routes.set(config.origin, result.route)
    return result.value
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
    cancel()
  }
}

async function json(path, missing = false, label = '公开赛果', signal, onRetry, config) {
  if (config?.gateway) return routedRead(config, path, missing, label, signal, onRetry)
  const url = (config?.origin || '') + path
  try {
    return await readOnce(url, missing, label, signal, 5000)
  } catch (err) {
    if (!(err instanceof TransientReadError) || signal?.aborted || navigator.onLine === false) throw err
    onRetry?.()
    await new Promise(resolve => setTimeout(resolve, 250 + Math.random() * 250))
    if (signal?.aborted) throw err
    return readOnce(url, missing, label, signal, 12000)
  }
}

function validatedOrigin(endpoint) {
  let base
  try { base = new URL(endpoint) }
  catch { throw Error(configFile + '中的报名地址无效，请联系主办方。') }
  const local = ['localhost','127.0.0.1','[::1]'].includes(base.hostname)
  if (!(base.protocol === 'https:' || (local && base.protocol === 'http:')) || base.username || base.password ||
      base.pathname !== '/' || base.search || base.hash)
    throw Error(configFile + '中的报名地址无效，请联系主办方。')
  return base.origin
}

export async function configuration(signal, onRetry) {
  const config = await json('./data/signup.json', false, configFile, signal, onRetry)
  if (typeof config?.endpoint !== 'string' || typeof config.event !== 'string' ||
      (config.event && (!config.endpoint || !eventKey.test(config.event))))
    throw Error(configFile + '格式异常，请联系主办方。')
  const {event, endpoint} = config
  if (!endpoint) return {origin:'', event:'', cloud:false}
  const origin = validatedOrigin(endpoint)
  const gateway = !event && config.gateway ? validatedOrigin(config.gateway) : ''
  const route = gateway && routes.get(origin) !== origin ? gateway : origin
  return {origin, gateway, route, event, cloud:event === ''}
}

export async function signupStatus(config, signal, onRetry) {
  if (!config.origin) return null
  const state = await json('/api/summit/status', false, statusApi, signal, onRetry, config)
  if (typeof state?.event !== 'string' || typeof state.open !== 'boolean' ||
      ('name' in state && typeof state.name !== 'string') ||
      ('limit' in state && (!Number.isInteger(state.limit) || state.limit < 1)) ||
      !(eventKey.test(state.event) || (config.cloud && state.event === '' && !state.open)))
    throw Error(statusApi + '返回的数据格式异常，请联系主办方。')
  if (config.cloud && state.event === '' && !state.open) return null
  if (!config.cloud && state.event !== config.event) throw Error('报名配置与当前赛事不匹配，请联系主办方。')
  return {...config, event:state.event, name:state.name || state.event, open:state.open}
}

export function readPublic(config, path, missing = false) {
  const file = '/data/' + path + '.json'
  return config.cloud ? json(file, missing, '公开赛果', null, null, config) : json('.' + file, missing)
}

export async function readSchedule(config, eventId) {
  let id = eventId
  if (id === null) {
    // Older Workers ignore the query and return the same summary as static sites.
    const current = config.cloud ? await json('/data/current.json?full=1', false, '公开赛果', null, null, config)
                                 : await readPublic(config, 'current')
    if (current?.waiting) return {waiting:true}
    id = current?.event
    if (!/^[a-f0-9]{16}$/.test(id)) throw Error('无效的当届赛程')
    if (Array.isArray(current.matches)) return current
  }
  if (!/^[a-f0-9]{16}$/.test(id)) return null
  const value = await readPublic(config, 'events/' + id, true)
  if (value && value.event !== id) throw Error('赛事编号不匹配')
  return value
}

// Only poll while visible. Avoid a burst when focus, connectivity and the timer
// change together. The manual refresh button never has to wait for a timer.
export function watch(update, {button, interval = 60000} = {}) {
  let timer, busy = false, last = 0
  async function refresh(manual = false) {
    clearTimeout(timer)
    if (busy || document.hidden) return
    const delay = last + 10000 - Date.now()
    if (!manual && delay > 0) {
      timer = setTimeout(refresh, delay)
      return
    }
    busy = true
    if (button) button.disabled = true
    try {
      await update()
    } finally {
      if (button) button.disabled = false
      busy = false
      last = Date.now()
      if (!document.hidden) timer = setTimeout(refresh, interval)
    }
  }
  if (button) button.onclick = () => refresh(true)
  document.addEventListener('visibilitychange', () => refresh())
  window.addEventListener('online', () => refresh())
  refresh()
}
