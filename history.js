import {configuration, readPublic, watch} from './cloud.js'
// playback
import {recordings} from './watch.js'
// /playback

const $=s=>document.querySelector(s)
const refresh=$('#refresh')
let previous
function edition(row){
  if(!/^[a-f0-9]{16}$/.test(row.event))throw Error()
  const card=$('#edition').content.cloneNode(true)
  const url='scores.html?event='+row.event
  const date=new Date(row.updated*1000).toLocaleDateString('zh-CN')
  card.querySelector('.phase').textContent=row.stage+'　·　'+date+' 更新'
  card.querySelector('h2').textContent=row.name
  card.querySelector('p').textContent=row.count+' 支队伍　·　已结束 '+row.done+' / '+row.total+' 场'
  card.querySelector('.open').href=url
// playback
  if(row.replay_count){
    const films=card.querySelector('.films')
    films.hidden=false
    films.href=url+'#replays'
    films.textContent='回放 '+row.replay_count+' 局'
  }
// /playback
  card.querySelector('.rank').href=url+'#ranking'
  card.querySelector('.tree-link').href=url+'#knockout'
  return card
}
async function load(){
  try{
    const config=await configuration()
    const rows=await readPublic(config,'history')
    // playback
    if(config.cloud&&rows.some(row=>row.replay_count===undefined)){
      const index=await recordings()
      for(const row of rows)if(row.replay_count===undefined&&index?.[row.event]?.count)row.replay_count=index[row.event].count
    }
    // /playback
    const content=JSON.stringify(rows)
    if(content!==previous)$('#editions').replaceChildren(...rows.map(edition))
    previous=content
    $('#empty').hidden=rows.length!==0
    $('#status').textContent='已收录 '+rows.length+' 届赛事'
  }catch{
    $('#status').textContent='赛事列表暂时无法加载，请稍后刷新。'
  }
}
watch(load, {button:refresh, interval:120000})
