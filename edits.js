import {slot, findItem, equipOrder} from './panel.js'

export const growthLimits = m => m.contest || {maxLevel:600,maxEvolve:499,maxReborn:9,maxAdvance:10}

// Keep button availability and the actual edits based on the same targets.
export function levelTargets(m,r,c,kind,pos=0) {
  const {maxLevel,maxEvolve,maxReborn,maxAdvance}=growthLimits(m)
  if(kind==='hero'){
    const layer=m.heroes[c.type].ascended?maxReborn:0
    return [[c,{level:maxLevel,evolve_level:maxEvolve,reborn_layer:layer,reborn_vein_level:0}]]
  }
  if(kind==='gear'){
    const items=(pos?[pos]:[1,2,3]).map(n=>findItem(r,c,'gear',n)).filter(Boolean)
    return items.map(item=>{
      const gear=m.gear[item.type_id]
      const values={level:gear.cap,advance_level:gear.quality>=4?maxAdvance:0}
      if(!m.contest)values.level=Math.min(198,gear.cap)
      if(!m.contest&&gear.quality>=4)Object.assign(values,{star_count:0,cur_spirit_count:0})
      if(gear.quality===5)Object.assign(values,{reborn_bit:1,cast_level:4,star_level:1})
      return [item,values]
    })
  }
  if(m.contest&&!c.cheer_order){
    const count={skills:3,essences:5,stars:6}[kind]
    if(!count)return []
    const positions=pos?[pos]:Array.from({length:count},(_,i)=>i+1)
    return positions.map(n=>findItem(r,c,kind,n)).filter(Boolean)
      .map(item=>[item,{level:m[kind][item.type_id].cap}])
  }
  if(!c.cheer_order||m.contest)return []
  const key=m.supports[c.cheer_order-1]
  if(kind==='slot')return [[r,{['cheer_'+key+'_level']:10}]]
  if(kind==='spellSlot')return [2,3].some(n=>skillOpen(r,c,n))?[[r,{[key+'_skill_level']:500}]]:[]
  const positions={innate:[1],passives:[2,3],stars:[1,2,3,4,5,6]}[kind]
  const group=kind==='stars'?'stars':'skills'
  return positions.map(n=>findItem(r,c,group,n)).filter(Boolean)
    .map(item=>[item,{level:m[group][item.type_id].cap}])
}

// Bit zero is reserved. Each half of the diagram has its own 16-bit payload.
function skillMask(c,pos) {
  return [c.cheer_order>8?'cheer_skill_ni_open':'cheer_skill_open',1<<((c.cheer_order-1)%8*2+pos-1)]
}
export function skillOpen(r,c,pos) {
  const [key,bit]=skillMask(c,pos)
  return !!(r[key]&bit)
}
export function setSkillOpen(r,c,pos,open) {
  const [key,bit]=skillMask(c,pos)
  if(!open && findItem(r,c,'skills',pos))throw Error('请先卸下该槽法术')
  r[key]=open?r[key]|bit:r[key]&~bit
}
export function washSupport(m,r,c,from,to) {
  const name=m.supports[c.cheer_order-1]
  if(!from){if(r.cheer_wash)delete r.cheer_wash[name];return}
  if(from===to)throw Error('请选择不同的转入和转出属性')
  const step=Math.min(m.supportWash,r[name+'_'+from+'_plus'])
  if(!step)throw Error('该属性没有可转出的比例')
  r.cheer_wash??={}
  const wash=r.cheer_wash[name]??={}
  wash[from]=(wash[from]||0)-step
  wash[to]=(wash[to]||0)+step
}

