import {esc, heroName, portrait, findItem, iconFor, img} from './panel.js'
import {updateItem} from './edits.js'

const stats={hp:'生命',gongji:'攻击',fangyu:'防御',magic:'法力'}
const practice={max_hp_plus:'生命',gongji_plus:'攻击',fangyu_plus:'防御',max_magic_plus:'法力'}
const buildings=['主殿','药园','佛堂','修炼房','灵兽殿']
const disciplines=['攻击','防御','法术','法抗']
const pages={practice:'阎罗修炼',home:'洞府',pet:'宠物',array:'灵阵',collection:'称号与收集',soul:'逆天改命'}
const contestPages={practice:pages.practice,home:'洞府修炼',pet:pages.pet,array:pages.array,collection:'称号与升级'}
const pageList=m=>Object.entries(m.contest?contestPages:pages)
const fmt=n=>Number(n).toLocaleString('en-US')
const attrs=(obj,unit='')=>Object.entries(obj).map(([s,v])=>stats[s]+' +'+fmt(v)+unit).join('　')
const activePet=r=>r.activity?.home?.pets?.find(p=>p.order===1)
const trainingLevels=r=>disciplines.map((_,i)=>r.activity?.home?.train?.[i+1]?.level||0)
const pick=(values,selected)=>Object.entries(values).map(([k,v])=>`<option value="${esc(k)}" ${String(selected)===k?'selected':''}>${esc(v)}</option>`).join('')
const choices=(label,key,values,selected,locked=false)=>`<label>${label}<select data-key="b.${key}" ${locked?'disabled':''}>${pick(values,selected)}</select></label>`
const num=(label,key,value,max,min=0,locked=false)=>`<label>${label}<input type="number" data-key="b.${key}" value="${esc(value??0)}" min="${min}" max="${max}" ${locked?'disabled':''}></label>`
const shortcut=(action,text,cls='mini')=>`<button class="${cls}" data-act="apply:${action}">${text}</button>`
const heading=(name,tail='')=>`<h3>${name}${tail}</h3>`
const hint=text=>`<p class="hint">${text}</p>`
const grid=fields=>`<div class="grid">${fields.join('')}</div>`
const chainName=n=>n===5?'六星连锁':n?'铸造连锁 '+n+' 级':'连锁未激活'
const castLabel=item=>item?.reborn_bit?'封神 '+(item.cast_level||0)+' 级':'未封神'

export function starLinks(m,r,c){
  const active=(m.starLinks||[]).filter(({a,b})=>findItem(r,c,'stars',a)&&findItem(r,c,'stars',b))
  if(!active.length)return ''
  return '<div class="set-summary"><b>命星连线</b>'+active.map(({a,b,effect})=>
    `<div><small>第 ${a} 槽 ↔ 第 ${b} 槽</small><em>${attrs(effect)}</em></div>`).join('')+'</div>'
}

export function setSummary(m,d){
  const b=m.bonuses
  return `<div class="set-summary">
    ${d.sets.map(i=>`<div><b>${b.sets[i].name}</b><em>${attrs(b.sets[i].effect,'%')}</em></div>`).join('')||'<small>暂无已激活套装，所需部件均需封神。</small>'}
    <div><b>${chainName(d.chain)}</b><small>${d.chain?attrs(b.chains[d.chain]):'三件封神或三件六星'}</small></div>
  </div>`
}

export function setCatalog(m,r,c,d){
  const entries=m.bonuses.sets.map((set,i)=>{
    const parts=set.items.map(id=>{
      const gear=m.gear[id], item=findItem(r,c,'gear',gear.pos)
      const equipped=item?.type_id===id
      return {equipped,html:`<span class="${equipped&&item.reborn_bit?'ready':''}">
        ${iconFor('gear',gear)}<span>${gear.name}<small>${equipped?castLabel(item):'未装备'}</small></span></span>`}
    })
    return {set,i,parts,active:d.sets.includes(i),matches:parts.filter(p=>p.equipped).length}
  }).sort((a,b)=>b.active-a.active||b.matches-a.matches)
  return setSummary(m,d)+hint('套装只生效一套，三件套优先于两件套。套用会替换对应部位并升至十阶封神，更换部件会移除原灵石，可撤销。')+
    '<div class="set-list">'+entries.map(({set,i,parts,active})=>`<article class="${active?'lit':''}">
      <div class="row"><b>${set.name} · ${parts.length} 件</b><em>${attrs(set.effect,'%')}</em>
      ${active?'<span>已激活</span>':shortcut('set:'+i,'套用')}</div>
      <div class="set-parts">${parts.map(x=>x.html).join('')}</div></article>`).join('')+'</div>'
}

