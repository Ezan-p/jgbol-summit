import {avatar, portrait, heroName, esc} from './panel.js'
import {enroll} from './enrollment.js'
import {reviewLabel} from './drafts.js'

const $ = s => document.querySelector(s)
const modal = $('#modal')
const complete = row => !!(row.name?.trim() && row.lineup_style?.trim())
const eligible = row => !row.submitted && complete(row) && row.team.length > 0
const time = value => new Date(value*1000).toLocaleString('zh-CN', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false})

export function competition({m,api,btn,dialog,grid,enqueue,message,render,current,open}) {
  let rows = []

  function nav() {
    const active = current()
    $('#tools').innerHTML =
      '<a href="scores.html" target="_blank" rel="noopener">赛事中心 ↗</a>' +
      (active ? btn('contest:new','新建阵容','plus') : '') +
      btn('contest:list',`我的阵容 <b>${rows.length}</b>`,'folder') +
      (active && !active.submitted ? btn('contest:submit','提交参赛','check','primary',!eligible(active))
        : btn('contest:query','查询报名','check'))
  }

  function status(entry) {
    rows = [entry,...rows.filter(r => r.id !== entry.id)]
    nav()
    return entry.submitted ? reviewLabel(entry) + ' · 只读' : '已自动保存到本机'
  }

  function readOnly(root) {
    for (const el of root.querySelectorAll('[data-key],[data-act]')) {
      if (el.dataset.key || /^(apply|max|build|head|pick|change|swap|clear|remove|choose|confirm)(:|$)/.test(el.dataset.act))
        el.disabled = true
    }
    for (const el of root.querySelectorAll('.unit')) el.draggable = false
    if (root !== modal) $('.actions>span').textContent = '已提交，可查看各阵位'
  }

  function usedStones(r,order) {
    const used = new Map()
    for (const gear of r.attachments) {
      if (gear.attach_type !== 5 || gear.equip_order !== order) continue
      for (let hole = 1; hole <= 4; hole++) {
        const level = gear['stone'+hole+'_level']
        if (m.contest.limitedStones.includes(level))
          used.set(level,['','武器','防具','法宝'][gear.equip_pos]+'第 '+hole+' 孔')
      }
    }
    return used
  }

  function display(next) {
    modal.close()
    $('#welcome').hidden = true
    $('#register').replaceChildren()
    open(next, false)
    window.scrollTo(0,0)
  }

  function create(initial) {
    const body = `<form id="signup">
      <label>玩家昵称（必填）<input name="name" placeholder="输入参赛昵称" maxlength="24" required autocomplete="off"></label>
      <fieldset><legend>玩家头像</legend><div class="avatars">${m.heads.map((head,j) =>
        `<label><input type="radio" name="head" aria-label="头像 ${j+1}" value="${head}" ${j===0?'checked':''}>${avatar(head)}</label>`).join('')}</div></fieldset>
      ${grid('<label>主角等级<input type="number" name="level" min="1" max="99" value="80" required></label>',
        '<label>阵容流派（必填）<input name="lineup_style" placeholder="输入阵容流派" maxlength="40" required autocomplete="off"></label>')}
      <button type="submit" class="primary" disabled>创建阵容</button>
      <p class="hint">草稿自动保存在当前浏览器，清除站点数据会删除草稿。</p>
      <p role="alert" hidden></p>
    </form>`
    if (initial) {
      $('#welcome').hidden = false
      $('#register').innerHTML = '<h2>新建我的阵容</h2>' + body
    } else dialog('新建我的阵容',body)
    const form = $('#signup')
    const button = form.querySelector('[type=submit]')
    const alert = form.querySelector('[role=alert]')
    const ready = () => complete({name:form.elements.name.value,lineup_style:form.elements.lineup_style.value})
    let creating = false
    form.oninput = () => {button.disabled = creating || !ready()}
    form.onsubmit = e => {
      e.preventDefault()
      if (creating || !ready()) return
      const v = Object.fromEntries(new FormData(form))
      creating = true
      button.disabled = true
      alert.hidden = true
      button.textContent = '正在创建…'
      enqueue(async () => {
        try { display(await api('new',{...v,level:+v.level,head:+v.head})) }
        catch (err) {
          alert.textContent = err.message
          alert.hidden = false
          button.textContent = '重试创建'
        } finally {
          creating = false
          button.disabled = !ready()
        }
      })
    }
  }

  function record(row) {
    const faces = row.team.map(c => {
      const h = m.heroes[c.type]
      return h ? `<span title="${c.order} 号 · ${esc(heroName(h,c))}">${portrait(h,c)}</span>` : ''
    }).join('')
    return `<div class="record">${avatar(row.head,m.heroes)}
      <div><strong>${esc(row.name)}</strong><small>${row.level} 级 · ID ${row.roleId}</small></div>
      <small class="lineup-style">阵容流派 · ${esc(row.lineup_style)}</small>
      <div class="faces">${faces || '<small class="empty-team">尚未选择出战神仙</small>'}</div>
      <div class="score"><em>战力 ${row.power.toLocaleString('zh-CN')}</em>
      <small>${row.submitted?'提交 '+time(row.submitted):'保存 '+time(row.updated)}</small></div>
    </div>`
  }

  function sign(rowsToSubmit) {
    return enroll({rows:rowsToSubmit,dialog,record,sync(updated) {
      rows = updated
      const active = current()
      const saved = rows.find(row => row.id === active?.id)
      if (saved?.submitted && active.revision + (active.submitted ? 0 : 1) === saved.revision) {
        Object.assign(active,saved)
        render()
      } else nav()
    }})
  }

  function remove(row) {
    dialog('删除本机草稿', `<p>确定删除「${esc(row.name)}」的${esc(row.lineup_style)}阵容？删除后无法恢复。</p>
      <div class="row">${btn('contest:list','取消')}<button id="erase" class="primary">删除草稿</button></div>`)
    $('#erase').onclick = () => enqueue(async () => {
      await api('remove',row)
      if (row.id === current()?.id) {
        location.reload()
        return
      }
      await action('list')
    })
  }

  function list() {
    const records = rows.slice()
    dialog('我的阵容',`<div class="row entry-count">
      ${btn('contest:query','查询报名','','mini')}
      ${btn('contest:new','新建阵容','plus','mini')}</div>
      <div class="entries">${records.map((r,i) => `<article>
        ${r.submitted?`<span class="entered ${esc(r.review || '')}">${reviewLabel(r)}</span>`:`<input type="checkbox" value="${i}" aria-label="选中 ${esc(r.name)}">`}
        ${record(r)}
        <div class="draft-actions" data-index="${i}">
          <button class="mini" value="open">${r.submitted?'查看':'编辑'}</button>
          <button class="mini" value="copy">复制</button>
          ${r.submitted?'':'<button class="mini" value="remove">删除</button>'}
        </div>
      </article>`).join('') || '<p class="blank">暂无草稿，点击「新建阵容」开始搭配。</p>'}</div>
      <div class="row entry-actions"><span>选择一到两套已有出战神仙的阵容</span>
      <button id="check-entries" class="primary" disabled>提交参赛</button></div>`,true)
    const checks = [...modal.querySelectorAll('input[type=checkbox]')]
    const submit = $('#check-entries')
    const selected = () => checks.filter(x=>x.checked).map(x=>records[+x.value]).filter(eligible)
    const refresh = () => {
      const n = selected().length
      for (const check of checks) check.disabled = !eligible(records[+check.value]) || (!check.checked && n>=m.contest.maxEntries)
      submit.disabled = !n
      submit.textContent = n?'提交参赛（'+n+' 套）':'提交参赛'
    }
    for (const check of checks) check.onchange = refresh
    refresh()
    submit.onclick = () => enqueue(() => sign(selected()))
    for (const el of modal.querySelectorAll('.draft-actions button')) {
      const row = records[+el.parentElement.dataset.index]
      el.onclick = () => enqueue(async () => {
        if (el.value === 'remove') return remove(row)
        const saved = await api('load',row)
        if (el.value === 'open') return display(saved)
        const npc = saved.npc
        npc.player_profile.role_name = Array.from(row.name).slice(0,20).join('')+'·副本'
        display(await api('clone',npc))
      })
    }
  }

  async function action(op) {
    if (op === 'new') {
      if (!current()) { modal.close(); $('#signup input')?.focus(); return }
      return create(false)
    }
    if (op === 'query') return sign([])
    rows = await api('list')
    nav()
    if (op === 'submit') {
      const active = current()
      const saved = rows.find(r => r.id === active?.id)
      if (saved && eligible(saved) && saved.revision === active.revision) return sign([saved])
      message('阵容已更新，请核对后重新选择。',true)
    }
    list()
  }

  async function start() {
    rows = await api('list')
    nav()
    if (rows.length) display(await api('load',rows.find(r => !r.submitted) || rows[0]))
    else create(true)
    $('#loading').hidden = true
  }
  return {start,status,readOnly,action,complete,usedStones}
}
