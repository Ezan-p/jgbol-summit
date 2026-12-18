// An empty event with a configured endpoint lets the organizer change the
// active competition without rebuilding Pages. Other sites retain local scores.
const eventKey = /^[a-zA-Z0-9_-]{1,64}$/
const configFile = '报名配置（data/signup.json）'
const statusApi = '报名状态接口（/api/summit/status）'
const offline = '当前处于离线状态，请联网后重试。'

async function json(url, missing = false, label = '公开赛果', signal) {
  if (navigator.onLine === false) throw Error(offline)
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (signal?.aborted) cancel()
  signal?.addEventListener('abort', cancel, {once:true})
  const timer = setTimeout(cancel, 10000)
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
    if (controller.signal.aborted) throw Error(label + '请求超时，请稍后重试。')
    throw Error('无法连接' + label + '，请检查网络后重试。')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
  if (missing && response.status === 404) return null
  if (!response.ok) throw Error(label + '请求失败（HTTP ' + response.status + '），请稍后重试。')
  try { return JSON.parse(body) }
  catch { throw Error(label + '返回的 JSON 格式异常，请联系主办方。') }
}

export async function configuration(signal) {
  const config = await json('./data/signup.json', false, configFile, signal)
  if (typeof config?.endpoint !== 'string' || typeof config.event !== 'string' ||
      (config.event && (!config.endpoint || !eventKey.test(config.event))))
    throw Error(configFile + '格式异常，请联系主办方。')
  const {event, endpoint} = config
  if (!endpoint) return {origin:'', event:'', cloud:false}
  let base
  try { base = new URL(endpoint) }
  catch { throw Error(configFile + '中的报名地址无效，请联系主办方。') }
  const local = ['localhost','127.0.0.1','[::1]'].includes(base.hostname)
  if (!(base.protocol === 'https:' || (local && base.protocol === 'http:')) || base.username || base.password ||
      base.pathname !== '/' || base.search || base.hash)
    throw Error(configFile + '中的报名地址无效，请联系主办方。')
  return {origin:base.origin, event, cloud:event === ''}
}

export async function signupStatus(config, signal) {
  if (!config.origin) return null
  const state = await json(config.origin + '/api/summit/status', false, statusApi, signal)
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
  return json((config.cloud ? config.origin : '.') + '/data/' + path + '.json', missing)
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
