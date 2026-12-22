const $=s=>document.querySelector(s)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const integrated=false
const filter=$('#filter select')
const tabs=[...document.querySelectorAll('nav button')]
let data,previous,selected,pins=[],replayView


const known=k=>k&&Object.hasOwn(data.teams,k)
const own=k=>data.mine?.includes(k)
const team=(k,placeholder='待定',style)=>k?`<button class="team ${own(k)?'own':''}" ${replayView?.previewAttrs(k)||''} data-team="${esc(k)}"><small>${esc(k)}</small>${esc(data.teams[k])}${style?`<span class="lineup-style">${esc(style)}</span>`: ''}</button>`:`<span class="muted">${placeholder}</span>`
const status=m=>m.done?(m.winner||m.concealed?'已结束':'平局'):m.started?'进行中':m.ready?'待开赛':'未开始'
function fixture(m,focus){
  const score=m.started&&m.score?m.score.join(' ∶ '):'VS'
  const side=k=>`<div class="${k&&k===m.winner?'win':''}">${team(k)}</div>`
  const outcome=m.done&&focus&&m.winner?(m.winner===focus?'胜':'负'):status(m)
  return `<div class="fixture"><small>#${m.number}　${esc(m.stage)} <em>${outcome}</em></small>
    <div>${side(m.teams[0])}<b>${score}</b>${side(m.teams[1])}</div>${replayView?.controls(m)||''}</div>`
}
function group(g,data){
  const rows=g.table.map((r,i)=>`<tr class="${g.complete&&i<2?'win':''}"><td>${i+1}</td><td>${team(r.team)}</td>
    <td>${r.wins} / ${r.draws} / ${r.losses}</td><td><b>${r.points}</b></td></tr>`).join('')
  const table=`<table><thead><tr><th>#</th><th>队伍</th><th>胜 / 平 / 负</th><th>积分</th></tr></thead><tbody>${rows}</tbody></table>`
  return `<article><h2>${esc(g.name)} 组<small>${g.complete?'前两名晋级':'暂定名次'}</small></h2>
    ${data.masked?standings('查看小组积分',table):table}
    ${data.matches.filter(m=>m.group===g.name).map(m=>fixture(m)).join('')}</article>`
}

function standings(title,table){
  return `<details class="standings"><summary>${title}</summary>${table}</details>`
}

function source(key){
  if(/^[WL]\d+$/.test(key)&&Number(key.slice(1))>2)return '#'+key.slice(1)+(key[0]==='W'?' 胜者':' 负者')
  return esc(key.slice(0,-1))+' 组第 '+key.slice(-1)
}

function bracket(data){
  const matches=data.matches.filter(m=>!m.group)
  const bronze=matches.find(m=>m.stage==='季军赛')
  const rounds=[...new Set(matches.map(m=>m.round))]
  const card=m=>`<article class="duel"><small>#${m.number}　${esc(m.stage)} <em>${status(m)}</em></small>
    ${m.teams.map((k,i)=>`<div class="${k&&m.winner===k?'win':''}"><small>${source(m.sources[i])}</small>
      ${team(k,m.concealed&&m.started?'待揭晓':'待定',data.styles?.[k])}<strong>${m.started&&m.score?m.score[i]:'–'}</strong></div>`).join('')}${replayView?.controls(m)||''}</article>`
  function bye(key){
    const g=data.groups.find(g=>g.name===key.slice(0,-1))
    const k=g.complete&&!g.concealed?g.table[Number(key.slice(-1))-1].team:null
    return `<article class="duel bye"><small>${source(key)}　首轮轮空</small><div>${team(k,g.concealed&&g.complete?'待揭晓':'待定',data.styles?.[k])}<em>直接晋级</em></div></article>`
  }
  const columns=rounds.map(round=>{
    const ms=matches.filter(m=>m.round===round&&m!==bronze)
    let i=0
    const cards=round===1?data.opening.map(pair=>pair.length===1?bye(pair[0]):card(ms[i++])):ms.map(card)
    return `<section><h3>${esc(ms[0].stage)}</h3><div class="nodes">${cards.map(c=>'<div class="node">'+c+'</div>').join('')}</div></section>`
  }).join('')
  return `<div class="guide">三局两胜 · 点击队名${replayView&&data.replay_count?'预览阵容':'查看赛程'}${rounds.length>1?' · 可横向滑动':''}</div>
    <div class="tree" tabindex="0" aria-label="淘汰赛晋级图">${columns}</div>
    ${bronze?'<div class="bronze">'+card(bronze)+'</div>':''}`
}

