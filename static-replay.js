import {openReplay} from './replay.js'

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

export function openStaticReplay(eventId,games){
  openReplay(games,async(game,signal)=>{
    const {match,attempt,id}=game
    if(!/^[a-f0-9]{16}$/.test(eventId) || !/^[1-9]\d{0,8}-[1-3]-[1-3]$/.test(id)
       || id!==[match,game.game,attempt].join('-'))throw Error('无效的回放编号。')
    const [file,{catalog,heroes}]=await Promise.all([
      read('data/replays/'+eventId+'/'+id+'.json',signal,'no-cache'),resources(signal)
    ])
    const {record}=file
    if(file.version!==catalog.version || record?.match!==match || record.game!==game.game
       || record.attempt!==attempt || record.rounds!==game.rounds)
      throw Error('本局回放与已发布赛程不符，请刷新赛程。')
    return {data:{...catalog,record},heroes}
  })
}
