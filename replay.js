import {createScene} from './replay-scene.js'

const dialog=document.querySelector('#replay')
const get=id=>dialog.querySelector('#replay'+id)
const canvas=dialog.querySelector('canvas')
const player=get('Player'), loading=get('Loading'), note=get('Note')
const progress=get('Progress'), round=get('Round'), toggle=get('Toggle')
const sound=get('Sound'), speed=get('Speed'), full=get('Full')
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')

function notice(message){
  note.hidden=false
  note.textContent=message
}

// Audio is opt-in. Keep a single music track and replay only cues actually
// crossed by the animation clock, never the ones skipped by seeking.
function soundtrack(cues,signal){
  const sources=new Map(), active=new Set()
  let enabled=sound.getAttribute('aria-pressed')==='true'
  function mute(){
    for(const audio of active)audio.pause()
    active.clear()
  }
  function source(file){
    if(!sources.has(file))sources.set(file,[])
    const pool=sources.get(file)
    const idle=pool.find(audio=>!active.has(audio))
    if(idle)return idle
    const audio=new Audio('./replay-art/'+file)
    pool.push(audio)
    return audio
  }
  function play(audio,volume){
    audio.volume=volume
    active.add(audio)
    audio.onended=()=>active.delete(audio)
    audio.play().catch(e=>{
      active.delete(audio)
      if(!signal.aborted && e.name!=='AbortError')notice('部分声音无法播放，请检查浏览器的声音权限或重新开启声音。')
    })
  }
  function sync(playing){
    mute()
    if(!enabled || !playing)return
    const music=source('music/fight.mp3')
    music.loop=true
    play(music,.28)
  }
  signal.addEventListener('abort',mute,{once:true})
  return {
    sync,
    toggle(playing){
      enabled=!enabled
      sound.setAttribute('aria-pressed',String(enabled))
      sound.textContent=enabled?'静音':'开启声音'
      sync(playing)
    },
    tick(from,to){
      if(!enabled)return
      for(const cue of cues){
        if(cue.time>to)break
        if(cue.time>from && to-cue.time<.25 && active.size<8){
          const audio=source(cue.file)
          audio.currentTime=0
          play(audio,.5)
        }
      }
    }
  }
}

// Fullscreen belongs to the dialog, not the individual game being played.
function fullscreenControls(signal){
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal})
  const fullscreen=document.fullscreenEnabled && document.documentElement.requestFullscreen
  let nativeFull=false
  function expand(value){
    dialog.classList.toggle('expanded',value)
    full.textContent=value?'退出全屏':'全屏'
  }
  function collapse(){
    expand(false)
    if(nativeFull && document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{})
    nativeFull=false
  }
  expand(false)
  signal.addEventListener('abort',collapse,{once:true})
  on(full,'click',async()=>{
    if(dialog.classList.contains('expanded'))return collapse()
    expand(true)
    // Preserve the expanded player even inside browsers without native fullscreen.
    if(fullscreen && !document.fullscreenElement){
      try{
        await document.documentElement.requestFullscreen()
        nativeFull=true
        if(signal.aborted)collapse()
      }catch{nativeFull=false}
    }
  })
  on(document,'fullscreenchange',()=>{
    if(nativeFull && !document.fullscreenElement)collapse()
  })
  on(dialog,'cancel',e=>{
    if(dialog.classList.contains('expanded')){
      e.preventDefault()
      collapse()
    }
  })
  return collapse
}

