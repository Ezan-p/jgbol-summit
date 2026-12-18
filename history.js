const $=s=>document.querySelector(s)
const refresh=$('#refresh')
function edition(row){
  if(!/^[a-f0-9]{16}$/.test(row.event))throw Error()
  const card=$('#edition').content.cloneNode(true)
  const url='scores.html?event='+row.event
  const date=new Date(row.updated*1000).toLocaleDateString('zh-CN')
  card.querySelector('.phase').textContent=row.stage+'　·　'+date+' 更新'
  card.querySelector('h2').textContent=row.name
  card.querySelector('p').textContent=row.count+' 支队伍　·　已结束 '+row.done+' / '+row.total+' 场'
  card.querySelector('.open').href=url
  card.querySelector('.rank').href=url+'#ranking'
  card.querySelector('.tree-link').href=url+'#knockout'
  return card
}
async function load(){
  refresh.disabled=true
  try{
    const response=await fetch('data/history.json',{cache:'no-cache',signal:AbortSignal.timeout?.(12000)})
    if(!response.ok)throw Error()
    const rows=await response.json()
    $('#editions').replaceChildren(...rows.map(edition))
    $('#empty').hidden=rows.length!==0
    $('#status').textContent='已收录 '+rows.length+' 届赛事'
  }catch{
    $('#status').textContent='赛事列表暂时无法加载，请稍后刷新。'
  }finally{
    refresh.disabled=false
  }
}
refresh.onclick=load
load()
