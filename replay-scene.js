import {art,heroName} from './panel.js'
import {drawClip} from './replay-ccbi.js'
import {buildTimeline} from './replay-timeline.js'

const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
const mix=(a,b,t)=>a+(b-a)*t
const ui=name=>'v2/fightUI/'+name+'.png'
// common/constants.lua uses normalized foot positions with y up.
const feet=[[.1,.2],[.35,.2],[.23,.35],[.22,.05]]
const bodyScale=.57*540/512
const backIn=t=>t*t*(2.70158*t-1.70158)
const direction=u=>u.side===1?1:-1
const clipName=(fx,u)=>u.side===2&&fx.enemy||fx.file

function resultText(record){
  const winner=record.sides.find(s=>s.entry===record.winner)
  if(!winner)return record.decision==='group_draw'?'平局 · 各得 1 分':'平局 · 原攻守重赛'
  const decision={hp_ratio:'剩余生命比例',alive:'存活数',lot:'抽签'}[record.decision]
  return 'AB'[record.teams.indexOf(record.winner)]+' 队 · '+winner.name+' 获胜'+(decision?' · 平局后按'+decision+'裁定':'')
}

// The static catalog is shared across every game. Select on the actual
// timeline so we never download an entire season's labels and effect sheets.
async function loadImages(data,actors,timeline,signal) {
  const required=new Set([...data.stage,...[...actors.values()].map(a=>a.body)])
  const paths=new Set(required), clips=new Set()
  function label(id){
    if(data.labels[id])paths.add(data.labels[id])
  }
  function effect(fx,actor){
    if(fx)clips.add(clipName(fx,actor))
  }
  for(const step of timeline.steps){
    if(step.upkeep)continue
    const actor=actors.get(step.actor)
    const fx=actor.skill(step.action)
    for(const stage of ['cast','fly','hit'])effect(fx[stage],actor)
    label(step.action.skill_type)
  }
  for(const f of timeline.labels){
    const actor=actors.get(f.id)
    if(!actor)continue
    if(f.kind==='skill'){
      label(f.value)
      effect(data.skills[f.value]?.hit,actor)
    }else if(f.kind==='effect'){
      label(f.type_id)
      effect(data.extras[f.family]?.hit,actors.get(f.target)||actor)
    }
  }
  for(const side of [1,2]){
    effect(data.extras.enter?.hit,{side})
    effect(data.extras.death?.hit,{side})
  }
  let incomplete=false
  for(const name of clips){
    const clip=data.animations[name]
    if(!clip){incomplete=true;continue}
    for(const frame of Object.values(clip.frames))paths.add(frame.image)
  }
  const images=new Map()
  await Promise.all([...paths].map(async path=>{
    const img=new Image()
    img.src=(path.startsWith('chars/')?'./art/':'./replay-art/')+path
    const cancel=()=>img.removeAttribute('src')
    signal.addEventListener('abort',cancel,{once:true})
    try{
      await img.decode()
      images.set(path,img)
    }catch{
      if(required.has(path))throw Error('缺少战场或神仙立绘，请刷新页面后重试。')
    }finally{
      signal.removeEventListener('abort',cancel)
    }
  }))
  signal.throwIfAborted()
  return {images,missing:incomplete || images.size!==paths.size}
}

function actionSounds(steps,actors){
  const sounds=[]
  for(const step of steps){
    if(step.upkeep)continue
    const {skill,side}=actors.get(step.actor)
    const action=skill(step.action)
    for(const stage of ['cast','fly','hit']){
      const fx=action[stage]
      if(!fx)continue
      const start=step.start+(stage==='cast'?0:action.delay)+(stage==='hit'?action.travel:0)
      for(const [at,file] of (side===2&&fx.enemySounds||fx.sounds||[]))sounds.push({time:start+at,file})
    }
  }
  return sounds.sort((a,b)=>a.time-b.time)
}

