import {esc} from './panel.js'
import {competitionEntries, reconcile, requestId} from './drafts.js'

async function endpoint() {
  const res = await fetch('./data/signup.json', {cache:'no-store', credentials:'omit'})
  if (!res.ok) throw Error('无法读取报名信息。联网后可重试。')
  const config = await res.json()
  if (!config.endpoint) return null
  const base = new URL(config.endpoint)
  const local = ['localhost','127.0.0.1','[::1]'].includes(base.hostname)
  if (!(base.protocol === 'https:' || (local && base.protocol === 'http:')) || base.username || base.password ||
      base.pathname !== '/' || base.search || base.hash || !/^[\w-]{1,64}$/.test(config.event))
    throw Error('赛事报名地址无效，请联系主办方。')
  return {event:config.event, origin:base.origin}
}

async function request(config, action, data) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  let response, output
  try {
    response = await fetch(config.origin+'/api/summit/'+action, {
      method:'POST', mode:'cors', credentials:'omit', cache:'no-store',
      redirect:'error', referrerPolicy:'no-referrer', signal:controller.signal,
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...data,event:config.event}),
    })
    output = await response.json()
  } catch {
    throw Error(action === 'submit' ? '未收到报名回执，请用同一参赛码查询结果后再试。'
      : '未连接到报名服务。请检查网络和报名时间，草稿仍保存在本机。')
  } finally { clearTimeout(timer) }
  if (!response.ok) throw Error(output.error || '报名请求失败，请稍后重试。')
  if (output.event !== config.event || !Array.isArray(output.entries)) throw Error('赛事信息不匹配，请刷新页面。')
  return output
}

// The organizer issues a code through a separate channel. It exists only
// in this dialog and the POST body. No query parameters or browser storage.
export async function enroll({rows, dialog, record, sync}) {
  const title = rows.length ? '提交参赛' : '查询报名'
  dialog(title, '<p>正在读取报名信息…</p>')
  const modal = document.querySelector('#modal')
  const waiting = modal.querySelector('p')
  let config
  try { config = await endpoint() }
  catch { waiting.textContent = '暂时无法取得报名信息。请检查网络后重试，草稿仍保存在本机。'; return }
  if (!modal.open || !waiting.isConnected) return
  if (!config) {
    waiting.textContent = '当前未开放线上报名。你可以继续编辑草稿，报名开放后再来提交。'
    return
  }
  dialog(title, `<div class="online-signup">
    <small>赛事　${esc(config.event)} · ${esc(config.origin)}</small>
    ${rows.map(record).join('')}
    <form autocomplete="off">
      <label>参赛码<input type="password" autocomplete="off" placeholder="输入主办方发放的 JGB- 参赛码" maxlength="40" required></label>
      <button type="submit">查询已报名阵容和剩余名额</button>
    </form>
    <p class="hint">参赛码仅用于本次核验，不会保存在草稿中。</p>
    <div class="receipts" role="status"></div>
    <p class="lock-note" hidden>确认后会发送以上玩家资料与阵容，主办方将复算战力。提交成功后无法修改或撤回。</p>
    <button class="primary" id="finalize" hidden>确认参赛</button>
    <button data-act="contest:list">返回我的阵容</button>
  </div>`,true)
  const scope = modal.querySelector('.online-signup')
  const form = scope.querySelector('form')
  const input = form.querySelector('input')
  const submit = scope.querySelector('#finalize')
  const note = scope.querySelector('.lock-note')
  const status = scope.querySelector('.receipts')
  const hidden = () => { submit.hidden = true; note.hidden = true }
  input.oninput = () => {hidden(); status.textContent = ''}
  const guard = event => { if (input.disabled) event.preventDefault() }
  modal.addEventListener('cancel', guard)
  modal.addEventListener('close', () => {
    input.value = ''
    modal.removeEventListener('cancel', guard)
  }, {once:true})
  const run = async action => {
    const code = input.value.trim()
    hidden()
    if (!/^JGB-[A-Za-z0-9_-]{24}$/.test(code)) {
      status.textContent = '参赛码格式错误，请检查大小写和字符数。'
      return
    }
    const sending = action === 'submit'
    const controls = modal.querySelectorAll('button, input')
    for (const control of controls) control.disabled = true
    status.textContent = sending ? '正在提交并复核阵容…' : '正在查询名额…'
    try {
      const data = {code}
      if (sending) data.entries = await competitionEntries(rows)
      const result = await request(config,action,data)
      const receipts = result.entries
      const room = result.limit - receipts.length
      const matches = rows.filter(row => receipts.some(receipt => receipt.id === requestId(row)))
      try { sync(await reconcile(config.event,receipts)) }
      catch {
        status.textContent = '已收到赛事回执，但无法更新本机记录。请检查存储空间后用原参赛码查询，避免重复报名。'
        return
      }
      let info = `已参赛 ${receipts.length} / ${result.limit} 套，剩余 ${room} 个名额。`
      if (matches.length && matches.length === rows.length) {
        info = sending ? '报名成功，请保留参赛码以便查询。' : '所选阵容已报名。'
        input.value = ''
      } else if (!result.open) info += ' 报名已关闭。'
      else if (matches.length) info += ' 部分阵容已报名，请重新选择。'
      else if (room < rows.length) info += ' 名额不足，请重新选择。'
      else if (rows.length && !sending) {
        note.hidden = false
        submit.hidden = false
        submit.textContent = `确认参赛（${rows.length} 套）`
      }
      status.innerHTML = `<strong>${esc(info)}</strong>` + receipts.map(r =>
        `<div>第 ${esc(r.slot)} 套　${esc(r.name)} · ${esc(r.lineup_style)}　战力 ${Number(r.power).toLocaleString('zh-CN')}</div>`).join('')
    } catch (err) { status.textContent = err.message }
    finally { for (const control of controls) control.disabled = false }
  }
  form.onsubmit = e => { e.preventDefault(); run('list') }
  submit.onclick = () => run('submit')
}
