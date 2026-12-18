// Do not install from a file URL. Static modules need the local preview or HTTPS.
if (location.protocol === 'file:') {
  const warning = document.createElement('p')
  warning.textContent = '请双击项目中的「启动巅峰论道赛独立站.command」，通过本机预览打开阵容工坊和赛事中心。'
  warning.style.cssText = 'padding:12px 5%;background:#472914;color:#fff5dc;text-align:center;margin:0'
  document.body.prepend(warning)
  document.querySelector('#loading')?.remove()
} else if ('serviceWorker' in navigator && isSecureContext) {
  const register = () => navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'})
  const template = document.querySelector('#offline-screen')
  if (template) setupWorkshop(template, register)
  else register().catch(() => {})
} else if (location.pathname.endsWith('/editor.html')) {
  const warning = document.createElement('p')
  warning.className = 'cache-status'
  warning.textContent = '当前浏览器环境不支持离线缓存，请保持站点连接。'
  document.querySelector('header').after(warning)
}

function setupWorkshop(template, register) {
  const workers = navigator.serviceWorker
  const status = document.createElement('button')
  status.className = 'cache-status'
  status.type = 'button'
  status.title = '首次加载后可离线编辑，报名需联网'
  document.querySelector('header').after(status)

  const screen = template.content.querySelector('dialog')
  const title = screen.querySelector('h2')
  const track = screen.querySelector('.offline-track')
  const count = screen.querySelector('.offline-progress')
  const engine = screen.querySelector('.offline-engine')
  const retry = screen.querySelector('.primary')
  const tip = screen.querySelector('p')
  const hint = tip.textContent
  let foreground = true
  let changed = false
  let timer

  function dismiss() {
    foreground = false
    screen.close()
    screen.remove()
  }
  function show() {
    if (!foreground || screen.open) return
    document.body.append(screen)
    screen.showModal()
  }
  screen.querySelector('.enter').onclick = dismiss
  screen.oncancel = dismiss
  screen.onkeydown = event => event.stopPropagation()

  let cacheReady = false
  let engineState = 'waiting'

  function finish() {
    if (changed || !cacheReady) return
    if (engineState === 'failed') return fail(true)
    if (engineState !== 'ready') {
      status.textContent = engine.textContent
      return
    }
    status.textContent = '离线编辑已就绪'
    dismiss()
  }

  async function startEngine() {
    if (engineState !== 'waiting') return
    engineState = 'starting'
    engine.textContent = '正在启动战力引擎…'
    try {
      const {warmup} = await import('./engine.js')
      await warmup(({stage, percent}) => {
        if (stage === 'files') engine.textContent = '读取战力引擎文件　' + percent + '%'
        if (stage === 'init') engine.textContent = '正在初始化战力引擎…'
        if (stage === 'rules') engine.textContent = '正在载入战力规则…'
        if (cacheReady && !changed) status.textContent = engine.textContent
      })
      engineState = 'ready'
      engine.textContent = '战力引擎已就绪'
    } catch {
      engineState = 'failed'
      engine.textContent = '战力引擎启动失败'
    }
    finish()
  }

  function fail(engineFailed = false) {
    if (changed) return
    clearTimeout(timer)
    status.textContent = engineFailed ? '战力引擎启动失败，点击重试' : '离线资源未完整缓存，点击重试'
    title.textContent = engineFailed ? '战力引擎启动失败' : '离线资源尚未备齐'
    tip.textContent = engineFailed ? '请重试，或先进入工坊查看已保存的阵容。' : '请检查网络和本机存储空间，或先联网使用工坊。'
    track.hidden = count.hidden = engine.hidden = true
    retry.hidden = false
  }

  async function prepare() {
    title.textContent = '正在准备阵容工坊'
    tip.textContent = hint
    track.hidden = count.hidden = engine.hidden = false
    retry.hidden = true
    if (engineState === 'failed') engineState = 'waiting'
    if (cacheReady) {
      startEngine()
      return finish()
    }
    track.removeAttribute('aria-valuenow')
    status.textContent = count.textContent = '正在检查本机缓存…'
    // A failed installation can leave workers.ready pending indefinitely.
    clearTimeout(timer)
    timer = setTimeout(() => fail(), 30000)
    try {
      let worker = workers.controller
      if (!worker) {
        show()
        if (!await register()) {
          fail()
          return dismiss()
        }
        // ready can resolve before clients.claim() controls a direct visit.
        worker = (await workers.ready).active
      }
      worker.postMessage('prepare')
    } catch {
      fail()
    }
  }
  retry.onclick = prepare
  status.onclick = () => {
    if (changed) return location.replace('./update.html')
    if (cacheReady && engineState === 'ready') return
    foreground = true
    show()
    if (!retry.hidden) prepare()
  }
  workers.addEventListener('message', ({data, source}) => {
    if (changed || data?.source !== 'summit' || (workers.controller && source !== workers.controller)) return
    clearTimeout(timer)
    if (data.state === 'failed') return fail()
    if (!retry.hidden) return
    cacheReady = data.state === 'ready'
    if (!cacheReady) {
      show()
      status.textContent = data.text
    }
    const percent = Math.floor(100 * data.done / data.total)
    track.setAttribute('aria-valuenow', percent)
    track.style.setProperty('--done', percent + '%')
    count.textContent = percent + '%　·　已缓存 ' + data.done + ' / ' + data.total + ' 项'
    if (data.engineCached || cacheReady) startEngine()
    finish()
  })
  if (workers.controller) {
    // Check the current cache immediately. A warm visit needs no loading screen.
    workers.addEventListener('controllerchange', () => {
      changed = true
      clearTimeout(timer)
      dismiss()
      status.textContent = '工坊已更新，请等草稿保存后点击重新打开'
      status.title = '在当前浏览器保留已保存的阵容'
    })
    register().catch(() => {})
  }
  prepare()
}