function pose(u,actor,t,step,elapsed,target,floats){
  const dir=direction(u), {baseX,baseY,height}=actor
  const breath=(1-Math.cos(Math.PI*t/(4.5*height/540)))/2
  let x=baseX,y=baseY-1.62*breath,scale=1+.02*breath,tilt=0,echo=0
  const age=u.entered===null?-1:t-u.entered
  const dying=u.died===null?-1:t-u.died
  let alpha=u.active?1:dying>=0?clamp(1-dying/.4):0
  if(age>=0 && age<.32){
    x-=dir*130*(1-age/.32)**3
    alpha*=clamp(age/.18)
  }
  const attacking=step && !step.upkeep && step.actor===u.id && elapsed<step.duration
  if(attacking){
    const fx=actor.skill(step.action)
    if(step.action.skill_type===1 && elapsed<.3)echo=elapsed/.3
    if(fx.melee){
      const wind=clamp((elapsed-.3)/.35)
      const rush=backIn(clamp((elapsed-.65)/.3))
      const retreat=backIn(clamp((step.duration-elapsed)/.25))
      const move=elapsed<step.hit?rush:retreat
      const pull=Math.sin(wind*Math.PI)
      x=mix(baseX-dir*35*pull,target.baseX-dir*125,move)
      y=mix(baseY,target.baseY,move)-Math.sin(move*Math.PI)*27
      tilt=dir*(Math.sin(move*Math.PI)*.16-pull*.09)
    }else{
      const wind=clamp((elapsed-(step.action.skill_type===1 ? .3 : 0))/(fx.delay||.35))
      const release=clamp((elapsed-(fx.delay||.35))/.38)
      const cast=Math.sin(wind*Math.PI)-Math.sin(release*Math.PI)
      x-=dir*cast*22
      tilt=-dir*cast*.095
      scale+=.06*Math.sin(Math.PI*elapsed/step.duration)
    }
  }
  const hurt=floats.find(f=>f.id===u.id && f.kind==='damage' && f.age<.3)
  if(hurt){
    const kick=Math.sin(Math.PI*hurt.age/.3)
    x-=dir*kick*19
    tilt-=dir*kick*.105
  }
  return {...u,x,y,scale,tilt,alpha,echo,age,dying,dir,attacking,center:y-height*scale/2}
}

// The bitmap font stores 0..9 in 31-pixel cells, followed by minus and plus.
function numberSheets(img){
  return ['#fff2db','#8dff91','#ffd24d'].map(color=>{
    const sheet=document.createElement('canvas')
    sheet.width=img.width
    sheet.height=img.height
    const g=sheet.getContext('2d')
    g.drawImage(img,0,0)
    g.globalCompositeOperation='source-in'
    g.fillStyle=color
    g.fillRect(0,0,img.width,img.height)
    return sheet
  })
}

