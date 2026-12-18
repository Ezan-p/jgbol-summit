// An empty event with a configured endpoint lets the organizer change the
// active competition without rebuilding Pages. Other sites retain local scores.
const eventKey = /^[a-zA-Z0-9_-]{1,64}$/

async function json(url, missing = false) {
  const response = await fetch(url, {
    cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
    signal:AbortSignal.timeout?.(10000),
  })
  if (missing && response.status === 404) return null
  if (!response.ok) throw Error('无法读取赛事信息')
  return response.json()
}

export async function configuration() {
  const {event, endpoint} = await json('./data/signup.json')
  if (!endpoint) return {origin:'', event:'', cloud:false}
  const base = new URL(endpoint)
  const local = ['localhost','127.0.0.1','[::1]'].includes(base.hostname)
  if (!(base.protocol === 'https:' || (local && base.protocol === 'http:')) || base.username || base.password ||
      base.pathname !== '/' || base.search || base.hash || typeof event !== 'string' || (event && !eventKey.test(event)))
    throw Error('报名地址无效，请联系主办方。')
  return {origin:base.origin, event, cloud:event === ''}
}

export async function signupStatus(config) {
  if (!config.origin) return null
  const state = await json(config.origin + '/api/summit/status')
  if (config.cloud && state.event === '' && !state.open) return null
  if (typeof state.event !== 'string' || !eventKey.test(state.event) || typeof state.open !== 'boolean' ||
      (!config.cloud && state.event !== config.event)) throw Error('赛事信息不匹配，请刷新页面。')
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
