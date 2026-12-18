// The original client uses 10 × 5 portrait/name sheets and 10 × 10 item sheets.
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
export const img = (path, cls = '') => `<img class="${cls}" draggable="false" alt="" src="./art/${path}.png">`
export const art = (h, c) => c?.reborn_layer && h.ascended || h.art
export const heroName = (h, c) => c?.reborn_layer && h.title || h.name
export const avatar = (head,heroes={}) => `<span class="avatar">${heroes[head]?portrait(heroes[head]):img('v2/namingUI/head_'+head)}</span>`
export const slot = (r, n) => r.corteges.find(c => n <= 8 ? c.order === n : c.cheer_order === n - 8)
export const equipOrder = c => c.cheer_order ? c.cheer_order + 8 : c.order
export const findItem = (r, c, kind, pos) => r.attachments.find(i => {
  if (kind === 'essences') return i.owner_id === c.id && i.ext_skill_pos === pos
  if (kind === 'stars') return i.owner_id === c.id && i.ext_awaken_pos === pos
  return i.equip_order === equipOrder(c) && i.equip_pos === pos && i.attach_type === (kind === 'skills' ? 6 : 5)
})
export function fates(r, c, h) {
  const available = {
    4: r.corteges.filter(x => x.order || x.cheer_order).map(x => x.type),
    5: [], 6: []
  }
  for (const i of r.attachments) if (i.equip_order === c.order) available[i.attach_type].push(i.type_id)
  return h.fates.map(f => ({...f, active:f.targets.every(t => available[f.kind].includes(t))}))
}
function sprite(path, index, rows, cls, cols=10) {
  const n = (index-1) % (rows*cols)
  return `<span class="sprite ${cls}" style="background-image:url(./art/${path}.png);background-size:${cols*100}% ${rows*100}%;background-position:${n%cols*100/(cols-1)}% ${Math.floor(n/cols)*100/(rows-1)}%"></span>`
}
export function stoneIcon(m,pos,level) {
  if(!level)return '<span class="empty" aria-hidden="true">＋</span>'
  // An already running server can still serve the original sheet and ascended icons.
  const stone=m.stones?.[pos]
  if(level<=10)return sprite('items/stone',(stone?.start??[0,1,21,11][pos])+level-1,4,'stone',8)
  return img(stone?.icons[level]??'v2/stoneCastUI/'+(level===11?'':'tl')+pos)
}
export function portrait(h, c, name = false) {
  // Match makeLiHead in fate_rebuild_client.lua: tile 47 supplies the red rim, tile 40 the face.
  if (!name && h.id === 5049 && c?.reborn_layer > 0)
    return sprite('chars/5_all_head1',47,5,'portrait li-reborn')
  const a = art(h, c)
  return sprite(`chars/${a.group}_all_${name?'name':'head'}${Math.ceil(a.index/50)}`,a.index,5,name?'calligraphy':'portrait')
}
export function iconFor(kind, item) {
  if (!item) return '<span class="empty">＋</span>'
  if (kind === 'essences') return img('skill/ext/'+item.icon)
  if (kind === 'stars') return img('v2/wakeUI/icon/'+item.id%1000)
  return sprite(kind === 'skills'?'skill/skill_icons':'items/all_items'+Math.ceil(item.icon/100),item.icon,10,'item')
}