export async function createScene(canvas,data,heroes,signal) {
  const {record,skills,extras,animations,labels,far}=data
  const skillFor=(a,u)=>skills[a.skill_type===1&&far.includes(u.type)?'far':a.skill_type]||{}
  const timeline=buildTimeline(record,(a,u)=>{
    const fx=skillFor(a,u)
    const hit=fx.impact??.55
    const duration=fx.duration??Math.max(hit+.65,(fx.delay||0)+(fx.travel||0)+(animations[fx.hit?.file]?.duration||0))
    return {hit,duration}
  })
  const actors=new Map(timeline.units.map(u=>{
    const h=heroes[u.type], c={reborn_layer:u.reborn}
    const [x,y]=feet[u.lane-1]
    const body=h && (art(h,c).body||h.art.body)
    if(!body)throw Error('当前版本找不到战报中的神仙 '+u.type)
    return [u.id,{side:u.side,body,name:heroName(h,c),baseX:(u.side===1?x:1-x)*960,
      baseY:(1-y)*540,skill:a=>skillFor(a,u)}]
  }))
  const {images,missing}=await loadImages(data,actors,timeline,signal)
  for(const actor of actors.values())actor.height=images.get(actor.body).height*bodyScale
  const numbers=numberSheets(images.get('number/all_number_white.png'))
  const endTitle=resultText(record)
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.setTransform(canvas.width/960,0,0,canvas.height/540,0,0)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.lineJoin='round'

  function text(value,x,y,size,color='#fff8ea',width=210){
    ctx.font='500 '+size+'px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.lineWidth=Math.max(2,size*.13)
    ctx.strokeStyle='#351704bb'
    ctx.strokeText(value,x,y,width)
    ctx.fillStyle=color
    ctx.fillText(value,x,y,width)
  }
  function picture(path,x,y,w,h){
    const img=images.get(path)
    if(!img)return
    h=h||w*img.height/img.width
    ctx.drawImage(img,x-w/2,y-h/2,w,h)
  }

  function drawFighter(p){
    if(!p.alpha)return
    const body=images.get(actors.get(p.id).body)
    ctx.save()
    ctx.globalAlpha=p.alpha
    ctx.translate(p.x,p.y)
    ctx.rotate(p.tilt)
    ctx.scale(p.dir*p.scale*bodyScale,p.scale*bodyScale)
    ctx.drawImage(body,-body.width/2,-body.height)
    if(p.echo){
      ctx.globalAlpha*=1-p.echo
      ctx.scale(1+.4*p.echo,1+.4*p.echo)
      ctx.drawImage(body,-body.width/2,-body.height)
    }
    ctx.restore()
  }
  function drawBar(p){
    if(!p.active || p.attacking || p.age<.2)return
    const actor=actors.get(p.id)
    const y=Math.max(90,p.y-actor.height-17)
    const x=p.x
    text(actor.name,x,y-17,19)
    picture(ui('blood_char1'),x,y,117)
    const width=111*p.hp/p.maxHp
    if(width>0)picture(ui('blood_char2'),x-55.5+width/2,y,width,4.2)
    text(p.hp,x,y+1,17)
  }
  function drawHeader(totals){
    picture(ui('gate_name_bkg'),480,40,950)
    text('论道·第'+record.game+'局',480,40,26,'#ffe1a1',167)
    totals.forEach(({hp,maxHp},index)=>{
      const ratio=clamp(hp/maxHp)
      ctx.save()
      if(index){ctx.translate(960,0);ctx.scale(-1,1)}
      ctx.save()
      ctx.beginPath()
      ctx.rect(12,22,354*ratio,16)
      ctx.clip()
      ctx.drawImage(images.get(ui('blood_big')),12,24,354,11)
      ctx.restore()
      for(let i=1;i<=3;i++){
        const threshold=.29*i
        picture(ui('blood_star'+(ratio>=threshold?2:1)),12+354*threshold,24,12.7)
      }
      ctx.restore()
      text(record.sides[index].name,index?653:307,51,17,'#fff8ef',108)
    })
  }
  function effect(fx,u,time,x=u.x,y=u.center){
    if(!fx || time<0)return
    const clip=animations[clipName(fx,u)]
    for(const [delay,dx,dy,scale] of fx.burst||[[0,0,0,fx.scale]]){
      drawClip(ctx,images,clip,time-delay,x+u.dir*(fx.x+dx),y-fx.y-dy,scale)
    }
  }
  function drawAttack(poses,step,t){
    const u=poses.get(step.actor), aim=poses.get(step.target)
    const fx=actors.get(u.id).skill(step.action)
    const {cast,fly,hit,travel,delay}=fx
    effect(cast,u,t)
    if(fly){
      const fraction=fly.stationary?1:1-(1-clamp((t-delay)/travel))**2
      effect(fly,u,t-delay,mix(u.x,aim.x,fraction),mix(u.center,aim.center,fraction))
    }
    if(hit){
      const age=t-delay-travel
      if(fx.area)effect(hit,u,age,aim.side===1?240:720,270)
      else{
        for(const p of poses.values()){
          if(p.side===aim.side && (p===aim || step.action.damage_list[p.order-1])){
            effect(hit,u,age,p.x,p.center)
          }
        }
      }
    }
    const key=labels[step.action.skill_type]
    if(key && t<.88){
      ctx.save()
      ctx.globalAlpha=clamp((.88-t)*4)
      const width=images.get(key)?.height>100?165:140
      picture(key,clamp(u.x+u.dir*100,95,865),clamp(u.center-32,152,386),width*(1+.35*(1-clamp(t*5))))
      ctx.restore()
    }
  }
  function drawNotice(f,poses){
    const u=poses.get(f.id)
    if(!u || f.value===150061 || [13,163].includes(f.value%1000))return
    const dest=poses.get(f.target)||u
    const passive=f.kind==='skill'
    const fx=extras[f.family]
    if(!passive && f.detail!=='assault_bonus' &&
       (f.family!==20 || [100200,101200,101201].includes(f.value))){
      effect(fx?.hit,dest,f.age)
    }
    const label=labels[passive?f.value:f.type_id]
    if(!label)return
    ctx.save()
    ctx.globalAlpha=clamp((.9-f.age)*4)
    const width=passive?142:100
    picture(label,clamp(u.x,width/2,960-width/2),u.center+24-f.slot*38-f.age*34,width)
    ctx.restore()
  }
  function drawNumber(f,p){
    const heal=f.kind==='heal'
    const lines=f.bonus?[f.bonus,f.value-f.bonus]:[f.value]
    const sheet=numbers[heal?1:f.critical?2:0]
    ctx.save()
    ctx.globalAlpha=clamp((.9-f.age)*4)
    ctx.shadowColor=heal?'#063a12':'#570909'
    ctx.shadowBlur=5
    ctx.shadowOffsetY=2
    const size=(f.critical?30:24)*(1+.4*(1-clamp(f.age*4)))
    const y=Math.max(95,p.center-18-f.slot*39-f.age*68)
    lines.forEach((amount,line)=>{
      const digits=(heal?'+':'-')+amount
      const w=digits.length*size*.85
      const x=clamp(p.x,w/2+4,956-w/2)
      for(const [index,c] of [...digits].entries()){
        const src=c==='+'?337:c==='-'?310:31*Number(c)
        const dx=x-w/2+index*size*.85, dy=y+line*size
        for(let n=0;n<2;n++)ctx.drawImage(sheet,src,0,src>=310?26:31,31,dx,dy,size,size)
      }
    })
    ctx.restore()
  }

  function render(time){
    const {step,elapsed,units,totals,floats,ended}=timeline.at(time)
    const target=actors.get(step?.target)
    const entries=units.map(u=>pose(u,actors.get(u.id),time,step,elapsed,target,floats))
    const poses=new Map(entries.map(p=>[p.id,p]))
    ctx.drawImage(images.get('map/special/fsb.jpg'),0,0,960,540)
    entries.sort((a,b)=>Number(a.attacking)-Number(b.attacking)||a.y-b.y)
    for(const p of entries){
      drawFighter(p)
      // A passive uses its owner's draw depth and body height. Rear-lane
      // lighting belongs behind the foreground fighters and their HP labels.
      if(p.age>=0 && p.age<.6)effect(extras.enter?.hit,p,p.age)
      if(p.dying>=0 && p.dying<1)effect(extras.death?.hit,p,p.dying)
      for(const f of floats){
        if(f.kind!=='skill' || f.id!==p.id)continue
        const hit=skills[f.value]?.hit
        if(hit)effect({...hit,scale:hit.scale*actors.get(p.id).height/540},p,f.age)
      }
    }
    for(const p of entries)drawBar(p)
    if(step && !step.upkeep && !ended)drawAttack(poses,step,elapsed)
    for(const f of floats)if(f.kind==='skill'||f.kind==='effect')drawNotice(f,poses)
    for(const f of floats)if(f.kind==='damage'||f.kind==='heal')drawNumber(f,poses.get(f.id))
    drawHeader(totals)
    if(ended){
      ctx.fillStyle='rgba(21,12,7,.73)'
      ctx.fillRect(0,193,960,154)
      text(endTitle,480,241,34,'#ffda88',880)
      const names=record.teams.map(id=>record.sides.find(s=>s.entry===id).name)
      text('A  '+names[0]+'   '+record.score.join(' ∶ ')+'   B  '+names[1],480,300,24,'#fff5df',830)
    }
    let caption='双方入场 · 开场被动'
    if(ended)caption=endTitle
    else if(step){
      const action=step.upkeep?'持续效果':data.names[step.action.skill_type]
      const actor=actors.get(step.actor)
      caption=(actor.side===1?'攻方 ':'守方 ')+actor.name+' · '+action+(step.upkeep?'':' → '+target.name)
    }
    return {step,ended,caption}
  }
  return {timeline,render,sounds:actionSounds(timeline.steps,actors),incomplete:data.incomplete||missing}
}
