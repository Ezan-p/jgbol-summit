// Native replay slots are 1-based. Keep the original indices, including
// upkeep actions, so events, criticals and reserve arrivals stay in sync.
const unitId = (side,order) => (side === 1 ? 'o' : 'e') + order
const labelLife = .9

function lastAt(rows,t) {
  let lo=0, hi=rows.length
  while(lo<hi) {
    const mid=(lo+hi)>>>1
    if(rows[mid].start<=t) lo=mid+1
    else hi=mid
  }
  return lo-1
}

// All times are seconds. timing(action, actor, target) supplies the native
// clip duration and the hit offset within that clip. Seeking never re-rolls
// or re-applies damage. Frames share units that haven't changed.
export function buildTimeline(record,timing) {
  const {line_up_msg:lineup,fight_result_msg:result,fight_events:events={}}=record.replay
  const actions=result.fight_result
  const state=new Map(), frames=[], steps=[], labels=[]
  const invalid=()=>{throw Error('战报数据不完整，无法播放该局')}
  if(!actions?.length || !lineup.lineup?.length || lineup.lineup.length>8) invalid()
  for(const [i,prefix] of ['src','des'].entries()) {
    lineup.lineup.forEach((row,n)=>{
      const side=i+1, order=n+1, id=unitId(side,order), type=row[prefix+'_type']
      if(!type) return
      const hp=row[prefix+'_hp'], maxHp=row[prefix+'_max_hp']
      if(!Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp<=0 || hp<0 || hp>maxHp) invalid()
      state.set(id,{id,side,order,lane:n%4+1,type,hp,maxHp,
        reborn:row[prefix+'_reborn'],evolve:row[prefix+'_evolve'],
        entered:null,died:null,active:false})
    })
  }

  function capture(start) {
    const units=[...state.values()]
    const totals=Array.from({length:2},()=>({hp:0,maxHp:0,alive:0}))
    for(const u of units) {
      const side=totals[u.side-1]
      side.hp+=u.hp
      side.maxHp+=u.maxHp
      if(u.hp>0) side.alive++
    }
    // Several effects can resolve at the very same instant.
    if(frames.at(-1)?.start===start) frames.pop()
    frames.push({start,units,totals})
  }

  function deploy(start) {
    let changed=false
    for(const u of state.values()) {
      if(u.hp<=0 || u.entered!==null) continue
      if(u.order>4 && state.get(unitId(u.side,u.lane))?.hp>0) continue
      state.set(u.id,{...u,active:true,entered:start})
      changed=true
      // Opening bonuses already belong to the snapshot. Only show their
      // name/effect here, including those of a reserve on its actual entry.
      let delay=.12
      for(const p of events.opening_passives||[]) {
        if(p.src_order!==u.order || p.is_src!==(u.side===1)) continue
        labels.push({start:start+delay,id:u.id,kind:'skill',value:p.skill_type})
        delay+=.55
      }
    }
    if(changed) capture(start)
  }

  function change(id,delta,cap,start,extra={}) {
    const u=state.get(id)
    if(!u) invalid()
    const hp=u.hp+delta, maxHp=u.maxHp+cap
    if(!Number.isFinite(hp) || !Number.isFinite(maxHp) || hp<0 || hp>maxHp) invalid()
    state.set(id,{...u,hp,maxHp,active:hp>0 && u.entered!==null,died:hp>0?null:start})
    if(delta) labels.push({start,id,kind:delta<0?'damage':'heal',value:Math.abs(delta),...extra})
  }

  const byStep=Array.from({length:actions.length+1},()=>({effects:[],visuals:[],critical:new Set()}))
  for(const [key,event] of Object.entries(events)) {
    if(!/^\d+$/.test(key)) continue
    if(!Number.isInteger(event.cur_action) || event.cur_action<1 || !byStep[event.cur_action]) invalid()
    byStep[event.cur_action].effects.push(event)
  }
  for(const v of events.essence_visuals||[]) byStep[v.cur_action]?.visuals.push(v)
  for(const [index,order] of events.critical_hits||[]) byStep[index]?.critical.add(order)

  function showEffect(event,start) {
    const {logic_type:value,who_use:side,src_order,des_order,self_use}=event
    const type_id=Math.floor(value/10)
    labels.push({start,id:unitId(side,src_order),target:unitId(self_use?side:3-side,des_order),
      kind:'effect',value,type_id,family:type_id%100,detail:event.visual_detail||''})
  }

  deploy(0)
  if(!frames.length) invalid()
  for(const v of byStep[0].visuals) showEffect(v,.2)
  let start=2.15
  for(const [i,action] of actions.entries()) {
    const index=i+1, {effects,visuals,critical}=byStep[index]
    const side=action.is_src?1:2, other=action.self_use?side:3-side
    const actor=unitId(side,action.src_order), target=unitId(other,action.des_order)
    if(!state.get(actor)?.active || !state.get(target)?.active) invalid()
    // Destiny's ally heal may name a teammate rather than the caster.
    const upkeep=action.self_use && action.skill_type===1 && !action.damage_list.some(Boolean)
    const clip=upkeep ? {duration:.65,hit:.1} : timing?.(action,state.get(actor),state.get(target))
    const {duration,hit}=clip || {duration:1.1,hit:.55}
    if(!Number.isFinite(duration) || !Number.isFinite(hit) || hit<0 || hit>=duration) invalid()
    steps.push({index,round:action.cur_round,start,duration,hit,actor,target,action,upkeep})
    const impact=start+hit, tail=duration-hit
    for(const v of visuals) showEffect(v,v.after_action?impact+tail*.65:start)

    action.damage_list.forEach((damage,n)=>{
      if(!damage) return
      const assault=visuals.find(v=>v.assault_damage!=null && v.des_order===n+1)
      change(unitId(other,n+1),-damage,0,impact,{critical:critical.has(n+1),bonus:assault?.assault_damage||0})
    })
    capture(impact)
    // The server publishes HP changes in order. Sharing, poison, healing,
    // revived HP and reflected damage are not part of damage_list. Wait for
    // all reactions to finish before replacing a fallen front-line unit.
    let when=impact
    for(const e of effects) {
      if(e.after_action) when=Math.max(when,impact+tail*.35)
      if(e.logic_type%1000===191) when=Math.min(when+tail*.15,impact+tail*.6)
      const dest=e.self_use?e.who_use:3-e.who_use
      for(const row of e.skill_result_list) {
        const id=unitId(dest,row.des_order)
        if(row.field===65) change(id,row.field_plus,0,when)
        if(row.field===9999) change(id,row.hp_add,row.hp_max_add,when)
      }
      if(!visuals.some(v=>v.logic_type===e.logic_type && v.who_use===e.who_use && v.src_order===e.src_order))
        showEffect(e,when)
      capture(when)
    }
    deploy(Math.max(when,impact+tail*.65))
    start+=duration
  }

  // A restored archive can still have the correct fight_id and action count
  // after losing an HP event. Never silently present a different result.
  const final=frames.at(-1).totals
  if(record.sides && final.some((s,i)=>s.hp!==record.sides[i]?.hp || s.alive!==record.sides[i]?.alive))
    throw Error('回放气血或存活人数与存档赛果不符，无法播放该局')

  labels.sort((a,b)=>a.start-b.start)
  // Allocate once so a label doesn't jump down when the one below it expires.
  const stacks=new Map()
  for(const label of labels) {
    const stack=label.id+(['damage','heal'].includes(label.kind)?'hp':'name')
    const ends=stacks.get(stack)||[]
    const free=ends.findIndex(end=>end<=label.start)
    label.slot=free<0?ends.length:free
    ends[label.slot]=label.start+labelLife
    stacks.set(stack,ends)
  }
  const duration=labels.length?Math.max(start,labels.at(-1).start+labelLife):start
  function at(time) {
    const t=Math.max(0,Math.min(duration,time))
    const step=steps[lastAt(steps,t)]||null
    const {units,totals}=frames[lastAt(frames,t)]
    const floats=[]
    for(let i=lastAt(labels,t-labelLife)+1;t<duration && i<labels.length && labels[i].start<=t;i++) {
      const label=labels[i]
      floats.push({...label,age:t-label.start})
    }
    return {step,elapsed:step?Math.min(step.duration,t-step.start):t,units,totals,floats,ended:t>=duration}
  }
  return {duration,steps,units:frames[0].units,labels,at}
}
