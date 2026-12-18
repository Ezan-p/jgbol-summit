import {esc} from './panel.js'
import {competitionEntries, reconcile, requestId, reviews, reviewLabel} from './drafts.js'
import {configuration, signupStatus} from './cloud.js'

let loading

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
  if (output.event !== config.event || typeof output.open !== 'boolean' ||
      !Number.isInteger(output.limit) || !Array.isArray(output.entries) ||
      output.entries.some(row => !row?.submitted || (config.cloud && !Object.hasOwn(reviews,row.review))))
    throw Error('赛事回执无效，请重新查询。')
  return output
}

// The organizer issues a code through a separate channel. It exists only
// in this dialog and the POST body. No query parameters or browser storage.
export async function enroll(options) {
  const {rows, dialog, record, sync} = options
  const title = rows.length ? '提交参赛' : '查询报名'
  loading?.abort()
  const controller = new AbortController()
  loading = controller
  dialog(title, '<p class="signup-status" role="status">正在读取报名信息…</p><button id="retry-signup" type="button" class="primary" hidden>重试</button>')
  const modal = document.querySelector('#modal')
  const waiting = modal.querySelector('.signup-status')
  const retry = modal.querySelector('#retry-signup')
  const current = () => modal.open && waiting.isConnected && !controller.signal.aborted
  const cancel = () => { if (!modal.open || !waiting.isConnected) controller.abort() }
  modal.addEventListener('close',cancel)
  let config
  try {
    const site = await configuration(controller.signal)
    if (!current()) return
    config = site.cloud ? await signupStatus(site,controller.signal) : site.origin ? site : null
  } catch (err) {
    if (!current()) return
    waiting.textContent = err.message + (rows.length ? `已保留所选的 ${rows.length} 套阵容。` : '草稿仍保存在本机。')
    retry.hidden = false
    retry.onclick = () => {
      if (!current() || retry.disabled) return
      retry.disabled = true
      enroll(options)
    }
    return
  } finally {
    modal.removeEventListener('close',cancel)
    if (loading === controller) loading = null
  }
  if (!current()) return
  if (!config) {
    waiting.textContent = '当前未开放线上报名。你可以继续编辑草稿，报名开放后再来提交。'
    return
  }
  const notice = config.cloud ? '提交后原稿只读，复核通过后报名才生效。' : '提交成功后无法修改或撤回。'
  dialog(title, `<div class="online-signup">
    ${config.cloud ? `<strong>${esc(config.name)} · ${config.open?'报名中':'报名已截止，可查询回执'}</strong>` : ''}
    <small>赛事　${esc(config.event)} · ${esc(config.origin)}</small>
    ${rows.map(record).join('')}
    <form autocomplete="off">
      <label>参赛码<input type="password" autocomplete="off" placeholder="输入主办方发放的 JGB- 参赛码" maxlength="40" required></label>
      <button type="submit">查询已报名阵容和剩余名额</button>
    </form>
    <p class="hint">参赛码仅用于本次核验，不会保存在草稿中。</p>
    <div class="receipts" role="status"></div>
    <p class="lock-note" hidden>确认后会发送以上玩家资料与阵容，主办方将复算战力。${notice}</p>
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
  const guard = event => { if (scope.isConnected && input.disabled) event.preventDefault() }
  modal.addEventListener('cancel', guard)
  modal.addEventListener('close', () => {
    input.value = ''
    modal.removeEventListener('cancel', guard)
  }, {once:true})
  const run = async action => {
    if (!modal.open || !scope.isConnected || input.disabled || (action === 'submit' && submit.hidden)) return
    const code = input.value.trim()
    hidden()
    if (!/^JGB-[A-Za-z0-9_-]{24}$/.test(code)) {
      status.textContent = '参赛码格式错误，请检查大小写和字符数。'
      return
    }
    const sending = action === 'submit'
    const controls = modal.querySelectorAll('button, input')
    for (const control of controls) control.disabled = true
    status.textContent = sending ? '正在提交阵容…' : '正在查询名额…'
    try {
      const data = {code}
      if (sending) data.entries = await competitionEntries(rows)
      const result = await request(config,action,data)
      const receipts = result.entries
      const used = receipts.filter(r => r.review !== 'rejected').length
      const room = result.limit - used
      const matches = rows.filter(row => receipts.some(receipt => receipt.id === requestId(row)))
      try { sync(await reconcile(config.event,receipts)) }
      catch {
        status.textContent = '已收到赛事回执，但无法更新本机记录。请检查存储空间后用原参赛码查询，避免重复报名。'
        return
      }
      let info = `已占用 ${used} / ${result.limit} 个名额，剩余 ${room} 个名额。`
      if (matches.length && matches.length === rows.length) {
        if (config.cloud) info = '所选阵容已接收，请保留参赛码以便查询。' + info
        else info = sending ? '报名成功，请保留参赛码以便查询。' : '所选阵容已报名。'
        input.value = ''
      } else if (!result.open) info += ' 报名已关闭。'
      else if (matches.length) info += ' 部分阵容已提交，请重新选择。'
      else if (room < rows.length) info += ' 名额不足，请重新选择。'
      else if (rows.length && !sending) {
        note.hidden = false
        submit.hidden = false
        submit.textContent = `确认参赛（${rows.length} 套）`
      }
      status.innerHTML = `<strong>${esc(info)}</strong>` + receipts.map(r =>
        `<div class="receipt"><b class="${esc(r.review || '')}">${reviewLabel(r)}${r.review==='approved'?' · 报名成功':''}</b>
        ${r.review==='rejected'?'原':''}第 ${esc(r.slot)} 套　${esc(r.name)} · ${esc(r.lineup_style)}　战力 ${Number(r.power).toLocaleString('zh-CN')}</div>`).join('')
      if (receipts.some(r => r.review === 'pending'))
        status.insertAdjacentHTML('beforeend','<p>待复核的阵容已占用名额，复核通过后报名才生效。请稍后查询。</p>')
      if (receipts.some(r => r.review === 'rejected'))
        status.insertAdjacentHTML('beforeend','<p>已退回的阵容已释放名额。报名期间可在「我的阵容」复制原稿，修改后重新提交。</p>')
    } catch (err) { status.textContent = err.message }
    finally { for (const control of controls) control.disabled = false }
  }
  form.onsubmit = e => { e.preventDefault(); run('list') }
  submit.onclick = () => run('submit')
}
