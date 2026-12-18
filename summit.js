import {configuration, readPublic, signupStatus, watch} from './cloud.js'

const text = id => document.getElementById(id)
const help = document.querySelector('dialog')
text('help').onclick = () => help.showModal()
help.onclick = event => {
  if (event.target === help && !help.matches(':hover')) help.close()
}

function schedule(info) {
  const rank = info && !info.waiting && !info.next
  const groups = info && !info.waiting && !info.done
  text('schedule').href = rank ? 'scores.html#ranking' : groups ? 'scores.html#group' : 'scores.html'
  text('schedule').querySelector('span').textContent = rank ? '最终排名' : groups ? '查看分组' : '赛事中心'
  text('event').textContent = !info ? '暂未取得赛程' : info.waiting ? '阵容工坊开放中'
    : `${info.name} · ${info.stage}　${info.done}/${info.total} 场`
}

async function showSignup(config) {
  try {
    const state = await signupStatus(config)
    const name = state?.cloud ? state.name + ' · ' : ''
    text('signup').textContent = !state ? '暂未开放报名'
      : name + (state.open ? '报名中 · 进入工坊提交阵容' : '报名已截止')
  } catch {
    text('signup').textContent = '报名服务暂不可用'
  }
}

watch(async () => {
  let config
  try {
    config = await configuration()
  } catch {
    schedule(null)
    text('signup').textContent = '报名服务暂不可用'
    return
  }
  // Paint independently but keep the poll locked until both reads finish.
  await Promise.all([readPublic(config, 'current').then(schedule, () => schedule(null)), showSignup(config)])
})