function controls(scene,signal,nextGame,hideTotal,onResult){
  const {timeline,render,sounds}=scene
  const {steps,duration}=timeline
  const audio=soundtrack(sounds,signal)
  let time=0,playing=false,last=0,animation,step,advanceTimer
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal})
  const rounds=new Map([[0,0]])
  for(const s of steps)if(!rounds.has(s.round))rounds.set(s.round,s.start)
  round.replaceChildren(...[...rounds.keys()].map(r=>new Option(r?'第 '+r+' 回合':'开场',r)))
  progress.max=duration
  const advance=get('Advance')
  if(advance){
    advance.hidden=hideTotal||!nextGame
    if(nextGame)on(advance,'click',nextGame)
  }
  function update(id,text){
    const node=get(id)
    if(node.textContent!==text)node.textContent=text
  }
  function draw(){
    const view=render(time)
    // Both normal playback and seeking to the result pass through draw().
    if(view.ended && !signal.aborted){
      if(advance && nextGame)advance.hidden=false
      if(onResult){
        const notify=onResult
        onResult=null
        notify()
      }
    }
    step=view.step
    const index=step?.index||0
    update('Action',view.caption)
    update('Count','动作 '+index+' / '+steps.length)
    update('Time',clock(time)+' / '+clock(duration))
    progress.value=time
    if(Number(round.value)!==(step?.round||0))round.value=step?.round||0
    get('Prev').disabled=!step
    get('Next').disabled=view.ended
    get('End').disabled=view.ended
    update('Toggle',view.ended?'重播':playing?'暂停':'播放')
  }
  function frame(now){
    const before=time
    time=Math.min(duration,time+Math.max(0,now-last)/1000*Number(speed.value))
    last=now
    audio.tick(before,time)
    if(time>=duration){
      setPlaying(false)
      // Leave the score on screen before continuing. Seeking to the final
      // result by hand always pauses there, including in continuous mode.
      if(nextGame)advanceTimer=setTimeout(nextGame,2500)
      return
    }
    draw()
    animation=requestAnimationFrame(frame)
  }
  function setPlaying(value){
    clearTimeout(advanceTimer)
    cancelAnimationFrame(animation)
    playing=value
    if(playing){
      if(time>=duration)time=0
      last=performance.now()
      animation=requestAnimationFrame(frame)
    }
    audio.sync(playing)
    draw()
  }
  function seek(to,resume=playing){
    time=Math.max(0,Math.min(to,duration))
    setPlaying(resume && time<duration)
  }
  function move(delta){
    const index=time>=duration && delta<0?steps.length:(step?.index||0)+delta
    const dest=steps[index-1]
    seek(dest?dest.start+dest.hit+.055:index<=0?0:duration,false)
  }
  on(toggle,'click',()=>setPlaying(!playing))
  on(canvas,'click',()=>setPlaying(!playing))
  on(get('Prev'),'click',()=>move(-1))
  on(get('Next'),'click',()=>move(1))
  on(get('End'),'click',()=>seek(duration,false))
  on(round,'change',()=>seek(rounds.get(Number(round.value))))
  let dragging=false
  on(progress,'pointerdown',()=>{
    dragging=playing
    if(playing)setPlaying(false)
  })
  on(progress,'input',()=>seek(Number(progress.value)))
  on(document,'pointerup',()=>{
    if(dragging && time<duration)setPlaying(true)
    dragging=false
  })
  on(document,'pointercancel',()=>{dragging=false})
  on(sound,'click',()=>audio.toggle(playing))
  on(document,'visibilitychange',()=>{if(document.hidden)setPlaying(false)})
  on(dialog,'keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.target.matches('select,input'))return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      move(e.key==='ArrowLeft'?-1:1)
    }else if(e.code==='Space' && !e.target.matches('button')){
      e.preventDefault()
      setPlaying(!playing)
    }
  })
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(animation)
    clearTimeout(advanceTimer)
  },{once:true})
  if(scene.incomplete)notice('部分特效资源缺失，仍按原始战报播放。')
  loading.hidden=true
  player.hidden=false
  setPlaying(!document.hidden)
  toggle.focus({preventScroll:true})
}

// The admin and spectator sites provide separate, read-only report loaders.
// Only the current game is fetched, and closing the dialog stops its request,
// timer, rendering and audio together.
export function openReplay(games,load,{hideTotal=false,onResult}={}){
  if(dialog.open||!games.length)return
  const session=new AbortController()
  let current
  dialog.addEventListener('close',()=>{
    current.abort()
    session.abort()
  },{once:true})
  get('Close').onclick=()=>dialog.close()
  sound.textContent='开启声音'
  sound.setAttribute('aria-pressed','false')
  const collapse=fullscreenControls(session.signal)
  async function start(index){
    current?.abort()
    current=new AbortController()
    const {signal}=current
    const queue=!hideTotal&&games.length>1?'连播 '+(index+1)+'/'+games.length+' · ':''
    get('Title').textContent=queue+'网页回放'
    get('Teams').textContent=''
    player.hidden=note.hidden=true
    loading.hidden=false
    loading.textContent='正在读取战报…'
    if(!index)dialog.showModal()
    try{
      const {data,heroes}=await load(games[index],signal)
      signal.throwIfAborted()
      const r=data.record
      get('Title').textContent=queue+r.stage+' · 第 '+r.match+' 场 · 第 '+r.game+' 局'+(r.attempt>1?' · 重赛 '+(r.attempt-1):'')
      get('Teams').textContent='攻方 '+r.sides[0].name+'　 / 　守方 '+r.sides[1].name
      loading.textContent='正在载入游戏动画…'
      const scene=await createScene(canvas,data,heroes,signal)
      const next=index+1<games.length?()=>start(index+1):null
      if(dialog.open && !signal.aborted)controls(scene,signal,next,hideTotal,()=>onResult?.(games[index],r))
    }catch(e){
      if(signal.aborted)return
      current.abort()
      collapse() // Restore the close button if loading the next game failed in fullscreen.
      player.hidden=true
      loading.hidden=false
      loading.textContent='无法播放。'+(e.message||'请稍后重试。')
    }
  }
  start(0)
}
