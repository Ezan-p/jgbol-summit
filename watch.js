// The schedule contains only a list of available games. No report, battle
// art or player code is requested until someone chooses a game.
const icon='<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M4 2v12l10-6z"/></svg>'
const label=g=>'第 '+g.game+' 局'+(g.attempt>1?' · 重赛 '+(g.attempt-1):'')
const filmId=/^[1-9]\d{0,8}-[123]-[123]$/

// Keep cloud results authoritative even when Pages has an older export.
export async function recordings(){
  if(!document.body.hasAttribute('data-recordings'))return {}
  try{
    const response=await fetch('./data/recordings.json',{cache:'no-store',signal:AbortSignal.timeout?.(4000)})
    if(response.ok)return await response.json()
  }catch{}
  return {}
}

export function attachRecordings(event,index){
  const saved=index?.[event.event]
  if(!Array.isArray(saved?.matches))return
  const fixtures=new Map(saved.matches.map(m=>[m.number,m]))
  let count=0
  for(const live of event.matches){
    const m=fixtures.get(live.number)
    if(!m||!live.started||live.stage!==m.stage||!Array.isArray(m.replays))continue
    if(m.done&&(!live.done||live.winner!==m.winner))continue
    if(!live.teams.every((key,i)=>key&&m.teams[i]===key&&m.names[i]===event.teams[key]&&
      (m.done?live.score[i]===m.score[i]:live.score[i]>=m.score[i])))continue
    live.replays=m.replays
    count+=m.replays.length
  }
  if(count)event.replay_count=count
}