function status(m,result,c){
  const r=result.npc.role,b=m.bonuses,p=activePet(r)
  const active=r.spirit_array?.filter(x=>x.activated).length||0
  const count=m.contest?r.level+' 级':Object.entries(b.collections).filter(([id,v])=>v.members.every((_,i)=>r.immortal_collection?.[id]?.includes(i+1))).length+' 组'
  const home=m.contest?trainingLevels(r).reduce((a,b)=>a+b,0)+' / '+m.contest.trainBudget+' 级':'生命 +'+fmt(r.hole_hp_plus||0)
  return {practice:(r.rule_index||0)+' 次通关',home,
    pet:p?b.animals[p.type_id].name+' · '+p.level+' 级':'未出战',array:'已激活 '+active+' / 6',
    collection:(b.titles[r.title_id]?.name||'无称号')+' · '+count,soul:c?.fate_rebullding_state?'已激活':'未激活'}
}
export function previewBonuses(m,result,c){
  const info=status(m,result,c)
  return '<div class="gp-boosts">'+pageList(m).map(([key,label])=>
    `<span>${label} · ${esc(info[key])}</span>`).join('')+'</div>'
}
export function overview(m,result,c,page){
  const info=status(m,result,c),d=c&&result.details[c.id],b=m.bonuses
  const details=c?`<button class="mini" data-act="breakdown">${heroName(m.heroes[c.type],c)} · 属性明细 ›</button>`:''
  return `<div class="row"><h2>属性加成</h2>${details}</div>
    <div class="bonus-cards${m.contest?' contest-bonuses':''}">${pageList(m).map(([k,v])=>`<button data-act="boost:${k}" class="${page===k?'active':''}">${v}<small>${esc(info[k])}</small></button>`).join('')}</div>`+
    (m.contest||!d?'':`<button class="set-strip" data-act="sets"><span>装备套装</span>${d.sets.map(i=>b.sets[i].name).join(' · ')||'未激活'}<small>${chainName(d.chain)} ›</small></button>`)
}