function personal(data){
  const k=selected
  const choices=[...(data.mine||[]),...pins]
  const shortcuts=choices.map(key=>`<button data-team="${esc(key)}" aria-pressed="${key===k}">${own(key)?'参赛':'关注'} · ${esc(key)} ${esc(data.teams[key])}</button>`).join('')
  const options=Object.entries(data.teams).map(([key,name])=>`<option value="${esc(key)}" ${key===k?'selected':''}>${esc(key)}　${esc(name)}</option>`).join('')
  const hint=choices.length?'':`<p>${integrated?'此浏览器未匹配到本届参赛阵容。':'独立分享页不读取报名身份。'}按昵称和签位选队，可在本机关注两套阵容。</p>`
  const picker=`<div class="picker">${shortcuts}${hint}
    <select id="choose" aria-label="选择队伍"><option value="">选择队伍查看赛程</option>${options}</select>
    ${k&&!own(k)?`<button id="pin">${pins.includes(k)?'取消关注':'关注此队'}</button>`:''}</div><small id="note" role="status"></small>`
  if(!k)return picker
  const g=data.groups.find(g=>g.table.some(r=>r.team===k))
  const position=g.table.findIndex(r=>r.team===k)
  const row=g.table[position]
  const rank=data.ranking.find(r=>r.team===k)
  const matches=data.matches.filter(m=>m.teams.includes(k))
  const next=matches.find(m=>!m.done)
  const opponent=next?.teams.find(id=>id!==k)
  const played=row.wins+row.draws+row.losses
  const progress=rank?esc(rank.stage)+' · '+esc(rank.rank)+' 名':g.complete?'已晋级 · '+esc(next?.stage||'淘汰赛'):'小组赛'
  const stat=(label,value)=>`<div><small>${label}</small><b>${value}</b></div>`
  const summary=`<article class="profile"><h2>${esc(data.teams[k])}<small>${esc(k)} · ${own(k)?'我的阵容':'所选队伍'}</small></h2>
    ${data.masked?'':`<div class="metrics">${stat(esc(g.name)+' 组'+(g.complete?'排名':'暂列'),played?'第 '+(position+1)+' 名':'未开赛')}${stat('小组积分',row.points)}
    ${stat('小组胜 / 平 / 负',[row.wins,row.draws,row.losses].join(' / '))}${stat('晋级状态',progress)}</div>`}
    ${replayView?.previewButton(k)||''}<button data-group="${esc(g.name)}">查看 ${esc(g.name)} 组${data.masked?'赛程':'积分'} ›</button></article>`
  const upcoming=next?`<article><h2>${next.started?'正在进行':'下一场'}<small>${opponent?'对手已确定':'等待对手'}</small></h2>${fixture(next,k)}</article>`:''
  return picker+`<div class="grid"><div>${summary}${upcoming}</div>
    <article><h2>全部赛程<small>已结束 ${matches.filter(m=>m.done).length} 场</small></h2>
    ${matches.map(m=>fixture(m,k)).join('')}</article></div>`
}

