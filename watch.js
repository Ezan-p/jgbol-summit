// The schedule contains only a list of available games. No report, battle
// art or player code is requested until someone opens a report or lineup.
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
    for(const key of live.teams){
      if(saved.powers?.[key])(event.powers??={})[key]=saved.powers[key]
    }
    count+=m.replays.length
  }
  if(count)event.replay_count=count
}

export function replayLibrary({getData,esc,render,selectTeam}){
  const content=document.querySelector('#content')
  const tab=document.querySelector('[data-tab=replays]')
  const message=document.querySelector('#filmMessage')
  let stage='', query='', showScores=false, requested=new URL(location.href).searchParams.get('watch')

  const lineup=document.querySelector('#lineup')
  const body=document.querySelector('#lineupBody')
  let previewSession
  const available=new Map()
  function previewAttrs(key){
    return available.has(key)?'data-preview aria-haspopup="dialog" title="预览阵容"':''
  }
  function previewButton(key){
    return available.has(key)?`<button ${previewAttrs(key)} data-team="${esc(key)}">预览阵容</button>`:''
  }
  function closePreview(){
    previewSession?.abort()
    previewSession=null
    lineup.close()
    body.replaceChildren()
  }
  lineup.querySelector('#lineupClose').onclick=closePreview
  lineup.querySelector('#lineupDone').onclick=closePreview
  lineup.oncancel=closePreview
  lineup.onclick=e=>{
    if(e.target===lineup&&!lineup.matches(':hover'))closePreview()
  }
  window.addEventListener('hashchange',closePreview)
  function preview(key,fromBracket){
    const data=getData()
    const game=available.get(key)
    if(!game)return selectTeam(key)
    const name=data.teams[key]
    // Only a visible bracket slot can identify a qualifier in spoiler mode.
    const style=fromBracket||showScores?data.styles?.[key]:null
    lineup.querySelector('#lineupSeat').textContent='阵容预览　/　'+key
    lineup.querySelector('#lineupName').innerHTML=esc(name)+(style?`<span class="lineup-style">${esc(style)}</span>`:'')
    lineup.querySelector('#lineupSchedule').onclick=()=>{
      closePreview()
      selectTeam(key)
    }
    lineup.dataset.seat=key
    lineup.showModal()
    async function load(){
      previewSession?.abort()
      const session=previewSession=new AbortController()
      const {signal}=session
      body.innerHTML='<p>正在读取出战阵容…</p>'
      const timeout=setTimeout(()=>session.abort(),18000)
      try{
        const {lineupPreview}=await import('./static-replay.js?v=4')
        signal.throwIfAborted()
        const html=await lineupPreview(data.event,game,key,name,signal,data.powers?.[key])
        if(!signal.aborted)body.innerHTML=html
      }catch{
        if(previewSession!==session)return
        body.innerHTML='<p>暂时无法读取阵容，请重试或刷新赛程。<button>重试</button></p>'
        body.querySelector('button').onclick=load
      }finally{clearTimeout(timeout)}
    }
    load()
  }

  function notice(text=''){
    message.hidden=!text
    message.textContent=text
  }

  const toggle=document.querySelector('#filmResults')
  const options=document.querySelector('.result-options')
  const hint=document.querySelector('#viewHint')
  let storageKey, watched=new Map()
  function version(m,g){
    return g.digest??JSON.stringify([m.stage,m.teams,m.teams.map(k=>getData().teams[k]),g.rounds])
  }
  function readWatched(){
    try{return new Map(JSON.parse(localStorage.getItem(storageKey)))}catch{return new Map()}
  }
  window.addEventListener('storage',e=>{
    if(storageKey&&(e.key===storageKey||e.key===null)){
      watched=readWatched()
      render()
    }
  })
  function finish(event,g,record){
    const data=getData()
    if(event!==data?.event)return
    const m=data.matches.find(m=>m.number===g.match)
    const live=m?.replays?.find(item=>item.id===g.id)
    if(!live||live.digest!==g.digest||live.rounds!==g.rounds||
       record.teams.some((k,i)=>k!==m.teams[i])||record.sides.some(s=>s.name!==data.teams[s.entry]))return
    // Store only the outcome of this game. A link to game three must not
    // reveal either of the first two games, even via its cumulative score.
    const result={version:version(m,live),side:record.teams.indexOf(record.winner)}
    watched=new Map([...watched,...readWatched()])
    watched.set(g.id,result)
    try{localStorage.setItem(storageKey,JSON.stringify([...watched]))}
    catch{notice('浏览器未允许保存进度，观看记录仅在本页有效。')}
    render()
  }

  function progress(m){
    const score=[0,0]
    let seen=0
    for(const g of m.replays||[]){
      const saved=watched.get(g.id)
      if(!saved||saved.version!==version(m,g)||![-1,0,1].includes(saved.side))break
      if(saved.side>=0)score[saved.side]++
      seen++
    }
    if(score.some((v,i)=>v>m.score[i]))seen=0
    const complete=seen>0&&seen===m.replays.length&&score.every((v,i)=>v===m.score[i])
    if(showScores||complete)return {...m,seen}
    return {...m,seen,concealed:true,score:seen?score:null,winner:null}
  }
  function visibleSchedule(data){
    if(!data?.event)return data
    const matches=data.matches.map(progress)
    if(showScores)return {...data,matches}
    // Apply the same visibility rules to the bracket, personal schedule,
    // hero and searchable library without changing the fetched snapshot.
    const groups=data.groups.map(g=>({...g,concealed:matches.some(m=>m.group===g.name&&m.concealed)}))
    const knownGroups=new Set(groups.filter(g=>g.complete&&!g.concealed).map(g=>g.name))
    const knownMatches=new Set(matches.filter(m=>m.done&&!m.concealed).map(m=>m.number))
    function visible(source){
      if(/^[WL]\d+$/.test(source)&&Number(source.slice(1))>2)return knownMatches.has(Number(source.slice(1)))
      return knownGroups.has(source.slice(0,-1))
    }
    for(const m of matches){
      if(!m.group&&!m.seen)m.teams=m.teams.map((key,i)=>visible(m.sources[i])?key:null)
    }
    return {...data,masked:true,groups,matches}
  }
  function updateHint(){
    hint.textContent=showScores?'已显示全部赛果':'防剧透 · 看完每局显示比分'
  }
  toggle.addEventListener('change',()=>{
    showScores=toggle.checked
    updateHint()
    render()
  })

  function single(g,caption){
    return `<button class="play-film" data-watch="${esc(g.id)}" aria-label="${esc(caption)} · 第 ${esc(g.match)} 场${esc(label(g))}">${icon}${esc(caption)}</button>`
  }
  function playlist(m,caption,start=0){
    return `<button class="play-film" data-series="${esc(m.number)}" data-start="${start}">${icon}${caption||'连播 '+m.replays.length+' 局'}</button>`
  }
  function copy(g){
    return `<button class="copy-film" data-copy="${esc(g.id)}" aria-label="复制第 ${esc(g.match)} 场${esc(label(g))}链接">复制链接</button>`
  }
  function rows(m){
    return m.replays.map((g,i)=>`<section class="film-row">${single(g,label(g))}
      <small>${esc(g.rounds)} 回合${i<m.seen?' · 已观看':''}</small>${copy(g)}</section>`).join('')
  }
  function controls(m,inLibrary=false){
    const games=m.replays
    if(!games?.length)return ''
    if(m.group){
      const info=m.seen||showScores?`<small>${esc(games[0].rounds)} 回合${m.seen?' · 已观看':''}</small>`:''
      return `<section class="film-quick">${single(games[0],m.seen?'再次观看':'观看战报')}${info}${inLibrary?copy(games[0]):''}</section>`
    }
    if(!showScores&&m.seen<games.length){
      const previous=m.seen?`<details class="film-pick"><summary>已观看战报</summary>${rows({...m,replays:games.slice(0,m.seen)})}</details>`:''
      return `<section class="film-quick">${playlist(m,m.seen?'继续观看':'观看战报',m.seen)}${inLibrary?copy(games[m.seen]):''}</section>${previous}`
    }
    const caption=m.seen===games.length?'再次观看':'观看战报'
    if(inLibrary)return `<section class="film-quick">${playlist(m)}</section>${rows(m)}`
    return `<details class="film-pick"><summary>${caption} · ${games.length} 局</summary>${rows(m)}${playlist(m)}</details>`
  }

  function banner(){
    const data=getData()
    if(!data?.replay_count)return '<small>巅峰论道赛</small><h1>战斗回放</h1><p>比赛回放公布后，可在这里观看战报。</p>'
    return `<small>战斗回放</small><h1>${esc(data.name)}</h1>
      <p>点击队名预览阵容，观看战报后逐局显示比分。观看进度保存在当前浏览器。</p>`
  }
  function library(data,source){
    if(!data?.replay_count)return '<article><h2>暂无公开回放</h2><p>发布后本页会自动更新。也可以<a href="history.html">查看历届赛事</a>。</p></article>'
    const cards=data.matches.filter(m=>m.replays?.length).reverse().map(m=>{
      const [a,b]=m.teams.map((k,i)=>k?`<button class="team ${k===m.winner?'win':''}" data-team="${esc(k)}" ${previewAttrs(k)}><small>${esc(k)}</small>${esc(data.teams[k])}</button>`:`<span class="muted">${source(m.sources[i])}</span>`)
      const tally=m.score?esc(m.score.join(' ∶ ')):'VS'
      const teams=m.teams.filter(Boolean)
      const terms=[m.number,m.stage,...teams,...teams.map(k=>data.teams[k])].join(' ').toLowerCase()
      return `<article class="film-card" data-stage="${m.group?'group':'knockout'}" data-terms="${esc(terms)}">
          <div class="film-head"><small>#${esc(m.number)}　${esc(m.stage)}</small></div>
          <div class="film-duo">${a}<b>${tally}</b>${b}</div>${controls(m,true)}</article>`
    })
    return `<div class="film-filters">
      <input type="search" id="filmSearch" placeholder="搜队名、签位或场次" aria-label="搜索回放" value="${esc(query)}">
      <select id="filmStage" aria-label="筛选赛段"><option value="">全部赛段</option>
        <option value="knockout" ${stage==='knockout'?'selected':''}>淘汰赛</option>
        <option value="group" ${stage==='group'?'selected':''}>小组赛</option></select></div>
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
      const {openStaticReplay}=await import('./static-replay.js?v=4')
      notice()
      if(event===getData()?.event)await openStaticReplay(event,games,{hideTotal:!showScores,onResult:(g,r)=>finish(event,g,r)})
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
    if(series)play(getData().matches.find(m=>m.number===Number(series))?.replays?.slice(Number(button.dataset.start)))
    if(copy&&game(copy))copyLink(button,copy)
  })
  function project(snapshot){
    // If only knockout reports exist, a preview link in the group table
    // must not identify the qualifiers before the bracket is revealed.
    const data=visibleSchedule(snapshot)
    const active=lineup.open?available.get(lineup.dataset.seat):null
    available.clear()
    for(const match of data?.matches||[]){
      const game=match.replays?.[0]
      if(game)for(const key of match.teams)if(key&&!available.has(key))available.set(key,game)
    }
    document.querySelector('#lineupHint').hidden=!available.size
    if(active){
      const current=available.get(lineup.dataset.seat)
      if(active.id!==current?.id||active.digest!==current?.digest)closePreview()
    }
    return data
  }
  function update(changed){
    if(changed){
      if(lineup.open)closePreview()
      stage=query=''
      showScores=toggle.checked=false
      storageKey='summit:watched:'+new URL('.',location.href).href+':'+getData().event
      watched=readWatched()
      updateHint()
      notice()
    }
    options.hidden=!getData()?.event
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
  return {project,controls,banner,library,applyFilters,update,openLink,preview,previewAttrs,previewButton}
}