export function breakdown(m,result,c){
  const d=result.details[c.id]
  const {weights,scoring_version}=result.npc.settlement
  const terms=Object.entries(stats).map(([key,name])=>name+' × '+fmt(weights[key]))
  const stages={base_and_culture:'基础、成长与培养',evolution:'飞升',personal_base:'转生、仙脉与改命固定值',base_bonuses:'灵阵与改命基础加成',
    passive_skills:'被动法术',equipment:'装备',rebirth:'套装与连锁',
    awakening_and_stars:'觉醒与命星',fates_and_advance:'仙缘与进阶',collection:'神仙收集',practice:'阎罗修炼',home:m.contest?'洞府加成':'洞府建筑',limit:'面板上下限',title:'称号',
    pet:'宠物',cheer:'八卦助阵',explicit_channels:'其他来源',spirit_array:'灵阵固定值'}
  const cells=values=>values.map(x=>`<td>${x?fmt(x):'—'}</td>`).join('')
  return `<div class="bonus-table"><table><thead><tr><th>结算阶段</th><th>生命</th><th>攻击</th><th>防御</th><th>法力</th></tr></thead>
    <tbody>${Object.entries(d.deltas).filter(([k])=>!m.contest||k!=='collection').map(([k,v])=>
      `<tr><th>${stages[k]}</th>${cells(v)}</tr>`+(k==='personal_base'?
        `<tr class="personal-base"><th>自身属性小计</th>${cells(d.personalBase)}</tr>`:'')).join('')}</tbody>
    <tfoot><tr><th>最终面板</th>${cells(Object.keys(stats).map(k=>c[k]))}</tr></tfoot></table></div>`+
    hint('各项增量按累计值向下取整后相减。自身属性小计仅供核对，比例加成使用未取整的自身属性。装备单独相加，套装只取一套，进阶额外比例取已解锁的最高档。')+
    (result.npc.settlement.attribute_revision==='personal-base.4'?
      hint((m.contest?'被动法术按自身属性计算。':'普通被动和八卦被动都按受益神仙的自身属性计算。')+
        '法术结算保留小数。战意、破甲、祝福、愈合和咒罚按自身属性生效，战斗增减量不计入面板。'):
      hint('本届沿用锁阵时的属性与战力。'))+
    heading('战力 '+fmt(c.combat_power),`<small>含精魄评分 ${fmt(d.essencePower)}</small>`)+
    hint(`V${esc(scoring_version)}　${terms.join(' ＋ ')} ＋ 精魄评分。每位神仙单独向下取整，全队合计 1～8 号位战力。`)+setSummary(m,d)+
    heading('实战修炼')+trainingInfo(d)
}
function trainingInfo(d){
  return '<div class="training-info">'+d.training.map(([rate,flat],i)=>
    `<span>${disciplines[i]}<em>${fmt(rate)}% ＋ ${fmt(flat)}</em></span>`).join('')+'</div>'+
    hint('含洞府、灵阵和逆天改命。攻击和法术提高伤害，防御和法抗减少所受伤害，不直接增加面板战力。')
}
function practicePage(b,r,contest){
  const count=r.rule_index||0,cap=Math.max(0,r.level-4)
  return heading('阎罗修炼',`<small>当前等级可通关 ${cap} 次</small>`)+
    num('累计通关次数','practice.rule_index',count,95)+
    `<div class="presets">${shortcut('practice:max','当前等级满修')}${shortcut('practice:0','清空')}</div>`+
    heading('全队累计加成')+grid(Object.entries(practice).map(([key,name])=>num(name,'practice.'+key,r[key],2147483647)))+
    hint('每关奖励一种属性，数值为关次乘以对应系数。调整次数会按均衡方案重新分配，也可直接填写累计值。')+
    `<div class="presets">${['均衡','全生命','全攻击','全防御','全法力'].map((v,i)=>shortcut('practice:'+ (i||'even'),v)).join('')}</div>`+
    hint('每关系数　'+Object.entries(practice).map(([k,v])=>v+' × '+b.practice[k]).join('　'))+
    (contest?hint('提交参赛前，请确保累计加成与通关次数相符，且通关次数未超过当前等级上限。'):'')
}
function budgetInfo(note,used,total){
  return `<div class="bonus-budget"><div>${note}</div>
    <div class="row"><span>已分配 ${used} / ${total}</span><em>剩余 ${total-used} 点</em></div>
    <div class="meter"><i style="width:${100*used/total}%"></i></div></div>`
}
function homePage(b,r,d,contest){
  const h=r.activity?.home
  const levels=trainingLevels(r)
  const used=levels.reduce((a,b)=>a+b,0)
  const remaining=contest?contest.trainBudget-used:b.trainMax
  const houses=contest?'':heading('洞府建筑',shortcut('home:max','建筑满级'))+
    grid([choices('洞府规模','scale',Object.fromEntries(Object.entries(b.scales).map(([i,v])=>[i,'规模 '+i+' · +'+v+'%'])),h?.level||1),
      ...buildings.map((s,i)=>num(s+' / '+b.buildings[i],'house.'+(i+1),h?.build[i+1],b.buildings[i]))])+
    `<div class="bonus-tip">全队生命 <em>+${fmt(r.hole_hp_plus||0)}</em>　神仙等级上限 <em>+${r.cortege_limit_plus||0}</em></div>`
  return houses+heading('洞府修炼',contest?`<div class="actions">${shortcut('train:clear','重置','flat')}${shortcut('train:even','均分')}</div>`:shortcut('train:max','四项满级'))+
    (contest?budgetInfo(`四项修炼共可分配 ${contest.trainBudget} 级，每项最多 ${b.trainMax} 级。`,used,contest.trainBudget):'')+
    grid(disciplines.map((s,i)=>num(s+'修炼','train.'+(i+1),levels[i],Math.min(b.trainMax,levels[i]+remaining))))+
    (d?heading('当前神仙 · 实战效果')+trainingInfo(d):'')+
    (contest?'':shortcut('home:clear','清空建筑与修炼','flat'))
}
function petPage(b,r,result){
  const p=activePet(r),a=p&&b.animals[p.type_id]
  const selectPet=choices('出战宠物','animal',{0:'不出战',...Object.fromEntries(Object.entries(b.animals).map(([k,v])=>[k,v.name]))},p?.type_id||0)
  if(!p)return heading('宠物出战')+selectPet+hint('点击头像选择出战宠物。每只宠物按自身加成方向影响首发及对应替补。')+
    `<div class="pet-picker">${Object.entries(b.animals).map(([id,a])=>shortcut('animal:'+id,img('v2/pets/'+id)+a.name)).join('')}</div>`
  const growthNames=['攻击','防御','生命','法力']
  const directions=p.train_levels.map((lv,i)=>{
    const [slot,stat]=a.directions[i]||[]
    const label=i<a.unlocked[p.quality]?`${slot} / ${slot+4} 号位 · ${growthNames[stat-1]}`:`方向 ${i+1} · 未生效`
    return num(label,'petTrain.'+i,lv,4,0,!p.star_level)
  })
  const ranges=a.ranges[p.quality][p.star_level]
  const effects=r.corteges.filter(c=>c.order).sort((x,y)=>x.order-y.order).map(c=>{
    const delta=result.details[c.id].deltas.pet
    return delta.some(Boolean)?`<span>${c.order} 号位<em>${delta.map((v,i)=>v?Object.values(stats)[i]+' +'+fmt(v):'').join('')}</em></span>`:''
  }).join('')
  return `<div class="pet-hero">${img('v2/pets/'+p.type_id)}${selectPet}</div>`+
    grid([choices('品质','pet.quality',{1:'一品',2:'二品',3:'三品',4:'四品'},p.quality),
      num('等级','pet.level',p.level,a.cap,1),num('星级 / '+(a.ranges[p.quality].length-1),'pet.star_level',p.star_level,a.ranges[p.quality].length-1),
      shortcut('pet:max','满品质与培养')])+
    heading('成长值',shortcut('pet:cap','成长取上限'))+
    grid(growthNames.map((s,i)=>num(s+' · '+ranges[i].join('～'),'growth.'+i,p.grow_values[i],ranges[i][1],ranges[i][0])))+
    heading('方向培养')+grid(directions)+
    (r.corteges.some(c=>c.order)?heading('实际阵位加成')+'<div class="training-info">'+effects+'</div>':'')+hint('星级改变时成长会按新区间调整，当前星级的培养进度重置。')
}
const arrayAmount=(value,flat)=>'+'+fmt(value)+(flat?'':'%')
function arraySlot(slot,row,i,j,min=1,remaining=4){
  const level=row?.activated?row.skill_list[j]:0
  const name=(j+1)+' · '+esc(slot.name)
  const control=level?num(name,'array.'+i+'.'+j,level,Math.min(5,level+remaining),min):`<span>${name}</span>`
  const effects=slot.effects.map(({name,flat,unlock,values})=>{
    const active=level>=unlock
    const amount=values[level?Math.max(level,unlock)-1:values.length-1]
    return `<div class="${active?'live':''}"><span>${esc(name)}${active?'':`<small>${unlock} 级解锁</small>`}</span>
      <em>${arrayAmount(amount,flat)}</em></div>`
  }).join('')
  return `<div class="array-slot">${control}<div class="array-effects">${effects}</div></div>`
}
function liuheBox({name,slots},row,{liuheBase,liuheExtra}){
  const active=row?.activated
  const used=active?row.skill_list.reduce((total,lv)=>total+lv-liuheBase,0):0
  const buttons=active?shortcut('off:5','关闭','flat')+shortcut('on:5','重置加点'):shortcut('on:5','激活')
  return `<div class="array-box"><div class="row"><b>${esc(name)}</b><small>${active?'已激活':'未激活'}</small>
    <div class="actions">${buttons}</div></div>
    ${budgetInfo(`六个阵位的基础等级均为 ${liuheBase} 级，额外共可分配 ${liuheExtra} 个等级点。`,used,liuheExtra)}
    ${active?slots.map((slot,j)=>arraySlot(slot,row,5,j,liuheBase,liuheExtra-used)).join(''):''}</div>`
}
function arrayPage(b,r,result,contest){
  const cards=b.arrays.map(({name,slots},i)=>{
    const row=r.spirit_array?.[i]
    if(contest&&i===5)return liuheBox({name,slots},row,contest)
    return `<div class="array-box"><div class="row"><b>${esc(name)}</b><small>${row?.activated?'已激活':'未激活 · 满级预览'}</small>
      <div class="actions">${row?.activated?shortcut('off:'+i,'关闭','flat'):shortcut('on:'+i,'激活')}${shortcut('array:'+(i+1),'满级')}</div></div>
      ${slots.map((slot,j)=>arraySlot(slot,row,i,j)).join('')}</div>`
  })
  // Keep the tournament's point allocation in view above the long effect lists.
  if(contest)cards.unshift(cards.pop())
  return heading('灵阵',contest?shortcut('array:5','前五阵满级'):shortcut('array:6','六阵全满'))+
    hint('激活时自动补满前阶，降低阵位等级会关闭后阶。五行、六合需要四重境界。精魄加成需装备对应精魄。')+
    cards.join('')+heading('生效属性与战斗效果')+
    '<div class="training-info">'+(result.arrayEffects.map(x=>`<span>${esc(x.name)}<em>${arrayAmount(x.amount,x.flat)}</em></span>`).join('')||'<small>尚未激活灵阵</small>')+'</div>'
}
function collectionPage(m,b,r){
  const title=b.titles[r.title_id]
  const selector=heading('佩戴称号')+choices('称号','title',{0:'不佩戴',...Object.fromEntries(Object.entries(b.titles).map(([id,t])=>[id,t.name+' · '+(attrs(t.effect)||'无加成')]))},r.title_id||0)+
    (title?hint(esc(title.desc)+(title.temporary?' · 限时称号按有效期内预览':'')):'')
  if(m.contest)return selector+
    (title?`<div class="bonus-tip">${attrs(title.effect)||'无属性加成'}</div>`:'')+
    heading('主角升级')+grid([
      `<label>主角等级<input type="number" data-key="r.level" value="${esc(r.level)}" min="1" max="99"></label>`,
      `<label>境界<select data-key="r.reborn_layer">${pick(['未渡劫','一重','二重','三重','四重'],r.reborn_layer)}</select></label>`
    ])+hint('等级和境界会同步更新玩家资料。')
  return selector+heading('神仙收集',`<div class="actions">${shortcut('collect:all','全部激活')}${shortcut('collect:none','清空','flat')}</div>`)+
    `<div class="bonus-tip">${attrs(r.collection_bonuses)}</div>`+
    Object.entries(b.collections).map(([id,x])=>{
      const active=r.immortal_collection?.[id]||[], full=x.members.every((_,i)=>active.includes(i+1))
      return shortcut('collect:'+id,`<span>${esc(x.name)} · ${attrs(x.effect)}<span class="collect-faces">${x.members.map((tid,i)=>
        `<span title="${m.heroes[tid].name}" class="${active.includes(i+1)?'lit':''}">${portrait(m.heroes[tid])}</span>`).join('')}</span></span>
        <small>${full?'已激活':'激活'}</small>`, 'collect-row'+(full?' active':''))
    }).join('')
}
const centerOptions={374:'生命',375:'法力',376:'攻击',377:'防御'}
function centerDirection(c){
  const keys=Object.keys(c.fate_passive_bonuses||{})
  return keys.length===1&&centerOptions[keys[0]]?+keys[0]:0
}
function soulFields(b,c,d,contest){
  const souls=b.souls.slice(0,3)
  const levels=max=>Array.from({length:max+1},(_,n)=>n+' 层')
  const row=({key,name,max,stars},i)=>{
    const level=c[key+'_level']||0
    const field=i<3&&!contest
      ?choices('层数 / '+max,'soul.'+i,levels(max),level)
      :num('层数 / '+max,'soul.'+i,level,max)
    const points=num('星点 / '+stars,'soulStar.'+i,c[key+'_stars'],stars,0,level===max)
    return `<div class="soul-part"><b>${name}</b>${field}${points}</div>`
  }
  const fields=souls.map(row).join('')
  const max=shortcut('soul:max',contest?'三魂满层':'三魂七魄满层')
  if(contest)return `<div class="presets">${max}</div>`+fields
  if(!d.physic)return hint('请重启 NPC 设计台服务并刷新页面，载入七魄分组与加成。')+b.souls.map(row).join('')
  const common=levels(Math.min(...souls.map(s=>s.max)))
  const presets=`<div class="soul-presets"><select aria-label="统一设置三魂层数" data-key="b.soulAll">
    <option disabled selected>统一设置三魂层数</option>${pick(common)}</select>${max}</div>`
  const center=centerDirection(c)
  const direction=choices('中枢魄 · 材料方向','center',center?centerOptions:{0:'保留原配置',...centerOptions},center)+
    hint('更换方向会重算中枢魄的全部星点。'+(!center?'未指定或混用材料时，调整中枢魄默认选攻击。':''))
  const groups=souls.map(soul=>{
    const parts=b.souls.map((part,i)=>{
      if(part.parent!==soul.key)return ''
      const gains=d.physic[part.key].map(({name,value,percent})=>
        `<span>${name} <em>+${fmt(value)}${percent?'%':''}</em></span>`).join('')
      return row(part,i)+`<div class="physic-gains">${gains||'按中枢魄材料方向增加属性百分比'}</div>`+
        (part.key==='physic_zs'?direction:'')
    }).join('')
    return `<section class="physic-group"><div class="row"><b>${soul.name}加成</b><em>+${fmt(c[soul.key+'_effect_rate'])}%</em></div>${parts}</section>`
  }).join('')
  return presets+fields+heading('七魄加成',shortcut('soul:sync','按三魂重新分配'))+
    hint('选择魂的层数会同步对应各魄的层数，并清零这些魄的星点。下方可单独微调，数值已含三魂加成。')+groups
}
function contestTraits(b,c,d,contest){
  const texts=contest.traitTexts?.[c.type]
  if(!texts)return hint('请重启赛事服务并刷新页面，查看精魄特性和神仙特效档位。')
  return ['精魄特性','神仙特效'].map((name,i)=>{
    const trait=d.traits.find(t=>t.kind===i+1)
    const status=trait?`${trait.tier} 档 · ${trait.active?'已生效':'缺少对应精魄，未生效'}`:
      c.fate_rebullding_state?'尚未解锁':'未激活'
    const rows=contest.traitLevels[i].map((level,j)=>{
      const current=trait?.tier===j+1
      return `<div class="trait-tier" ${current?'aria-current="true"':''}>
        <b>${j+1} 档</b><span>${b.souls[i].name} ${level} 层</span>
        <span>${esc(current?trait.text:texts[i][j])}</span>
      </div>`
    }).join('')
    return `<section class="soul-trait">
      <div class="row"><b>${name}</b><small class="${trait?.active?'live':''}">${status}</small></div>${rows}
    </section>`
  }).join('')
}
export function soulPage(b,c,d,contest){
  const support=!!c.cheer_order
  if(!b.rebuild.includes(c.type))return hint('当前神仙未开放逆天改命，请更换支持此功能的神仙。')
  const head=heading('逆天改命',shortcut('soul:'+ (c.fate_rebullding_state?'off':'on'),c.fate_rebullding_state?'关闭':'激活'))+
    hint('游戏内要求主角四重境界、神仙九转。'+(support?'助阵传递四维与成长收益，修炼和战斗特性不传递。':'地魂达到 50 层开启第五精魄位。'))+
    (contest?hint('调整三魂层数后，七魄层数会自动同步。'):'')
  const traits=contest?contestTraits(b,c,d,contest):''
  if(!c.fate_rebullding_state)return head+traits
  const soulChoice=choices('命魂 · 10 层开启','choice.2',{0:'未选择',366:'生命',368:'攻击',369:'防御'},c.fate_choices?.[2]||0,c.spirit_fortune_level<10)
  const options=support?soulChoice+hint('命魂自选 +'+fmt(c.spirit_fortune_choice_value)+'%')
    :grid([choices('天魂 · 10 层开启','choice.1',{0:'未选择',378:'增伤',379:'减伤'},c.fate_choices?.[1]||0,c.spirit_heaven_level<10),soulChoice])+
      hint('天魂自选 +'+fmt(c.spirit_heaven_choice_value)+'%　命魂自选 +'+fmt(c.spirit_fortune_choice_value)+'%')+
      (contest?'':d.traits.map(t=>`<div class="bonus-tip"><em>${t.kind===1?'精魄':'神仙'}特性 · ${t.tier} 档</em>　${esc(t.text)}${t.active?'':'（缺少对应精魄，未生效）'}</div>`).join(''))
  return head+soulFields(b,c,d,contest)+heading(support?'属性方向':'三魂自选特性')+options+
    (contest?hint('培养点 +'+fmt(c.fate_rebuilding_culture_point)+'　成长率 +'+fmt(c.fate_rebuilding_achive_rate)+'%'):'')+traits
}
export function bonusEditor(m,result,c,page){
  const r=result.npc.role,d=c&&result.details[c.id],b=m.bonuses,contest=m.contest
  const body={practice:()=>practicePage(b,r,contest),home:()=>homePage(b,r,d,contest),pet:()=>petPage(b,r,result),
    array:()=>arrayPage(b,r,result,contest),collection:()=>collectionPage(m,b,r),soul:()=>soulPage(b,c,d,contest)}
  const tabs=contest&&page==='soul'?'':`<div class="bonus-tabs${contest?' contest-bonuses':''}">${pageList(m).map(([k,v])=>`<button class="${page===k?'active':''}" data-act="boost:${k}">${v}</button>`).join('')}</div>`
  const beneficiary=c?`<button class="beneficiary" data-act="breakdown">${portrait(m.heroes[c.type],c)}${heroName(m.heroes[c.type],c)}<em>${fmt(c.combat_power)}</em><small>属性明细 ›</small></button>`:''
  return tabs+beneficiary+`<div class="bonus-editor">${body[page]()}</div>`
}