function ranking(data){
  const result=`<article><h2>${data.next?'已确定名次':'最终排名'}<small>同轮出局者并列</small></h2>
    ${data.ranking.length?'<table><thead><tr><th>名次</th><th>队伍</th><th>阶段</th></tr></thead><tbody>'+
      data.ranking.map(r=>`<tr class="${Number(r.rank)<=3?'win':''}"><td>${esc(r.rank)}</td><td>${team(r.team)}</td><td>${esc(r.stage)}</td></tr>`).join('')+'</tbody></table>':
      '<p>名次将在小组赛结束后陆续公布。</p>'}</article>`
  return data.masked&&data.ranking.length?standings('查看赛事排名',result):result
}
function hero(next,data){
  if(!data||data.waiting)return '<small>巅峰论道赛</small><h1>赛事中心</h1><p>'+(data?'正式赛程尚未发布':'正在读取赛程…')+'</p>'
  const medals=data.masked?[]:data.ranking.filter(r=>['1','2','3'].includes(r.rank))
  return `<small>${next?(next.group?'小组赛 · BO1':'淘汰赛 · BO3'):'赛事已结束'}　 /　 ${data.done} / ${data.total} 场</small>
    <h1>${esc(data.name)}</h1>
    ${next?`<p>${next.started?'进行中':'下一场'}　#${next.number}　${esc(next.stage)}</p><div class="line">${team(next.teams[0])} <i>${next.started&&next.score?next.score.join(' ∶ '):'VS'}</i> ${team(next.teams[1])}</div>`:
        data.masked?'<p>选择赛程或战报，回顾每场对决。</p>':`<div class="line">${medals.map(r=>'<div><i>'+esc(r.stage)+'</i> '+team(r.team)+'</div>').join('')}</div>`}`
}
function render(){
  const view=replayView?.project(data)??data
  const next=view?.matches?.find(m=>m.number===view.next)
  const tab=tabs.find(b=>!b.hidden&&b.dataset.tab===location.hash.slice(1))?.dataset.tab||
    (!data||data.waiting?'rules':!next?(replayView?'group':'ranking'):next.group?'group':'knockout')
  const left=$('.tree')?.scrollLeft||0
  $('#hero').innerHTML=tab==='replays'?replayView.banner():hero(next,view)
  tabs.forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab))
  $('#filter').hidden=tab!=='group'||!data||data.waiting===true
  $('#rulebook').hidden=tab!=='rules'
  let html=''
  if(tab!=='rules'){
    if(tab==='replays')html=replayView.library(view,source)
    else if(!data||data.waiting)html='<article><h2>等待公布</h2><p>主办方发布后，本页会自动更新。'+(integrated?'<a href="editor.html">查看我的阵容 ›</a>':'')+'</p></article>'
    else if(tab==='group')html='<div class="grid">'+view.groups.filter(g=>!filter.value||g.name===filter.value).map(g=>group(g,view)).join('')+'</div>'
    else if(tab==='mine')html=personal(view)
    else if(tab==='knockout')html=bracket(view)
    else html=ranking(view)
  }
  $('#content').innerHTML=html
  if(tab==='replays')replayView.applyFilters()
  if($('.tree'))$('.tree').scrollLeft=left
}

function go(tab){
  if(location.hash==='#'+tab)render()
  else location.hash=tab
}
function selectTeam(key){
  selected=key
  go('mine')
  if($('nav').getBoundingClientRect().top<0)$('nav').scrollIntoView()
}
window.addEventListener('hashchange',render)
filter.onchange=render
$('#content').onchange=e=>{
  if(e.target.id==='choose'){
    selected=e.target.value
    render()
  }
}
document.querySelector('main').onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  const {team,tab,group}=button.dataset
  if(tab)go(tab)
  if(team){
    if(button.hasAttribute('data-preview'))replayView.preview(team,button.closest('.duel')!==null)
    else selectTeam(team)
  }
  if(group){filter.value=group;go('group')}
  if(button.id==='pin'){
    if(pins.includes(selected))pins=pins.filter(k=>k!==selected)
    else if(pins.length<2)pins.push(selected)
    else {$('#note').textContent='最多关注两队，请先取消一个关注。';return}
    render()
    try{localStorage.setItem('scores:'+data.event,JSON.stringify(pins))}
    catch{$('#note').textContent='浏览器未允许本地存储，关注仅在本次浏览有效。'}
  }
}


// The shared spectator renderer is prepended by build_scores().
import {configuration, readSchedule, watch} from './cloud.js'
// playback
import {replayLibrary,recordings,attachRecordings} from './watch.js'

replayView=replayLibrary({getData:()=>data,esc,render,selectTeam})
// /playback

const eventId=new URLSearchParams(location.search).get('event')
const stamp=$('#status')
const refreshButton=$('#refresh')

// Keep one recent public snapshot per project and tab. Never restore a
// different event, a withdrawn result or a cached link to a battle report.
const cacheKey='summit:score:'+new URL('.',location.href).href
function restore(config){
  try{
    const saved=JSON.parse(sessionStorage.getItem(cacheKey))
    if(!saved||saved.origin!==config.origin||saved.eventId!==eventId)return
    const age=Date.now()-saved.time
    if(!(age>=0&&age<300000)){
      sessionStorage.removeItem(cacheKey)
      return
    }
    show(saved.result)
    stamp.textContent='上次赛果 · 正在更新…'
  }catch{
    data=previous=undefined
    render()
  }
}

function remember(config,result){
  try{
    if(!result?.event){
      sessionStorage.removeItem(cacheKey)
      return
    }
    const {powers,...schedule}=result
    const summary={...schedule,replay_count:0,matches:result.matches.map(({replays,...match})=>match)}
    sessionStorage.setItem(cacheKey,JSON.stringify({origin:config.origin,eventId,time:Date.now(),result:summary}))
  }catch{} // Storage can be unavailable or full.
}

function show(result){
  const old=data?.event
  data=result??{waiting:true}
  replayView?.update(data.event!==old)
  if(data.event!==old&&!data.waiting){
    filter.replaceChildren(new Option('全部小组',''),...data.groups.map(g=>new Option(g.name+' 组',g.name)))
    pins=[]
    try{
      const saved=JSON.parse(localStorage.getItem('scores:'+data.event))
      if(Array.isArray(saved))pins=saved.filter(k=>typeof k==='string'&&known(k)).slice(0,2)
    }catch{}
    selected=pins[0]||''
  }
  const content=JSON.stringify(data)
  if(content!==previous)render()
  previous=content
  document.title=(data.waiting?'赛事中心':data.name)+' · 巅峰论道赛'
  if(!result){
    stamp.textContent='未找到这届公开赛程，请从历届赛事重新选择。'
  }else if(data.waiting){
    stamp.textContent='等待分组公布，先了解比赛规则或准备阵容。'
  }else{
    const time=new Date(data.updated*1000).toLocaleString('zh-CN',{hour12:false})
    stamp.textContent='赛果更新于 '+time+' · '+data.count+' 支队伍'
  }
}

async function refresh(){
  try{
    const config=await configuration()
    if(config.cloud&&!data)restore(config)
    const result=await readSchedule(config,eventId)
    show(result)
    if(config.cloud)remember(config,result)
    // playback
    if(config.cloud&&result?.event&&result.replay_count===undefined&&document.body.hasAttribute('data-recordings')){
      attachRecordings(result,await recordings())
      if(result.replay_count)show(result)
    }
    replayView?.openLink()
    // /playback
  }catch{
    stamp.textContent=data?.event?'刷新失败，保留上次赛果。':'赛程暂时无法加载，请稍后刷新。'
  }
}
render()
watch(refresh, {button:refreshButton})
