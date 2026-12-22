import {openReplay} from './replay.js?v=2'
import {configuration} from './cloud.js'

// Reports stay outside the offline editor cache. Only the art metadata is
// shared between games, and only after both files have loaded successfully.
let shared
async function read(path,signal,cache='default'){
  try{
    const response=await fetch(path,{signal,cache})
    if(response.ok)return await response.json()
  }catch{
    signal.throwIfAborted()
  }
  throw Error('未能读取回放文件，请检查网络或刷新赛程。')
}

async function resources(signal){
  if(shared)return shared
  const [catalog,meta]=await Promise.all([
    read('replay/catalog.json',signal),read('meta.json',signal)
  ])
  if(catalog.version!==1 || !meta.heroes)throw Error('动画资源版本不兼容，请刷新页面。')
  shared={catalog,heroes:meta.heroes}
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

export function openStaticReplay(eventId,games,options){
  openReplay(games,async(game,signal)=>{
    const {match,attempt,id}=game
    if(!/^[a-f0-9]{16}$/.test(eventId) || !/^[1-9]\d{0,8}-[1-3]-[1-3]$/.test(id)
       || id!==[match,game.game,attempt].join('-'))throw Error('无效的回放编号。')
    const [file,{catalog,heroes}]=await Promise.all([
      recording(eventId,game,signal),resources(signal)
    ])
    const {record}=file
    if(file.version!==catalog.version || record?.match!==match || record.game!==game.game
       || record.attempt!==attempt || record.rounds!==game.rounds)
      throw Error('本局回放与已发布赛程不符，请刷新赛程。')
    return {data:{...catalog,record},heroes}
  },options)
}
