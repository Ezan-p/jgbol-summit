const text = id => document.getElementById(id)
const help = document.querySelector('dialog')
text('help').onclick = () => help.showModal()
help.onclick = event => {
  if(event.target === help && !help.matches(':hover')) help.close()
}
async function json(url) {
  const req = await fetch(url, {credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout?.(6000)})
  if (!req.ok) throw Error()
  return req.json()
}
async function update(){
  if (document.hidden) return
  try {
    const info = await json('data/current.json')
    if (!info.waiting) {
      text('event').textContent = `${info.name} · ${info.stage}　${info.done}/${info.total} 场`
      const rank = !info.next
      text('schedule').href = rank ? 'scores.html#ranking' : 'scores.html#group'
      text('schedule').querySelector('span').textContent = rank ? '最终排名' : info.done ? '赛事中心' : '查看分组'
    } else {
      text('event').textContent = '阵容工坊开放中'
      text('schedule').href = 'scores.html'
      text('schedule').querySelector('span').textContent = '赛事中心'
    }
  } catch { text('event').textContent = '暂未取得赛程' }
  try {
    const config = await json('data/signup.json')
    if (!config.endpoint) {
      text('signup').textContent = '暂未开放报名'
      return
    }
    const state = await json(config.endpoint + '/api/summit/status')
    if (state.event !== config.event) throw Error()
    text('signup').textContent = state.open ? '报名中 · 进入工坊提交阵容' : '报名已截止'
  } catch { text('signup').textContent = '报名服务暂不可用' }
}
update()
setInterval(update,60000)
document.addEventListener('visibilitychange',update)