export function replayLibrary({getData,esc,render}){
  const content=document.querySelector('#content')
  const tab=document.querySelector('[data-tab=replays]')
  const message=document.querySelector('#filmMessage')
  let stage='', query='', showScores=false, requested=new URL(location.href).searchParams.get('watch')

  function notice(text=''){
    message.hidden=!text
    message.textContent=text
  }

  function single(g,caption){
    return `<button class="play-film" data-watch="${esc(g.id)}" aria-label="观看第 ${esc(g.match)} 场${esc(label(g))}回放">${icon}${esc(caption)}</button>`
  }
  function playlist(m){
    return `<button class="play-film" data-series="${esc(m.number)}">${icon}连播 ${m.replays.length} 局</button>`
  }
  function rows(m){
    return m.replays.map(g=>`<section class="film-row">${single(g,label(g))}
      <small>${esc(g.rounds)} 回合</small>
      <button class="copy-film" data-copy="${esc(g.id)}" aria-label="复制第 ${esc(g.match)} 场${esc(label(g))}链接">复制链接</button></section>`).join('')
  }
  function controls(m){
    const games=m.replays
    if(!games?.length)return ''
    if(games.length===1)return `<section class="film-quick">${single(games[0],'观看回放')}<small>${esc(games[0].rounds)} 回合</small></section>`
    return `<details class="film-pick"><summary>观看回放 · ${games.length} 局</summary>${rows(m)}${playlist(m)}</details>`
  }

  function banner(){
    const data=getData()
    if(!data?.replay_count)return '<small>巅峰论道赛</small><h1>战斗回放</h1><p>比赛回放公布后，可在这里逐局观看或连播整场。</p>'
    return `<small>战斗回放　 /　 ${esc(data.replay_count)} 局</small><h1>${esc(data.name)}</h1>
      <p>按局观看或连播整场，可切换倍速、跳转回合。</p>`
  }
  function library(){
    const data=getData()
    if(!data?.replay_count)return '<article><h2>暂无公开回放</h2><p>发布后本页会自动更新。也可以<a href="history.html">查看历届赛事</a>。</p></article>'
    const cards=data.matches.filter(m=>m.replays?.length).reverse().map(m=>{
      const [a,b]=m.teams.map(k=>`<span><small>${esc(k)}</small>${esc(data.teams[k])}</span>`)
      const tally=showScores?esc(m.score.join(' ∶ ')):'VS'
      const terms=[m.number,m.stage,...m.teams,...m.teams.map(k=>data.teams[k])].join(' ').toLowerCase()
      return `<article class="film-card" data-stage="${m.group?'group':'knockout'}" data-terms="${esc(terms)}">
          <div class="film-head"><small>#${esc(m.number)}　${esc(m.stage)}</small>${m.replays.length>1?playlist(m):''}</div>
          <div class="film-duo">${a}<b>${tally}</b>${b}</div>${rows(m)}</article>`
    })
    return `<div class="film-filters">
      <input type="search" id="filmSearch" placeholder="搜队名、签位或场次" aria-label="搜索回放" value="${esc(query)}">
      <select id="filmStage" aria-label="筛选赛段"><option value="">全部赛段</option>
        <option value="knockout" ${stage==='knockout'?'selected':''}>淘汰赛</option>
        <option value="group" ${stage==='group'?'selected':''}>小组赛</option></select>
      <label><input type="checkbox" id="filmResults" ${showScores?'checked':''}>显示比分</label></div>
      <div class="film-grid">${cards.join('')}</div><p id="filmEmpty" hidden>没有符合条件的回放。</p>`
  }
  function applyFilters(){
    if(!content.querySelector('#filmSearch'))return
    const terms=query.toLowerCase().trim().replace(/^#/,'').split(/\s+/)
    let found=false
    for(const card of content.querySelectorAll('.film-card')){
      card.hidden=!!(stage&&stage!==card.dataset.stage)||!terms.every(t=>card.dataset.terms.includes(t))
      if(!card.hidden)found=true
    }
    content.querySelector('#filmEmpty').hidden=found
  }
  content.addEventListener('input',e=>{
    if(e.target.id==='filmSearch'){query=e.target.value;applyFilters()}
  })
  content.addEventListener('change',e=>{
    if(e.target.id==='filmStage'){stage=e.target.value;applyFilters()}
    if(e.target.id==='filmResults'){
      showScores=e.target.checked
      render()
      content.querySelector('#filmResults').focus({preventScroll:true})
    }
  })

  function game(id){
    if(!filmId.test(id))return
    const match=getData().matches?.find(m=>m.number===Number(id.split('-')[0]))
    return match?.replays?.find(g=>g.id===id)
  }
  async function play(games){
    const event=getData()?.event
    if(!games?.length||!games[0])return notice('本局回放尚未公开或已撤下。')
    notice('正在打开播放器…')
    try{
      const {openStaticReplay}=await import('./static-replay.js?v=cloud1')
      notice()
      if(event===getData()?.event)openStaticReplay(event,games)
    }catch{
      notice('播放器暂时无法加载，请检查网络后重试。')
    }
  }
  async function copyLink(button,id){
    const url=new URL('scores.html',location.href)
    url.searchParams.set('event',getData().event)
    url.searchParams.set('watch',id)
    url.hash='replays'
    try{
      await navigator.clipboard.writeText(url.href)
      button.textContent='已复制'
      setTimeout(()=>button.textContent='复制链接',2000)
    }catch{
      window.prompt('复制本局回放链接',url.href)
    }
  }
  content.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {watch,series,copy}=button.dataset
    if(watch)play([game(watch)])
    if(series)play(getData().matches.find(m=>m.number===Number(series))?.replays)
    if(copy&&game(copy))copyLink(button,copy)
  })
  function update(changed){
    if(changed){
      stage=query=''
      showScores=false
      notice()
    }
    tab.hidden=!getData()?.replay_count&&!document.body.hasAttribute('data-recordings')
  }
  function openLink(){
    if(requested===null)return
    const url=new URL(location.href)
    url.searchParams.delete('watch')
    history.replaceState(null,'',url)
    play([game(requested)])
    requested=null
  }
  return {controls,banner,library,applyFilters,update,openLink}
}