function homeState(r){
  r.activity??={}
  const h=r.activity.home??={plants:{},pray_time:0,pray_count:0,passed:false,day:-1,level:1,build:{}}
  h.train??={}
  for(let i=1;i<=5;i++){
    h.build[i]??=0
    if(i<5)h.train[i]??={level:0,cur_exp:0}
  }
  return h
}
function distribute(b,r,count,mode){
  r.rule_index=count
  const fields=Object.keys(practice)
  for(const field of fields)r[field]=0
  for(let i=1;i<=count;i++){
    const field=fields[+mode>0?+mode-1:(i-1)%4]
    r[field]+=i*b.practice[field]
  }
}
function setPet(b,r,tid){
  const h=homeState(r)
  h.pets??=[]
  const old=activePet(r)
  if(old)old.order=0
  if(!tid)return
  const existing=h.pets.find(p=>p.type_id===tid)
  if(existing){existing.order=1;return}
  const a=b.animals[tid]
  const id=Math.max(h.next_pet_id||1,...h.pets.map(p=>(p.id||0)+1))
  h.next_pet_id=id+1
  h.pets.push({type_id:tid,id,main_type:a.main,level:1,cur_exp:0,quality:4,star_level:0,prob_compen:0,
    train_levels:[0,0,0,0],order:1,grow_values:a.ranges[4][0].map(([lo,hi])=>Math.floor((lo+hi)/2))})
}
function arrayState(r){
  r.spirit_array??=[]
  while(r.spirit_array.length<6)r.spirit_array.push({activated:false,skill_list:Array(r.spirit_array.length+1).fill(0)})
  return r.spirit_array
}
function closeFrom(r,index){
  for(const row of arrayState(r).slice(index)){
    row.activated=false
    row.skill_list.fill(0)
  }
}
function changePet(b,p,key,value){
  const a=b.animals[p.type_id]
  const old=a.ranges[p.quality][p.star_level]
  if(key==='max'){
    p.quality=4;p.level=a.cap;p.star_level=a.ranges[4].length-1;p.train_levels.fill(4)
  }else if(key!=='cap'){
    const previousStar=p.star_level
    p[key]=value
    if(key==='level'){p.cur_exp=0;return}
    p.star_level=Math.min(p.star_level,a.ranges[p.quality].length-1)
    if(previousStar!==p.star_level||!p.star_level)p.train_levels.fill(0)
  }
  const ranges=a.ranges[p.quality][p.star_level]
  p.grow_values=ranges.map(([lo,hi],i)=>{
    if(key==='max'||key==='cap')return hi
    const [start,end]=old[i]
    const ratio=(p.grow_values[i]-start)/Math.max(1,end-start)
    return Math.max(lo,Math.min(hi,Math.round(lo+(hi-lo)*ratio)))
  })
}
function checkFifthSlot(r,c){
  if(findItem(r,c,'essences',5))throw Error('请先在「精魄命星」卸下第五槽精魄，再降低地魂层数或关闭逆天改命')
}
function syncPhysic(b,c,soul){
  for(const {parent,key,max} of b.souls){
    if(!parent||(soul&&parent!==soul))continue
    const level=Math.min(c[parent+'_level']||0,max)
    if(key==='physic_zs'){
      // Preserve mixed material paths when the capped progress hasn't changed.
      const changed=level!==c.physic_zs_level||c.physic_zs_stars
      const missing=level&&!Object.keys(c.fate_passive_bonuses||{}).length
      if(changed||missing)c.designer_center=centerDirection(c)||376
    }
    c[key+'_level']=level
    c[key+'_stars']=0
  }
}
function setAllSouls(b,r,c,level){
  if(level<50)checkFifthSlot(r,c)
  for(const part of b.souls.slice(0,3)){
    c[part.key+'_level']=level??part.max
    c[part.key+'_stars']=0
  }
  syncPhysic(b,c)
}
export function changeBonus(b,r,c,[op,key,pos],v){
  const i=+key
  switch(op){
    case 'practice':
      if(key==='rule_index')distribute(b,r,v,'even')
      else r[key]=v
      break
    case 'scale':homeState(r).level=v;break
    case 'house':homeState(r).build[key]=v;break
    case 'train':homeState(r).train[key]={level:v,cur_exp:0};break
    case 'animal':setPet(b,r,v);break
    case 'pet':changePet(b,activePet(r),key,v);break
    case 'growth':activePet(r).grow_values[i]=v;break
    case 'petTrain':activePet(r).train_levels[i]=v;break
    case 'array':
      arrayState(r)[i].skill_list[pos]=v
      if(v<5)closeFrom(r,i+1)
      break
    case 'title':
      r.title_id=v;r.title_begintime=0
      r.title_endtime=b.titles[v]?.temporary?2147483647:0
      break
    case 'center':c.designer_center=v;break
    case 'soulAll':setAllSouls(b,r,c,v);break
    case 'soul':{
      if(i===2&&v<50)checkFifthSlot(r,c)
      const part=b.souls[i]
      if(part.key==='physic_zs')c.designer_center=centerDirection(c)||376
      c[part.key+'_level']=v
      if(v===part.max)c[part.key+'_stars']=0
      if(i<3)syncPhysic(b,c,part.key)
      break
    }
    case 'soulStar':
      if(b.souls[i].key==='physic_zs')c.designer_center=centerDirection(c)||376
      c[b.souls[i].key+'_stars']=v;break
    case 'choice':c.fate_choices??={};c.fate_choices[i]=v;break
  }
}
export function applyBonus(m,r,c,op,value){
  const b=m.bonuses,n=+value
  switch(op){
    case 'practice':
      distribute(b,r,value==='max'?Math.max(0,r.level-4):value==='0'?0:r.rule_index||0,value)
      break
    case 'home':{
      const h=homeState(r),max=value==='max'
      h.level=max?3:1
      b.buildings.forEach((lv,i)=>h.build[i+1]=max?lv:0)
      if(!max)for(const t of Object.values(h.train))t.level=t.cur_exp=0
      break
    }
    case 'train':{
      const level=m.contest?(value==='clear'?0:Math.floor(m.contest.trainBudget/4)):b.trainMax
      for(const t of Object.values(homeState(r).train)){t.level=level;t.cur_exp=0}
      break
    }
    case 'animal':setPet(b,r,n);break
    case 'pet':changePet(b,activePet(r),value);break
    case 'array':case 'on':
      arrayState(r).forEach((row,i)=>{
        if(i<n){row.activated=true;row.skill_list.fill(m.contest&&i===5?m.contest.liuheBase:5)}
        if(op==='on'&&i===n){row.activated=true;row.skill_list.fill(m.contest&&i===5?m.contest.liuheBase:1)}
      })
      break
    case 'off':closeFrom(r,n);break
    case 'collect':
      for(const [id,x] of Object.entries(b.collections)){
        if(value!=='all'&&value!=='none'&&id!==value)continue
        const positions=x.members.map((_,i)=>i+1)
        const full=positions.every(i=>r.immortal_collection[id]?.includes(i))
        r.immortal_collection[id]=value==='none'||(value!=='all'&&full)?[]:positions
      }
      break
    case 'soul':
      if(value==='off')checkFifthSlot(r,c)
      c.fate_rebullding_state=value==='off'?0:1
      if(value==='max')setAllSouls(b,r,c)
      if(value==='sync')syncPhysic(b,c)
      break
    case 'set':
      for(const id of b.sets[n].items){
        const pos=m.gear[id].pos
        if(findItem(r,c,'gear',pos)?.type_id!==id)updateItem(m,r,c,'gear',pos,id)
        const item=findItem(r,c,'gear',pos)
        Object.assign(item,{advance_level:10,reborn_bit:1,cast_level:item.cast_level||1})
      }
      break
  }
}
