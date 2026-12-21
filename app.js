import {panel, portrait, avatar, heroName, esc, findItem, equipOrder, iconFor, stoneIcon, slot, fates, bagua} from './panel.js'
import {exchange, removeUnit, replaceHero, updateItem, stone, trimAwakening, holeLimit, skillOpen, setSkillOpen, washSupport, growthLimits, levelTargets, stoneTargets, applyMax, canTarget, setTarget} from './edits.js'
import {bonusEditor,overview,breakdown,changeBonus,applyBonus,setSummary,setCatalog,starLinks,soulPage} from './bonuses.js'

const $ = s=>document.querySelector(s)
let contest,saving=false,rendering=false
const locked=()=>!!(contest&&result?.entry?.submitted)
const tabs=['NPC 资料','神仙养成','装备法术','精魄命星','八卦助阵','属性加成']
let bonusPage='practice'
let supportSlot=0, supportPage=0, listScroll=0, washFrom='hp', washTo='gongji'
const editingSlot=()=>tab===4&&supportSlot||selected
const lanes=['中路后位','中路前位','上路','下路']
const stats=['hp','gongji','fangyu','magic'], labels=['生命','攻击','防御','法力']
const styles={counter:'反击',sustain:'续航',hybrid:'混合',reserve:'替补',assault:'强袭',spell:'法术'}
const paths={
  folder:'M3 6V4h7l2 3h9v13H3ZM3 10h18',
  save:'M4 3h13l4 4v14H4ZM8 3v6h8V3M8 21v-8h9v8',
  plus:'M12 4v16M4 12h16', library:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
  import:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',export:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',redo:'m15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6', close:'m6 6 12 12M6 18 18 6',
  change:'M3 8h17l-4-4m5 12H4l4 4', check:'m4 12 5 5L20 6', dash:'M5 12h14',
  team:'M2 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M5 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0m12-3a4 4 0 0 1 0 7m2 4q3 1 3 5',
  eye:'M2 12Q12-4 22 12 12 28 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  down:'m6 9 6 6 6-6', edit:'m4 16 12-12 4 4-12 12H4zm10-10 4 4',
  spark:'M12 2Q13 11 22 12 13 13 12 22 11 13 2 12 11 11 12 2Z'
}
const svg = key=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`
const btn=(act,label,icon='',cls='',disabled=false)=>`<button data-act="${act}" class="${cls}" ${disabled?'disabled':''}>${icon?svg(icon):''}${label}</button>`
const tool=(act,icon,name,disabled=false)=>`<button class="tool" title="${name}" aria-label="${name}" data-act="${act}" ${disabled?'disabled':''}>${svg(icon)}</button>`
const fmt=n=>n.toLocaleString('en-US')
const opt=(v,t,selected,disabled=false)=>`<option value="${esc(v)}" ${String(v)===String(selected)?'selected':''} ${disabled?'disabled':''}>${esc(t)}</option>`
const options=(o,val)=>Object.entries(o).map(([v,t])=>opt(v,t,val)).join('')
const field=(label,key,value,max=40,required=false)=>`<label>${label}${required?'（必填）':''}<input data-key="${key}" value="${esc(value)}" maxlength="${max}" ${required?'required':''}></label>`
const select=(label,key,choices,disabled=false)=>`<label>${label}<select data-key="${key}" ${disabled?'disabled':''}>${choices}</select></label>`
const number=(label,key,value,min,max,disabled=false)=>`<label>${label}<input type="number" data-key="${key}" value="${esc(value||0)}" min="${min}" max="${max}" ${disabled?'disabled':''}></label>`
const heading=(text,extra='')=>`<h3>${text}${extra}</h3>`
const grid=(...html)=>`<div class="grid">${html.join('')}</div>`
const modal=$('#modal'), stage=$('#stage'), editor=$('#editor')
let m, result, selected=1, tab=1, focusItem='gear:1', expanded=false, reverse=false, swapFrom=0
let past=[], future=[], queue=Promise.resolve(), timer, saved=true
const current=()=>result.npc.role
const hero=(r=current())=>slot(r,selected)
const name=c=>heroName(m.heroes[c.type],c)
const face=c=>portrait(m.heroes[c.type],c)
const copy=obj=>structuredClone(obj)
const active=(idx)=>idx===selected?'active':''
const message=(txt,error=false)=>{
  const el=$('#toast')
  ;(modal.open?modal:document.body).append(el)
  clearTimeout(timer)
  el.className=error?'error':''
  el.textContent=txt; el.hidden=false
  timer=setTimeout(()=>el.hidden=true,3600)
}
import {api, showFailure} from './drafts.js'
function renderHead() {
  const status=contest?(saving?'正在保存…':contest.status(result.entry)):result.entry?'自建库已保存':saved?'本机草稿':'未保存'
  $('#sync').innerHTML=`<i></i>${status}`+(result.warnings.length?btn('warnings',result.warnings.length+' 条提醒','','alert'):'')
  $('#history').innerHTML=(contest?'':btn(result.entry?'copy':'store',result.entry?'另存副本':'存入自建库','save','mini'))+
    tool('undo','undo','撤销 ⌘Z',locked()||!past.length)+tool('redo','redo','重做',locked()||!future.length)
    +'<span></span>'+btn('expand',stage.hidden?'展开预览':'放大预览',stage.hidden?'eye':'expand','flat')
}
function render() {
  if(!result)return
  const r=current()
  if(supportSlot&&!slot(r,supportSlot))supportSlot=0
  if(!hero()) selected=r.corteges.find(x=>x.order)?.order||1
  const empty=!hero()
  if(empty)swapFrom=0
  renderHead()
  $('#game').innerHTML=panel(m,result,selected,expanded)
  $('#bonuses').innerHTML=overview(m,result,hero(),tab===5?bonusPage:'')
  $('#roster').innerHTML=`<div class="row"><h2>${svg('team')}出战阵容 <small>${r.corteges.filter(c=>c.order).length} / ${result.caps.formation_slots}</small></h2>
    <div class="actions"><span>${empty?'点击空位添加神仙':swapFrom?'选择目标阵位':'拖动头像交换阵位'}</span>${btn('swap',swapFrom?'取消换位':'换位','change','mini',empty)}</div></div>`+
    ['首发','替补'].map((label,j)=>`<div class="lane"><b>${label}</b>${lanes.map((lane,k)=>{
      const n=4*j+k+1, c=slot(r,n), locked=!c&&n>result.caps.formation_slots
      return `<button class="unit ${active(n)}" data-act="select:${n}" data-unit="${n}" draggable="${!!c}" ${locked?'disabled':''} title="${n} 号 · ${j?'接替 '+(k+1)+' 号':lane}">
        ${c?face(c):'<span class="empty">'+(locked?'–':'＋')+'</span>'}<span>${c?name(c):locked?'未解锁':'添加神仙'}<small>${c?fmt(c.combat_power):lane}</small></span><i>${n}</i></button>`
    }).join('')}</div>`).join('')
  $('#tabs').innerHTML=tabs.map((x,i)=>btn('tab:'+i,x,'',tab===i?'active':'')).join('')
  const y=editor.querySelector('#first-hero')&&!empty?0:editor.scrollTop
  const focus=document.activeElement?.dataset.key
  // A previous request can return while the next field is still being typed.
  const pending=contest&&focus&&document.activeElement.matches('input')&&
    document.activeElement.value!==document.activeElement.defaultValue?document.activeElement.value:null
  const chooseFirst=empty&&[1,2,3,6].includes(tab)
  const view=chooseFirst?heading('选择首位出战神仙','<small>1 号位</small>')+'<div id="first-hero"></div>':
    [profileEditor,heroEditor,itemsEditor,itemsEditor,supportEditor,()=>bonusEditor(m,result,hero(),bonusPage),()=>bonusEditor(m,result,hero(),'soul')][tab]()
  // Chromium may dispatch change/blur while replacing the focused input.
  rendering=true
  try{editor.innerHTML=view}finally{rendering=false}
  if(chooseFirst)picker('heroes',1,$('#first-hero'))
  if(locked())contest.readOnly($('main'))
  editor.scrollTop=y
  if(focus){
    const field=editor.querySelector('[data-key="'+focus+'"]')
    if(field&&pending!==null&&!field.disabled){
      field.value=pending
      // Restoring a value programmatically does not produce a change on blur.
      field.onchange=()=>{field.onblur=null}
      field.onblur=()=>{if(field.isConnected&&field.value!==field.defaultValue)change({target:field})}
    }
    field?.focus({preventScroll:true})
  }
}
function enqueue(task) {
  queue=queue.then(task).catch(err=>{render();message(err.message,true)})
}
function commit(next,record=true,nextSelection=selected) {
  if(record && result) {past.push({result,selected});if(past.length>32)past.shift();future=[]}
  selected=nextSelection
  result=next
  render()
}
async function settle(npc,entry) {
  if(contest){saving=true;$('#sync').textContent='正在保存…'}
  try{
    const next=await api('save',{npc,entry})
    // All history states in this editing session share the current revision.
    if(contest)delete entry.adjustments
    Object.assign(entry,next.entry)
    next.entry=entry
    return next
  }finally{saving=false}
}
function edit(fn,nextSelection) {
  if(locked())return
  const n=editingSlot()
  enqueue(async()=>{
    const npc=copy(result.npc),r=npc.role
    fn(r,slot(r,n),npc)
    // Do not offer undo back to a legacy draft missing its required style.
    const record=!contest||(contest.complete(result.entry)&&!result.entry.adjustments)
    const next=await settle(npc,result.entry)
    commit(next,record,nextSelection)
  })
}
function historyMove(undo) {
  if(locked())return
  enqueue(async()=>{
    const src=undo?past:future,dst=undo?future:past
    if(!src.length) return
    const state=src[src.length-1]
    let next=state.result
    if(result.entry && next.entry===result.entry)next=await settle(next.npc,result.entry)
    dst.push({result,selected})
    src.pop()
    selected=state.selected;swapFrom=0
    commit(next,false)
  })
}
function summary(c) {
  const h=m.heroes[c.type]
  return `<div class="summary">${face(c)}<div><strong>${name(c)}</strong><span class="quality">${'★'.repeat(h.quality)}</span>
    <small>${c.order} 号位 · ${c.order>4?'替补': '首发'} · ${lanes[(c.order-1)%4]}</small></div>
    ${btn('change:'+c.order,'更换','change','mini')}</div>`
}
function profileEditor() {
  const npc=result.npc,p=npc.player_profile,r=npc.role
  const heads=m.heroes[p.head_type]?[p.head_type,...m.heads]:m.heads
  const common=heading('玩家头像','<small>'+p.gender+' · '+p.head_type+'</small>')+
    '<div class="avatars">'+heads.map(n=>btn('head:'+n,avatar(n,m.heroes),'',n===p.head_type?'active':'')).join('')+'</div>'
  const fields=[field('昵称','p.role_name',p.role_name,24,!!contest),number('玩家 ID','p.role_id',p.role_id,1,2147483647),
      number('主角等级','r.level',r.level,1,99),number('VIP 等级','p.vip_level',p.vip_level,0,10),
      select('境界','r.reborn_layer',options(['未渡劫','一重','二重','三重','四重'],r.reborn_layer)),
      select('天赋','p.cur_genius_type',opt(0,'无天赋',p.cur_genius_type)+Object.values(m.runes).map(x=>opt(x.id,x.name,p.cur_genius_type)).join(''))]
  if(contest)return common+grid(...fields)+field('阵容流派','n.lineup_style',npc.lineup_style,40,true)
  const tiers=Object.fromEntries(Object.entries(m.tiers).map(([k,v])=>[k,k+' · '+v]))
  for(let i=1;i<=6;i++)tiers['E'+i]='极高 E'+i
  return common+grid(...fields,
      select('档位','n.tier',options({[npc.tier]:npc.tier,...tiers},npc.tier)),
      select('流派','n.archetype',options({[npc.archetype]:npc.archetype,...styles},npc.archetype)))+
    '<p class="hint">档位与流派仅作标记。按等级和流派生成整队，请使用「新建」。</p>'+
    heading('个人资料')+grid(field('籍贯','p.region',p.region),field('性格','p.personality',p.personality),
    field('活跃时段','p.active_period',p.active_period),field('签名','p.signature',p.signature,120))+
    field('设计编号','n.npc_id',npc.npc_id,100)
}
const buildNames={attack:'物攻型',endurance:'防守型',magic:'法力型',even:'均分'}
function potentialPoints({budget,autoStyle},mode,stat) {
  if(mode==='single')return stats.map(k=>k===stat?budget:0)
  const style=mode==='auto'?autoStyle:mode
  const weights=style==='even'?[25,25,25,25]:m.potentialWeights[style]
  const points=weights.map(w=>Math.floor(budget*w/100))
  points[weights.indexOf(Math.max(...weights))]+=budget-points.reduce((a,b)=>a+b)
  return points
}
function potentialPresets(c,d) {
  const button=(mode,label,stat)=>{
    const points=potentialPoints(d,mode,stat)
    const match=d.budget>0&&points.every((v,i)=>v===c[stats[i]+'_plus'])
    return btn('build:'+mode+(stat?':'+stat:''),label,'',match?'active':'')
  }
  const single=['gongji','hp','fangyu','magic'].map(k=>button('single',labels[stats.indexOf(k)],k))
  return `<div class="presets potential">${single.join('')}${button('auto','自动分配')}</div>
    <details class="potential-more"><summary>单项全投，自动按${buildNames[d.autoStyle]}分配。<span>更多方案</span></summary>
      <div class="presets">${Object.entries(buildNames).map(([k,v])=>btn('build:'+k,v)).join('')}</div>
    </details>`
}
function maxButton(c,kind,pos=0) {
  const targets=levelTargets(m,current(),c,kind,pos)
  if(!targets.length)return ''
  const ready=targets.some(([target,values])=>Object.entries(values).some(([key,v])=>(target[key]??0)!==v))
    || (contest&&kind==='gear'&&!pos&&stoneTargets(m,current(),c).length>0)
  const label=pos?'满级':{hero:'一键满级',gear:'全部满级',skills:'法术满级',essences:'精魄满级',slot:'卦位满级',spellSlot:'法术位满级',
    innate:'自带满级',passives:'被动满级',stars:'命星满级'}[kind]
  return btn('max:'+kind+(pos?':'+pos:''),ready?label:'已满级',ready?'spark':'check','mini level-up',!ready)
}
function growthFields(c) {
  const d=result.details[c.id],h=m.heroes[c.type],left=d.budget-d.spent
  const {maxLevel,maxEvolve,maxReborn}=growthLimits(m)
  const evolveLabel=contest&&!locked()?`飞升次数（最多 ${maxEvolve} 次）`:'飞升次数'
  return grid(number('神仙等级','c.level',c.level,1,maxLevel),number(evolveLabel,'c.evolve_level',c.evolve_level,0,maxEvolve),
     number(h.ascended?'转生层数':'不可转生','c.reborn_layer',c.reborn_layer,0,maxReborn,!h.ascended),
     select('转生方向','c.reborn_plus_type',options({1:'平衡型',2:'攻血型',3:'防血型'},c.reborn_plus_type||1),!h.ascended),
     number('下一转点脉 / 9','c.reborn_vein_level',c.reborn_vein_level,0,9,!h.ascended||c.reborn_layer===maxReborn),
     btn(c.cheer_order?'supportPage:2':'boost:soul','逆天改命 ›','','mini',!m.bonuses.rebuild.includes(c.type)))+
    heading('潜能分配',`<small>剩余 <em class="${left<0?'danger':''}">${fmt(left)}</em> / ${fmt(d.budget)}</small>`)+
    `<div class="meter">${stats.map((k,j)=>`<i class="s${j}" style="width:${100*c[k+'_plus']/Math.max(d.budget,d.spent,1)}%"></i>`).join('')}</div>`+
    grid(...stats.map((k,j)=>number('<i class="dot s'+j+'"></i>'+labels[j],'c.'+k+'_plus',c[k+'_plus'],0,10000000)))+
    potentialPresets(c,d)
}
function heroEditor() {
  const c=hero(),list=fates(current(),c,m.heroes[c.type])
  const power=`<small>战力 <em>${fmt(c.combat_power)}</em></small>`
  const tools=`<div class="actions">${power}${maxButton(c,'hero')}</div>`
  return summary(c)+heading('神仙养成',tools)+growthFields(c)+
    heading('仙缘',btn('fates','已激活 '+list.filter(f=>f.active).length+' / '+list.length+'  ›','','flat'))+
    '<div class="fate-list">'+list.map(x=>btn('fates',x.name,'',x.active?'lit':'')).join('')+'</div>'+
    `<div class="bottom">${btn('remove:'+selected,'移出阵容','','flat',!contest&&current().corteges.filter(x=>x.order).length<=1)}</div>`
}
const castLevels=['未封神','后天 · 1 级','先天 · 2 级','混沌 · 3 级','鸿蒙 · 4 级']
function stoneField(item,hole,used) {
  const pos=item.equip_pos, key=`i.${item.id}.stone${hole}`, level=item['stone'+hole+'_level']||0
  const label='灵石 '+hole, id='stones-'+hole
  const levels=Array.from({length:m.stoneMax[pos]+1},(_,n)=>n?n+' 级':'未镶嵌')
  const taken=n=>n!==level&&used?.has(n)
  if(!('showPopover' in HTMLElement.prototype)){
    const choices=levels.map((text,n)=>opt(n,taken(n)?text+'（'+used.get(n)+'已用）':text,level,taken(n))).join('')
    return `<div class="stone-field">${select(label,key,choices)}${stoneIcon(m,pos,level)}</div>`
  }
  const choice=n=>stoneIcon(m,pos,n)+levels[n]
  return `<div class="stone-field">
    <label for="${id}-button">${label}</label>
    <button id="${id}-button" popovertarget="${id}" data-key="${key}" value="${level}" aria-haspopup="listbox">
      ${choice(level)}${svg('down')}
    </button>
    <div id="${id}" class="stone-menu" popover role="listbox" aria-label="${label}">
      ${levels.map((_,n)=>`<button role="option" value="${n}" aria-selected="${n===level}" tabindex="${n===level?0:-1}"
        ${taken(n)?`disabled title="${used.get(n)}已用"`:''}>
        ${choice(n)}${taken(n)?'<small>已用</small>':n===level?svg('check'):''}</button>`).join('')}
    </div>
  </div>`
}
function effectLine(entry,level) {
  const text=entry?.effects?.[level-1]
  if(!text)return ''
  const scope=entry.battle===undefined?'':`<small>${entry.battle?'战斗':'面板'}</small>`
  return `<span class="item-effect">${scope}${esc(text).replace(/\d+(?:\.\d+)?%?/g,'<b>$&</b>')}</span>`
}
function itemsEditor() {
  const c=hero(), groups=tab===2?['gear','skills']:['essences','stars']
  const sets=tab===2?heading('装备套装',btn('sets','查看与套用 ›','','flat'))+setSummary(m,result.details[c.id]):''
  const notice=tab===3&&!m.starLinks?'<p class="hint">请重启 NPC 设计台服务并刷新页面，载入精魄和命星加成。</p>':''
  return summary(c)+sets+notice+itemGroups(c,groups)
}
function itemGroups(c,groups) {
  const r=current(),innate=findItem(r,c,'skills',1),support=!!c.cheer_order
  const title={gear:'装备',skills:support?'被动法术':'法术',essences:'精魄',stars:'命星'}
  return groups.map(kind=>{
    const extraSkills=kind==='skills'&&support&&supportPage===3
    const len={gear:3,skills:support?(extraSkills?2:1):3,essences:5,stars:6}[kind]
    const label=support&&kind==='skills'?'自带法术与觉醒':title[kind]
    const used=contest&&kind==='gear'?contest.usedStones(r,c.order):null
    let extra=extraSkills?'':maxButton(c,support&&kind==='skills'?'innate':kind)
    if(kind==='essences')extra=`<small>精魄评分 ${fmt(result.details[c.id].essencePower)}</small>`+extra
    if(used&&extra){
      const ready=stoneTargets(m,r,c).length>0
      const auto=btn('max:stones',ready?'自动镶嵌':'已镶满',ready?'spark':'check','mini level-up',!ready)
      extra=`<div class="actions">${auto}${extra}</div>`
    }
    const limit=used&&!locked()?`<p class="hint stone-limit">全部满级会将五星装备升至六星、铸造至 4 级，并自动填满空孔。保留已有灵石，三件装备共用<em>${m.contest.limitedStones.join('、')} 级灵石每级 1 颗</em>的限额。</p>`:''
    return (extraSkills?'':heading(label,extra))+limit+(kind==='stars'?starLinks(m,r,c):'')+Array.from({length:len},(_,j)=>{
      const pos=j+(extraSkills?2:1),id=kind+':'+pos,i=findItem(r,c,kind,pos),entry=i&&m[kind][i.type_id]
      const fixed=kind==='skills'&&pos===1, opened=focusItem===id
      const closed=extraSkills&&!skillOpen(r,c,pos)
      if(closed&&!i)return `<div class="spell-lock">法术槽 ${j+1} · 未开启${btn('unlock:'+pos,'开启','','mini')}</div>`
      const sub={gear:['武器','防具','法宝'][j],skills:fixed?'自带':extraSkills?'槽 '+(j+1):'自选 '+j,essences:'第 '+pos+' 槽',stars:'第 '+pos+' 槽'}[kind]
      const locked=kind==='essences'&&pos===5&&!result.details[c.id].slots.includes(5)?'逆天改命开启':
        kind==='stars'&&(!innate.awaken||c.reborn_layer<m.slots[pos])?'觉醒 · '+m.slots[pos]+' 转':''
      let tools=''
      if(extraSkills&&opened)tools+=`<div class="actions">${btn((closed?'unlock:':'lock:')+pos,closed?'开启槽位':'关闭槽位','','flat',!closed&&!!i)}</div>`
      if(opened && (!locked||i)){
        const max=i&&(kind==='gear'||contest&&!support)?maxButton(c,kind,pos):''
        if(fixed&&max)tools+=`<div class="actions">${max}</div>`
        if(!fixed) tools+=`<div class="actions">${btn('pick:'+id,i?'更换':'选择'+title[kind],'change','mini',!!locked)}${i?btn('clear:'+id,'卸下','','flat'):''}${max}</div>`
        if(i) {
          const key='i.'+i.id+'.'
          let fields=[number('等级',key+'level',i.level,1,entry.cap)]
          if(kind==='gear'){
            fields.push(number('进阶',key+'advance_level',i.advance_level,0,growthLimits(m).maxAdvance,entry.quality<4),
              select('铸造',key+'cast_level',options(castLevels,i.cast_level||0),entry.quality<5||i.advance_level!==10),
              select('品质',key+'star_level',opt(0,entry.quality+' 星',i.star_level||0)+(entry.quality===5?opt(1,'六星',i.star_level):'')))
            fields.push(...Array.from({length:Math.max(i.drill_count||0,holeLimit(m,i))},(_,s)=>stoneField(i,s+1,used)))
          }
          if(fixed&&i.level>=10&&c.reborn_layer) fields.push(select('觉醒',key+'awaken',options(['未觉醒','攻击','防御','法力'],i.awaken||0)))
          if(entry.insight&&i.level===10)fields.push(select('参悟',key+'upgrade_level',options(['未参悟','已参悟'],i.upgrade_level||0)))
          tools+=grid(...fields)
          if(kind==='skills'&&(support||entry.supportStat)){
            const precise=entry.rates?.[i.level-1]??i.effect_value
            const rate=result.npc.settlement.attribute_revision==='personal-base.3'?Math.floor(precise):precise
            const desc=entry.supportStat?entry.supportStat+' +'+rate+'%'+(rate%1?' · 游戏显示 '+Math.floor(rate)+'%':''):'该法术的战斗效果不传递'
            const note=fixed?' · 转生后自带法术达到 10 级可觉醒':''
            tools+=`<p class="spell-note">${desc}${i.upgrade_level?' · 已参悟，额外增加生命':''}${note}</p>`
          }
        }
      }
      const effect=effectLine(entry,i?.level)
      return `<div class="equip ${opened?'open':''}"><button data-act="show:${id}" class="${effect?'with-effect':''}">${iconFor(kind,entry)}<small>${sub}</small>
      ${entry?.name||locked||'空槽'}<em>${i?'Lv. '+i.level:''}</em>${svg('down')}${effect}</button>${tools}</div>`
    }).join('')
  }).join('')
}
function targetField(r,c,key) {
  if(!locked()&&!canTarget(m,c))return select('助阵对象','target.'+key,opt(0,'仅限五星',0),true)
  const units=r.corteges.filter(c=>c.order).sort((a,b)=>a.order-b.order)
  const target=r.cheer_targets[key]
  return select('助阵对象','target.'+key,opt(0,'无',target)+units.map(x=>opt(x.id,x.order+' · '+name(x),target)).join(''))
}
function slotLevel(r,key) {
  const field='cheer_'+key+'_level'
  return number('卦位等级','r.'+field,r[field],1,10)
}
function supportEditor() {
  const r=current()
  if(supportSlot)return supportDetail(r,slot(r,supportSlot))
  return '<div class="presets">'+['正八卦','逆八卦'].map((t,j)=>btn('reverse:'+j,t,'',+reverse===j?'active':'')).join('')+'</div>'+
    '<p class="hint">只有五星助阵神仙才能选择助阵对象。每位出战神仙可接受一正一逆两份助阵。'+(contest?
      (locked()?'':`助阵神仙固定为 ${m.contest.supportLevel} 级。`):'点击「养成」配置个人属性和卦位法术。')+'</p>'+
    Array.from({length:8},(_,j)=>{
      const index=j+(reverse?8:0),n=index+9,c=slot(r,n),key=m.supports[index]
      const lock=r.level<m.supportLevels[index]
      const growth=c&&!contest?'<small>'+c.evolve_level+' 飞 · '+c.reborn_layer+' 转</small>':''
      return `<div class="support" data-bagua="${index}"><div class="row"><b>${bagua[j]}</b>${c?face(c)+'<span>'+name(c)+growth+'</span>':'空位'}
      ${c&&!contest?btn('support:'+n,'养成 ›','','mini grow'):''}
      ${btn('change:'+n,lock?m.supportLevels[index]+' 级开放':c?'更换':'添加','','mini',lock)}${c&&!contest?tool('remove:'+n,'close','移除助阵'):''}</div>${c?grid(
        number('神仙等级','u.'+n,c.level,1,600,!!contest),slotLevel(r,key),targetField(r,c,key)):''}</div>`
    }).join('')
}
function transferTable(r,c,key,info){
  const target=info.active&&slot(r,r['cheer_'+key+'_effect'])
  const amount=value=>{
    const [whole,fraction]=fmt(value).split('.')
    return fraction?`${whole}<span class="fraction">.${fraction}</span>`:whole
  }
  const rows=stats.map((stat,i)=>{
    const rate=r[key+'_'+stat+'_plus']
    const value=info.transfer[stat]
    const spell=info.skill[stat]
    return `<tr><th><i class="dot s${i}"></i>${labels[i]}</th><td>${fmt(c[stat])}</td><td>${rate/10}%</td>
      <td>${value?amount(value):'—'}</td><td>${spell?amount(spell):'—'}</td><td><em>${amount(value+spell)}</em></td></tr>`
  }).join('')
  return `<div class="support-gain"><div class="row"><b>${info.active?'传给 '+name(target):'本卦未生效'}</b>
    ${target?btn('recipient:'+target.order,'查看受益面板 ›','','flat'):canTarget(m,c)?'<small>请在卦位中选择助阵对象</small>':'<small>仅五星助阵神仙可选择对象</small>'}</div>
    <div><table><thead><tr><th>属性</th><th>个人</th><th>比例</th><th>传递</th><th>法术</th><th>合计</th></tr></thead><tbody>${rows}</tbody></table></div>
    <small>本卦取整前的加成，正逆两卦相加后结算。</small></div>`
}
function slotEditor(r,c,key,info){
  const full=r['cheer_'+key+'_level']===10
  const choices=Object.fromEntries(stats.map((k,i)=>[k,labels[i]+' '+r[key+'_'+k+'_plus']/10+'%']))
  const washed=Object.values(r.cheer_wash?.[key]||{}).some(Boolean)
  const skill=key+'_skill_level'
  return heading('卦位与洗炼',`<div class="actions">${btn('washReset','重置洗炼','','flat',!washed)}${maxButton(c,'slot')}</div>`)+
    grid(slotLevel(r,key),targetField(r,c,key))+
    (full?`<div class="wash">${select('转出','wash.from',options(choices,washFrom))}${select('转入','wash.to',options(choices,washTo))}
      ${btn('wash','转移 '+m.supportWash/10+'%','','mini',washFrom===washTo||!r[key+'_'+washFrom+'_plus'])}</div>`:
      '<p class="hint">卦位 10 级可洗炼。选择转出和转入属性，四项比例总和保持不变。</p>')+
    heading('助阵被动法术',maxButton(c,'passives'))+
    `<div class="grid spell-level">${number('法术位等级（含洗炼）','r.'+skill,r[skill],0,500,![2,3].some(p=>skillOpen(r,c,p)))}${maxButton(c,'spellSlot')}</div>`+
    `<p class="hint">法术系数 <em>${fmt(info.skillRate*100)}%</em>。两个槽共用法术位等级，按受益神仙的基础属性计算。游戏内三重境界开槽，四重境界可洗炼法术位。</p>`+
    itemGroups(c,['skills'])
}
function supportFates(r,c){
  const links=r.corteges.filter(x=>x.order).flatMap(x=>fates(r,x,m.heroes[x.type])
    .filter(f=>f.kind===4&&f.targets.includes(c.type))
    .map(f=>`<div class="bond"><b>${name(x)} · ${f.name}</b><em>${f.active?'已激活':'未激活'}</em><small>${esc(f.desc)}</small></div>`))
  return heading('关联仙缘')+(links.join('')||'<small>当前出战阵容没有需要该神仙的仙缘。</small>')
}
function supportDetail(r,c){
  const key=m.supports[c.cheer_order-1],d=result.details[c.id]
  const choices=m.supports.map((_,i)=>{
    const x=slot(r,i+9)
    return x?opt(i+9,(i<8?'正':'逆')+' · '+bagua[i%8]+'　'+name(x),supportSlot):''
  }).join('')
  const head=`<div class="support-head">${btn('support:0','‹ 八卦','','flat')}${face(c)}
    <select data-key="support.slot" aria-label="切换助阵神仙">${choices}</select></div>`
  if(!d.support?.transfer)return head+'<p class="hint">请重启 NPC 设计台服务并刷新页面，载入助阵养成数据。</p>'
  const pages=['基础培养','法术命星','逆天改命','卦位强化']
  const content=[
    ()=>heading('神仙养成',maxButton(c,'hero'))+growthFields(c)+supportFates(r,c),
    ()=>itemGroups(c,['skills'])+'<p class="hint">命星的四维和五行连线可以传递，战斗特效不传递。</p>'+itemGroups(c,['stars']),
    ()=>soulPage(m.bonuses,c,d),
    ()=>slotEditor(r,c,key,d.support)
  ]
  return head+transferTable(r,c,key,d.support)+
    '<div class="bonus-tabs support-tabs">'+pages.map((t,j)=>btn('supportPage:'+j,t,'',supportPage===j?'active':'')).join('')+'</div>'+content[supportPage]()
}
function openSupport(n,page) {
  const lastSupport=supportSlot
  if(!supportSlot)listScroll=editor.scrollTop
  else if(n&&reverse!==(n>16))listScroll=0
  supportSlot=n
  if(n)reverse=n>16
  supportPage=page
  focusItem=page===1?'skills:1':''
  render()
  editor.scrollTop=n?0:listScroll
  if(innerWidth<950){
    if(n)$('aside').scrollIntoView()
    else editor.querySelector('[data-act="support:'+lastSupport+'"]')?.scrollIntoView({block:'center'})
  }
}
function dialog(title,body,wide=false) {
  document.body.append($('#toast'))
  modal.className=wide?'wide':''
  modal.innerHTML=`<div class="row"><h2>${title}</h2>${tool('close','close','关闭')}</div>${body}`
  if(locked())contest.readOnly(modal)
  if(!modal.open)modal.showModal()
}
function picker(kind,n,inline=null) {
  const r=current(),c=slot(r,editingSlot()), unit=kind==='heroes'
  const entries=Object.values(m[kind]).filter(x=>{
    if(kind==='gear')return x.pos===n
    if(c?.cheer_order&&kind==='skills')return x.supportStat
    return true
  }).sort((a,b)=>b.quality-a.quality||a.id-b.id)
  const taken=new Map(r.corteges.filter(x=>x.order||x.cheer_order).map(x=>[x.type,x.order?'出战':'助阵']))
  const target=unit?slot(r,n):findItem(r,c,kind,n)
  const effects=kind==='essences'||kind==='stars'
  const level=target?.level||1
  const names={heroes:'神仙',skills:'法术',gear:'装备',essences:'精魄',stars:'命星'}
  const form=`<div class="filters"><input ${inline?'':'id="query" autofocus'} placeholder="${effects?'搜索名称、编号或加成':'搜索名称或编号'}">
    <select ${inline?'':'id="quality"'} aria-label="筛选品质">${opt('','全部品质')}${[5,4,3,2,1].map(q=>opt(q,q+' 星')).join('')}</select></div>
    <div ${inline?'':'id="results"'} class="choices ${effects?'effect-choices':''}"></div>`
  if(inline)inline.innerHTML=form
  else dialog('选择'+names[kind],form,true)
  const root=inline||modal, query=root.querySelector('.filters input'),filter=root.querySelector('.filters select')
  const results=root.querySelector('.choices')
  // Each portrait background can pull in a sheet of 50 faces over the contest tunnel.
  const sheets=contest&&'IntersectionObserver' in window?new IntersectionObserver((entries,observer)=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      target.style.backgroundImage=target.dataset.sheet
      observer.unobserve(target)
    }
  },{rootMargin:'120px 0px'}):null
  const show=()=>{
    sheets?.disconnect()
    const q=query.value.trim(), quality=+filter.value
    results.innerHTML=entries.filter(x=>(!quality||x.quality===quality)&&[x.name,x.title,x.id,x.effects?.[level-1]].join(' ').includes(q)).map(x=>{
      const chosen=unit?target?.type===x.id:target?.type_id===x.id
      let status=unit?taken.get(x.id):''
      if(kind==='skills'&&r.attachments.some(i=>i.attach_type===6&&i.equip_order===equipOrder(c)&&i.type_id===x.id))status='已装备'
      if(kind==='essences'&&r.attachments.some(i=>i.owner_id===c.id&&i.ext_skill_pos&&i.ext_skill_pos!==n&&i.type_id%100===x.id%100))status='同族'
      if(kind==='stars'&&r.attachments.some(i=>i.owner_id===c.id&&i.ext_awaken_pos&&i.ext_awaken_pos!==n&&i.type_id%1000===x.id%1000))status='同类'
      const state=chosen?'当前':status
      const detail=effects?[x.quality+' 星',level+' 级',state||x.id].join(' · '):state||[x.quality+' 星',x.title||x.supportStat||x.mode||x.id].join(' · ')
      const action='choose:'+kind+':'+n+':'+x.id
      if(inline)return btn('first:'+x.id,portrait(x)+'<span>'+esc(x.name)+'</span>'+(state?'<small>'+state+'</small>':''),'','',!!state)
      return btn(action,(unit?portrait(x):iconFor(kind,x))+`<span>${x.name}<small>${detail}</small>${effectLine(x,level)}</span>`,'',chosen?'active':'',!!(chosen||status))
    }).join('')||'<p>没有匹配项</p>'
    if(sheets)for(const sprite of results.querySelectorAll('.sprite')){
      sprite.dataset.sheet=sprite.style.backgroundImage
      sprite.style.backgroundImage='none'
      sheets.observe(sprite)
    }
  }
  query.oninput=show;filter.onchange=show;show()
}
function showTab(i) {
  tab=i;supportSlot=0;editor.scrollTop=0
  if(expanded) toggleExpand()
  render()
  if(innerWidth<950)$('aside').scrollIntoView({behavior:'smooth'})
}
function toggleExpand(){
  if(stage.hidden){stage.hidden=false;renderHead();return}
  expanded=!expanded
  stage.classList.toggle('large',expanded)
  document.body.style.overflow=expanded?'hidden':''
  render()
}
function switchUnit(n) {
  if(locked()&&!slot(current(),n))return
  if(swapFrom) {
    const from=swapFrom;swapFrom=0
    if(n!==from) edit(r=>exchange(r,from,n),n)
    render()
  } else if(!slot(current(),n)) picker('heroes',n)
  else {selected=n;render()}
}
function act(action) {
  const [op,x,y,z]=action.split(':'), n=+x
  if(contest){
    if(op==='saveRules'&&result?.entry.adjustments){edit(()=>{});return}
    if(op==='contest'){enqueue(()=>contest.action(x));return}
    if(['new','custom','copy','store','library','gameplay','template','import','export','support','supportPage','unlock','lock','wash','washReset'].includes(op))return
    if(!result&&op!=='close')return
  }
  switch(op){
    case 'close':modal.close();break
    case 'undo':case 'redo':historyMove(op==='undo');break
    case 'expand':toggleExpand();break
    case 'hide':stage.hidden=true;renderHead();break
    case 'lineup':if(expanded)toggleExpand();$('#roster').scrollIntoView({block:'nearest'});break
    case 'tab':showTab(n);break
    case 'boost':if(contest&&x==='soul')showTab(6);else{bonusPage=x;showTab(5)}break
    case 'breakdown':dialog(name(hero())+' · 属性明细',breakdown(m,result,hero()),true);break
    case 'sets':dialog(name(hero())+' · 装备套装',setCatalog(m,current(),hero(),result.details[hero().id]),true);break
    case 'max':
      edit((r,c)=>applyMax(m,r,c,x,Number(y||0)))
      break
    case 'apply':
      if(x==='set'){modal.close();showTab(2)}
      edit((r,c)=>applyBonus(m,r,c,x,y))
      break
    case 'locked':message('提升主角等级可解锁更多阵位');break
    case 'swap':swapFrom=swapFrom?0:selected;render();break
    case 'select':switchUnit(n);break
    case 'bagua':
      reverse=n>=8
      showTab(4)
      editor.querySelector('[data-bagua="'+n+'"]')?.scrollIntoView({block:'center'})
      break
    case 'reverse':reverse=!!n;render();break
    case 'support':openSupport(n,0);break
    case 'supportPage':openSupport(supportSlot,n);break
    case 'recipient':{
      const target=slot(current(),n)
      dialog(name(target)+' · 属性明细',breakdown(m,result,target),true)
      break
    }
    case 'unlock':case 'lock':
      focusItem=op==='unlock'?'skills:'+n:''
      edit((r,c)=>setSkillOpen(r,c,n,op==='unlock'))
      break
    case 'wash':case 'washReset':{
      const from=op==='wash'?washFrom:null,to=washTo
      edit((r,c)=>washSupport(m,r,c,from,to))
      break
    }
    case 'head':edit((r,c,npc)=>npc.player_profile.head_type=n);break
    case 'change':picker('heroes',n);break
    case 'first':
      if(contest&&!hero())edit(r=>replaceHero(m,r,1,n),1)
      break
    case 'pick':picker(x,+y);break
    case 'choose':
      modal.close()
      if(x==='heroes'){
        edit(r=>replaceHero(m,r,+y,+z),+y<=8?+y:undefined)
      } else edit((r,c)=>updateItem(m,r,c,x,+y,+z))
      break
    case 'clear':edit((r,c)=>updateItem(m,r,c,x,+y,0));break
    case 'remove':
      dialog('移出'+name(slot(current(),n))+'？',`<p>该位置的神仙及随身配置将一起移出，可通过撤销恢复。</p>${btn('confirm:'+n,'确认移出','','primary')}`)
      break
    case 'confirm':
      modal.close()
      edit(r=>{
        if(n>8)r.cheer_targets[m.supports[n-9]]=0
        removeUnit(r,n)
      })
      break
    case 'build':{
      edit((r,c)=>{
        const points=potentialPoints(result.details[c.id],x,y)
        stats.forEach((k,i)=>c[k+'_plus']=points[i])
      });break
    }
    case 'edit':case 'show':{
      const id=x+':'+y
      focusItem=op==='show'&&focusItem===id?'':id
      if(op==='show'&&tab===4)render()
      else showTab(x==='gear'||x==='skills'?2:3)
      const row=$('.equip.open')
      if(row && row.offsetTop+row.offsetHeight>editor.clientHeight) editor.scrollTop=Math.max(0,row.offsetTop-48)
      if(row && innerWidth<950)row.scrollIntoView({block:'center'})
      break
    }
    case 'fates':
      dialog(name(hero())+' · 仙缘',fates(current(),hero(),m.heroes[hero().type]).map(f=>
        `<div class="bond"><b>${f.name}</b><em>${f.active?'已激活':'未激活'}</em><small>${esc(f.desc)}</small></div>`).join('')||'<p>暂无仙缘</p>');break
    case 'warnings':dialog('设计提醒',result.warnings.map(w=>'<p>'+esc(w)+'</p>').join('')+(contest?'':'<small>设计台允许保存超出常规养成范围的方案。</small>'));break
  }
}
function change(e) {
  if(rendering)return
  const input=e.target
  if(!input.dataset.key)return
  if(input.required&&input.type==='text'&&!input.value.trim()){
    input.value=input.defaultValue
    message(input.dataset.key==='p.role_name'?'请填写玩家昵称':'请填写阵容流派',true)
    input.focus()
    return
  }
  if(!input.checkValidity()||input.type==='number'&&!input.value){
    const range=input.type==='number'?`（${input.min}～${input.max}）`:''
    render();message('请输入范围内的整数'+range,true);return
  }
  const [scope,key,prop,pos]=input.dataset.key.split('.')
  if(scope==='support'){openSupport(+input.value,supportPage);return}
  if(scope==='wash'){
    if(key==='from')washFrom=input.value
    else washTo=input.value
    render();return
  }
  const v=input.type==='text'||scope==='n'?input.value.trim():+input.value
  edit((r,c,npc)=>{
    if(scope==='b')changeBonus(m.bonuses,r,c,[key,prop,pos],v)
    else if(scope==='target')setTarget(m,r,key,v)
    else if(scope==='u')slot(r,+key).level=v
    else if(scope==='i'){
      const i=r.attachments.find(x=>x.id===+key)
      if(prop.startsWith('stone')){
        if(contest&&v!==i[prop+'_level']&&contest.usedStones(r,i.equip_order).has(v))
          throw Error(`这位神仙已使用 ${v} 级灵石，请先卸下原有灵石`)
        stone(r,i,+prop.slice(-1),v);return
      }
      i[prop]=v
      if(prop==='level'&&i.attach_type===6&&v<10)i.upgrade_level=0
      if(i.innate_owner_id) trimAwakening(m,r,c)
      if(prop==='advance_level'){
        i.star_count=0;i.cur_spirit_count=0
        if(v<10)i.cast_level=i.reborn_bit=0
      }
      if(prop==='cast_level')i.reborn_bit=v?1:0
      if(prop==='star_level'&&!v && i.drill_count>holeLimit(m,i)){
        stone(r,i,4,0);i.drill_count=holeLimit(m,i)
      }
    } else {
      const obj={c,r,n:npc,p:npc.player_profile}[scope]
      obj[key]=v
      if(scope==='c'&&key==='reborn_layer'){c.reborn_vein_level=0;trimAwakening(m,r,c)}
    }
  })
}
editor.addEventListener('change',change)
// Popovers escape the scrolling editor. Keep the list beside its socket.
function placeStones(menu) {
  const rect=menu.previousElementSibling.getBoundingClientRect()
  const below=innerHeight-rect.bottom, above=rect.top>below && below<302
  Object.assign(menu.style,{left:rect.left+'px',width:rect.width+'px',
    top:above?'auto':rect.bottom+4+'px',bottom:above?innerHeight-rect.top+4+'px':'auto',
    maxHeight:Math.min(290,(above?rect.top:below)-12)+'px'})
}
editor.addEventListener('toggle',e=>{
  const menu=e.target
  if(!menu.matches('.stone-menu')||e.newState!=='open')return
  placeStones(menu)
  const selected=menu.querySelector('[aria-selected=true]')
  selected.focus({preventScroll:true})
  menu.scrollTop=selected.offsetTop-(menu.clientHeight-selected.offsetHeight)/2
},true)
function closeStones() {
  if('showPopover' in HTMLElement.prototype)$('.stone-menu:popover-open')?.hidePopover()
}
editor.addEventListener('scroll',closeStones)
window.addEventListener('scroll',closeStones)
window.addEventListener('resize',closeStones)
editor.addEventListener('click',e=>{
  const option=e.target.closest('.stone-menu button')
  if(!option||option.disabled)return
  const menu=option.parentElement, trigger=menu.previousElementSibling
  menu.hidePopover()
  trigger.focus({preventScroll:true})
  if(trigger.value!==option.value){
    trigger.value=option.value
    trigger.dispatchEvent(new Event('change',{bubbles:true}))
  }
})
editor.addEventListener('keydown',e=>{
  const menu=e.target.closest('.stone-menu')
  if(!menu)return
  if(e.key==='Escape'){e.stopPropagation();return}
  if(e.key==='Tab'){menu.hidePopover();return}
  const enabled=[...menu.querySelectorAll('button:enabled')],index=enabled.indexOf(e.target)
  const target={ArrowDown:enabled[index+1],ArrowUp:enabled[index-1],
    Home:enabled[0],End:enabled[enabled.length-1]}
  if(e.key in target){e.preventDefault();target[e.key]?.focus()}
})
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-act]')?.dataset.act
  if(action)act(action)
  if(e.target===modal && !modal.matches(':hover'))modal.close()
})
document.addEventListener('keydown',e=>{
  if(modal.open)return
  if(e.key==='Escape'){if(expanded)toggleExpand();swapFrom=0;render()}
  if(e.target.matches('input,select'))return
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();historyMove(!e.shiftKey)}
})
const roster=$('#roster')
roster.ondragstart=e=>{
  if(locked()){e.preventDefault();return}
  const el=e.target.closest('[data-unit]')
  if(!el)return
  e.dataTransfer.setData('application/x-npc-position',el.dataset.unit)
}
roster.ondragover=e=>{
  const target=e.target.closest('[data-unit]:not(:disabled)')
  if(target){e.preventDefault();target.classList.add('over')}
}
roster.ondragleave=e=>e.target.closest('[data-unit]')?.classList.remove('over')
roster.ondrop=e=>{
  e.preventDefault()
  if(locked())return
  const from=+e.dataTransfer.getData('application/x-npc-position'),to=+e.target.closest('[data-unit]:not(:disabled)')?.dataset.unit
  if(from&&to&&slot(current(),from)){swapFrom=from;switchUnit(to)}
}
new ResizeObserver(()=>$('#game').style.transform='scale('+stage.clientWidth/1280+')').observe(stage)
async function start() {
  m=await api('meta')
  Object.assign(styles,m.styles)
  if(m.contest){
    tabs[0]='玩家资料'
    tabs.push('逆天改命')
    const {competition}=await import('./contest.js')
    contest=competition({m,api,btn,dialog,grid,enqueue,message,render,
      current:()=>result?.entry,
      open(next,incomplete){
        past=[];future=[];swapFrom=0;tab=incomplete?0:1;supportSlot=0;reverse=false;focusItem='gear:1';bonusPage='practice'
        stage.hidden=false
        $('main').hidden=false
        commit(next,false,1)
      }
    })
    return contest.start()
  }
  throw Error('赛事配表版本错误')
}
start().catch(showFailure)
