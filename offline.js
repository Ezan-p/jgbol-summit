// Do not install from a file URL. Static modules need the local preview or HTTPS.
if (location.protocol === 'file:') {
  const warning = document.createElement('p')
  warning.textContent = '请双击项目中的「启动巅峰论道赛独立站.command」，通过本机预览打开阵容工坊和赛事中心。'
  warning.style.cssText = 'padding:12px 5%;background:#472914;color:#fff5dc;text-align:center;margin:0'
  document.body.prepend(warning)
  document.querySelector('#loading')?.remove()
} else if ('serviceWorker' in navigator && isSecureContext) {
  const editing = location.pathname.endsWith('/editor.html')
  const status = editing && document.createElement('button')
  if (editing) {
    status.className = 'cache-status'
    status.textContent = '准备离线资源…'
    status.type = 'button'
    status.title = '首次加载后可离线编辑，报名需联网'
    document.querySelector('header').after(status)
    status.onclick = () => {
      if (!navigator.serviceWorker.controller) return location.reload()
      status.textContent = '检查离线资源…'
      navigator.serviceWorker.controller.postMessage('prepare')
    }
    navigator.serviceWorker.onmessage = ({data}) => {
      if (data?.source === 'summit') status.textContent = data.text
    }
  }
  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(async () => {
    if (editing) (await navigator.serviceWorker.ready).active.postMessage('prepare')
  }).catch(() => {
    if(editing) status.textContent = '离线资源未就绪，请联网刷新'
  })
} else if (location.pathname.endsWith('/editor.html')) {
  const warning = document.createElement('p')
  warning.className = 'cache-status'
  warning.textContent = '当前浏览器环境不支持离线缓存，请保持站点连接。'
  document.querySelector('header').after(warning)
}