const place = (x,y,w,h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`
const box = (x,y,w,h,body,cls='',action='',tip='') => {
  const tag = action ? 'button' : 'div'
  return `<${tag} class="piece ${cls}" style="${place(x,y,w,h)}" ${action ? 'data-act="'+action+'"' : ''} title="${esc(tip)}">${body}</${tag}>`
}
const ui = key => img('v2/charPositionUI/'+key)
const num = n => String(n).split('').map(d => img('v2/feishengUI/'+d)).join('')
export const bagua='乾坤震巽坎离艮兑'
function supportBadges(m,r,c) {
  const active=[]
  for(const [i,key] of m.supports.entries()){
    if(r.cheer_targets[key]!==c.id || !r['cheer_'+key+'_level'])continue
    const supporter=slot(r,i+9)
    if(supporter)active.push({i,supporter})
  }
  if(!active.length)return box(482,468,105,54,'未助阵','no-support','tab:4','查看八卦助阵')
  const paired=active.length===2
  return active.map(({i,supporter},j)=>{
    const side=i<8?'正':'逆', index=i%8
    const tip=side+'·'+bagua[index]+' · '+heroName(m.heroes[supporter.type],supporter)
    const badge=img('v2/cheerUI/'+(index+1)+'4')+'<b>'+side+'</b>'
    return box(paired?475+65*j:475,paired?473:453,paired?62:86,paired?62:86,
      badge,'support-badge '+(i<8?'normal':'reverse'),'bagua:'+i,tip)
  }).join('')
}
export function panel(m, result, selected, expanded) {
  const r=result.npc.role, p=result.npc.player_profile
  const c=slot(r,selected)
  const profileTip=m.contest?'编辑玩家资料':'编辑 NPC 资料'
  const out = [
    '<div class="paper"></div><div class="border"></div>',
    box(25,26,235,110,ui('hbkg')+avatar(p.head_type,m.heroes),'player','tab:0',profileTip),
    box(22,136,240,484,ui('lframe')+`<div class="vip">VIP ${p.vip_level}</div><div class="nick">${esc(p.role_name)}</div>`,'info','tab:0',profileTip),
    box(44,278,199,163,`${ui('mid_frame')}<div class="values">
      <div>${ui('level_label')}${r.level}</div><div>${ui('combat')}${r.role_combat_power}</div>
      <div><b>道</b>${esc(r.taoism ?? 0)}</div><div>${ui('union_label')}${esc(r.union_name)}</div></div>`,'info','tab:0',profileTip),
    box(52,520,180,82,ui('mine1'),'','lineup','查看出战阵位'),
    box(261,129,992,22,ui('split2')),
    box(1192,-14,88,87,img('v2/introUI/close1'),'close-game',expanded?'expand':'hide',expanded?'退出大图':'收起预览')
  ]
  for (let n=1;n<=8;n++) {
    const unit=slot(r,n), current=n===selected, locked=n>result.caps.formation_slots&&!unit
    const face=unit ? portrait(m.heroes[unit.type],unit) : locked ? ui('lock') : '＋'
    out.push(box(278+115*(n-1),27,114,118,face+(current?ui('choose'):''),
      'head '+(current?'chosen':''),locked?'locked':'select:'+n,
      n+' 号位 · '+(unit?heroName(m.heroes[unit.type],unit):locked?'尚未解锁':'添加神仙')))
  }
  if(!c){
    out.push(box(414,183,660,372,'<span>＋</span><strong>选择首位出战神仙</strong>',
      'first-slot','change:1','选择 1 号位神仙'))
    return out.join('')
  }
  const h=m.heroes[c.type], a=art(h,c)
  const d=result.details[c.id], sets=d.sets.map(i=>m.bonuses.sets[i].name)
  // 按资料顺序从右往左排。下排左边是套装按钮，最多放三列，七条仙缘时上排放四列。
  const list = fates(r,c,h), split = Math.max(3,list.length-3)
  const bonds = [list.slice(0,split),list.slice(split)].map(row =>
    '<div>'+row.map(f=>`<span title="${esc(f.desc)}" class="${f.active?'active':''}">${esc(f.name)}</span>`).join('')+'</div>'
  ).join('')
  out.push(
    box(550,153,370,393,`<img alt="${heroName(h,c)}" draggable="false" src="./art/${a.body}">`,'figure','change:'+selected,'更换神仙'),
    box(426,167,230,36,'<strong>战斗力</strong> '+c.combat_power,'power'),
    box(428,209,48,48,ui('type_'+h.category)),
    box(478,200,67,64,c.reborn_layer ? img('v2/ascUI/0')+img('v2/ascUI/'+c.reborn_layer) : '','layer'),
    box(422,282,59,228,a.fallback?heroName(h,c):portrait(h,c,true),'hero-name','tab:1','神仙养成'),
    box(484,344,21,104,img('v2/CharaterUI/stars'),'stars q'+h.quality),
    box(846,170,85,87,c.evolve_level ? img('v2/feishengUI/seal')+'<span>'+num(c.evolve_level)+'</span>' : '','seal','tab:1','飞升 '+c.evolve_level+' 次'),
    box(950,185,122,65,img('v2/introUI/yuanfen_label'),'','fates','查看全部仙缘'),
    box(965,255,99,280,bonds,'bonds','fates','查看仙缘条件'),
    supportBadges(m,r,c),
    box(886,464,77,77,img('v2/ascCast/tier'+(sets.length||d.chain?1:3))+(sets.length?`<b>${sets.length}</b>`:''),
      'suit','sets',sets.join(' · ')||'查看装备套装'),
    box(425,586,74,40,c.level,'hero-level','tab:1','神仙等级'),
    box(502,594,483,24,img('v2/CharaterUI/expbar1')+`<span style="width:${Math.min(96,100*(c.cur_exp||0)/Math.max(1,c.next_exp))}%"></span>`,'exp'),
    box(502,545,482,49,['hp','gongji','fangyu','magic'].map((key,j)=>
      `<div>${img('v2/introUI/'+['health','damage','defence','mana'][j])}${c[key]}</div>`).join(''),c.hp>99999||c.gongji>99999||c.fangyu>99999||c.magic>99999?'stats big':'stats','tab:1','生命 · 攻击 · 防御 · 法力')
  )
  for(const kind of ['skills','gear']) for(let j=1;j<=3;j++) {
    const i=findItem(r,c,kind,j), entry=i && m[kind][i.type_id], skill=kind==='skills'
    const x=skill?286:1066, y=163+(j-1)*150, action='edit:'+kind+':'+j
    if(!entry){
      const slotName=skill?'法术':['','武器','防具','法宝'][j]
      out.push(box(x,y,118,120,ui('square_bkg')+ui('frame1')+ui(skill?'skillHZ':'itemHZ_'+j),
        'gear vacant',action,'空'+slotName+'槽 · 点击编辑'))
      continue
    }
    const quality=i?.star_level?'六星':i?.reborn_bit?'神':''
    const badge=i?.cast_level?img('v2/ascCast/cast_'+i.cast_level,'cast-level'):
      i?.advance_level?`<span class="adv">${i.advance_level===10?'十':i.advance_level}</span>`:''
    const label = `<span class="ilvl">${i.level}</span>`+badge
    out.push(box(x,y,118,148,
      `<div>${iconFor(kind,entry)}${label}${quality?`<b class="cast">${quality}</b>`:''}</div><span>${entry.name}</span>`,
      'gear '+(skill&&j===1?'innate':''),action,entry.name+' · 点击编辑'))
  }
  for(let pos=1;pos<=5;pos++){
    const i=findItem(r,c,'essences',pos)
    out.push(box(606+(pos-1)*54,485,55,56,i?iconFor('essences',m.essences[i.type_id]):img('v2/introUI/jp_no_open2'),
      'ess','edit:essences:'+pos,i?[m.essences[i.type_id].name,i.level+'级',m.essences[i.type_id].effects?.[i.level-1]].filter(Boolean).join(' · '):'精魄槽'))
  }
  return out.join('')
}