function allocate(r) {
  r.summon ??= {}
  const id = Math.max(r.summon.next_id || 1, ...r.corteges.map(c=>c.id+1), ...r.attachments.map(i=>i.id+1))
  r.summon.next_id=id+1
  return id
}
function discard(r, i) {
  r.attachments=r.attachments.filter(x=>x!==i && x.owner_id!==i.id)
}
export function exchange(r, from, to) {
  const swap = n => n===from?to:n===to?from:n
  for(const c of r.corteges) c.order=swap(c.order)
  for(const i of r.attachments) if(i.equip_order) i.equip_order=swap(i.equip_order)
}
export const canTarget = (m,c) => !!c?.cheer_order && m.heroes[c.type].quality===5
export function setTarget(m,r,key,id) {
  const index=m.supports.indexOf(key)
  if(index<0 || !canTarget(m,slot(r,index+9)))throw Error('只有五星助阵神仙才能选择助阵对象')
  const start=index<8?0:8
  if(id)for(const other of m.supports.slice(start,start+8)){
    if(r.cheer_targets[other]===id)r.cheer_targets[other]=r.cheer_targets[key]
  }
  r.cheer_targets[key]=id
}
export function removeUnit(r,n) {
  const c=slot(r,n)
  if (!c) return
  const gear=new Set(r.attachments.filter(i=>i.equip_order===n).map(i=>i.id))
  r.attachments=r.attachments.filter(i=>i.equip_order!==n && i.owner_id!==c.id && !gear.has(i.owner_id))
  r.corteges=r.corteges.filter(x=>x!==c)
  for(const key in r.cheer_targets) if(r.cheer_targets[key]===c.id) r.cheer_targets[key]=0
}
export function replaceHero(m,r,n,tid) {
  const h=m.heroes[tid]
  let c=slot(r,n)
  if(!c) {
    c={id:allocate(r),order:n<=8?n:0,cheer_order:n>8?n-8:0,level:1,level_culture_version:3,
      cur_exp:0,reborn_plus_type:1,equiped_ext_skill_limit:1,culture_point:0}
    r.corteges.push(c)
  }
  if(n>8) {
    // Opening a later support position also opens its prerequisite positions.
    for (const name of m.supports.slice(0,n-8)) {
      const key='cheer_'+name+'_level'
      r[key]=r[key]||1
    }
  }
  c.type=tid
  if(n>8&&!canTarget(m,c))r.cheer_targets[m.supports[n-9]]=0
  if(!h.ascended) c.reborn_layer=c.reborn_vein_level=0
  // Rebuilt attributes and special slots belong to the old hero.
  for(const key of Object.keys(c)) if(/^(fate_|physic_|spirit_|fight_common_)/.test(key)) delete c[key]
  let innate=r.attachments.find(i=>i.innate_owner_id===c.id)
  if(!innate) {
    innate={id:allocate(r),attach_type:6,owner_id:c.id,innate_owner_id:c.id,
      equip_order:n,equip_pos:1,level:1,count:0,protogenic:1}
    r.attachments.push(innate)
  }
  innate.type_id=h.innate
  innate.level=Math.min(innate.level,m.skills[h.innate].cap)
  delete innate.upgrade_level
  r.attachments=r.attachments.filter(i=>!(i.equip_order===n && i.attach_type===6 && i.equip_pos!==1 && i.type_id===h.innate)
    && !(i.owner_id===c.id && i.ext_skill_pos===5))
  trimAwakening(m,r,c)
}
export function trimAwakening(m,r,c) {
  const innate=r.attachments.find(i=>i.innate_owner_id===c.id)
  if(!c.reborn_layer || innate.level<10) innate.awaken=0
  r.attachments=r.attachments.filter(i=>i.owner_id!==c.id || !i.ext_awaken_pos ||
    (innate.awaken && c.reborn_layer>=m.slots[i.ext_awaken_pos]))
}
export function updateItem(m,r,c,kind,pos,tid) {
  const old=findItem(r,c,kind,pos)
  if(!tid) { if(old) discard(r,old); return }
  const entry=m[kind][tid]
  if(old) discard(r,old)
  const i={id:allocate(r),type_id:tid,attach_type:kind==='skills'?6:5,count:kind==='skills'?0:1,
           level:Math.min(old?.level||1,entry.cap)}
  if(kind==='gear'||kind==='skills') {
    Object.assign(i,{equip_order:equipOrder(c),equip_pos:pos})
    if(kind==='gear') Object.assign(i,{advance_level:0,star_count:0,star_level:0,cur_spirit_count:0,
      reborn_bit:0,cast_level:0,drill_count:0})
    else i.protogenic=0
  } else {
    i.owner_id=c.id
    if(kind==='essences') {
      i.ext_skill_pos=pos
      c.equiped_ext_skill_limit=Math.max(c.equiped_ext_skill_limit||0,Math.min(pos,4))
    } else i.ext_awaken_pos=pos
  }
  r.attachments.push(i)
}
export const holeLimit = (m,i) => Math.max(1,m.gear[i.type_id].quality-2)+(i.star_level||0)
export function stoneTargets(m,r,c) {
  const gear=[1,2,3].map(pos=>findItem(r,c,'gear',pos)).filter(Boolean)
  const used=new Set(),targets=[]
  for(const item of gear){
    for(let hole=1;hole<=4;hole++)used.add(item['stone'+hole+'_level'])
  }
  // Fill one hole per piece per round, keeping all manually placed stones.
  for(let hole=1;hole<=4;hole++){
    for(const item of gear){
      if(hole>holeLimit(m,item)||item['stone'+hole+'_level'])continue
      let level=m.stoneMax[item.equip_pos]
      while(level&&m.contest.limitedStones.includes(level)&&used.has(level))level--
      if(level){
        targets.push([item,hole,level])
        used.add(level)
      }
    }
  }
  return targets
}
export function applyMax(m,r,c,kind,pos=0) {
  for(const [target,values] of levelTargets(m,r,c,kind,pos))Object.assign(target,values)
  // Upgrading to six stars opens a fourth socket before the same save.
  if(m.contest&&!c.cheer_order&&!pos&&(kind==='gear'||kind==='stones')){
    for(const [item,hole,level] of stoneTargets(m,r,c))stone(r,item,hole,level)
  }
}
export function stone(r,gear,pos,level) {
  const old=r.attachments.find(i=>i.owner_id===gear.id && i.equip_pos===pos)
  if(old) discard(r,old)
  gear['stone'+pos+'_level']=level
  if(level) {
    gear.drill_count=Math.max(gear.drill_count||0,pos)
    r.attachments.push({id:allocate(r),type_id:1089+gear.equip_pos,attach_type:5,count:1,level,
      owner_id:gear.id,equip_order:0,equip_pos:pos})
  }
}
