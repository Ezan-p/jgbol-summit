import {portrait,heroName,esc} from './panel.js'
import {configuration} from './cloud.js'

// Only art metadata is shared between games. Reports stay outside the offline cache.
let shared,heroes
async function read(path,signal,cache='default'){
  try{
    const response=await fetch(path,{signal,cache})
    if(response.ok)return await response.json()
  }catch{
    signal.throwIfAborted()
  }
  throw Error('未能读取回放文件，请检查网络或刷新赛程。')
}

async function heroCatalog(signal){
  if(heroes)return heroes
  const meta=await read('meta.json',signal)
  if(!meta.heroes)throw Error('神仙资料版本不兼容，请刷新页面。')
  heroes=meta.heroes
  return heroes
}

async function resources(signal){
  if(shared)return shared
  const [catalog,heroes]=await Promise.all([
    read('replay/catalog.json',signal),heroCatalog(signal)
  ])
  if(catalog.version!==1)throw Error('动画资源版本不兼容，请刷新页面。')
  shared={catalog,heroes}
  return shared
}

async function recording(eventId,game,signal){
  const path='data/replays/'+eventId+'/'+game.id+'.json'
  if(game.digest===undefined)return read(path,signal,'no-cache')
  const config=await configuration(signal)
  if(!config.cloud || !/^[a-f0-9]{64}$/.test(game.digest))throw Error('回放来源异常，请刷新赛程。')
  const response=await fetch((config.route||config.origin)+'/'+path,{
    signal, cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'
  })
  if(response.status===404)throw Error('本局回放已撤下，请刷新赛程。')
  if(!response.ok)throw Error('无法加载云端回放，请稍后重试。')
  const bytes=await response.arrayBuffer()
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  const digest=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
  if(digest!==game.digest)throw Error('回放版本已变更，请刷新赛程。')
  return JSON.parse(new TextDecoder().decode(bytes))
}

async function readRecord(eventId,game,signal){
  const {match,attempt,id}=game
  if(!/^[a-f0-9]{16}$/.test(eventId) || !/^[1-9]\d{0,8}-[1-3]-[1-3]$/.test(id)
     || id!==[match,game.game,attempt].join('-'))throw Error('无效的回放编号。')
  const {version,record}=await recording(eventId,game,signal)
  if(version!==1 || record?.match!==match || record.game!==game.game
     || record.attempt!==attempt || record.rounds!==game.rounds)
    throw Error('本局回放与已发布赛程不符，请刷新赛程。')
  return record
}

// The first side is the attacker, even when the draw order is reversed.
// A preview never starts the player or reports the game's outcome.
export async function lineupPreview(eventId,game,seat,name,signal,power){
  const [record,catalog]=await Promise.all([readRecord(eventId,game,signal),heroCatalog(signal)])
  const side=record.sides.findIndex(s=>s.entry===seat&&s.name===name)
  const rows=record.replay.line_up_msg.lineup
  if(![0,1].includes(side)||!Array.isArray(rows)||!rows.length||rows.length>8)
    throw Error('阵容与公开赛程不符，请刷新赛程。')
  const prefix=side===0?'src_':'des_'
  // Older publications do not have panel values. Keep their lineup usable.
  const validPower=v=>Number.isSafeInteger(v)&&v>=0&&v<=2147483647
  const slots=power?.slots
  const hasPower=validPower(power?.total)&&Array.isArray(slots)&&slots.length===8&&
    slots.every((v,i)=>rows[i]?.[prefix+'type']?validPower(v):v===null)&&
    power.total===Math.min(2147483647,slots.reduce((sum,v)=>sum+(v??0),0))
  const number=n=>n.toLocaleString('zh-CN')
  const total=hasPower?`<div class="lineup-total"><span>总战力</span><strong>${number(power.total)}</strong></div>`:''
  function slot(index){
    const row=rows[index]
    const type=row?.[prefix+'type']
    const hero=catalog[type]
    const unit={reborn_layer:row?.[prefix+'reborn']}
    const title=type?(hero?heroName(hero,unit):'未知神仙'):'空位'
    const face=hero?portrait(hero,unit):'<span class="empty-slot">–</span>'
    const value=hasPower&&type?`<span class="unit-power" aria-label="战力 ${number(slots[index])}">${number(slots[index])}</span>`:''
    return `<li><div>${face}<small>${index+1}</small></div><span class="unit-name">${esc(title)}</span>${value}</li>`
  }
  function line(label,start){
    return `<section><h3>${label}</h3><ol>${[0,1,2,3].map(i=>slot(i+start)).join('')}</ol></section>`
  }
  return total+line('首发',0)+line('替补',4)
}

export async function openStaticReplay(eventId,games,options){
  const {openReplay}=await import('./replay.js?v=2')
  openReplay(games,async(game,signal)=>{
    const [record,{catalog,heroes}]=await Promise.all([
      readRecord(eventId,game,signal),resources(signal)
    ])
    return {data:{...catalog,record},heroes}
  },options)
}
