// Generated per project subpath. Never intercept third-party requests, POSTs or signup endpoints.
const scope = self.registration.scope
const prefix = 'summit:' + scope + ':'
const cacheName = prefix + '34fe1105f1a19f88c0'
const core = ["cloud.js", "history.html", "history.js", "index.html", "mark.svg", "offline.js", "scores.css", "scores.html", "scores.js", "summit-square.jpg", "summit-tall.jpg", "summit-wide.jpg", "summit.css", "summit.js"]
const editor = ["app.js", "art/chars/123/123_1.png", "art/chars/123/123_10.png", "art/chars/123/123_11.png", "art/chars/123/123_12.png", "art/chars/123/123_13.png", "art/chars/123/123_14.png", "art/chars/123/123_15.png", "art/chars/123/123_16.png", "art/chars/123/123_17.png", "art/chars/123/123_18.png", "art/chars/123/123_19.png", "art/chars/123/123_2.png", "art/chars/123/123_20.png", "art/chars/123/123_22.png", "art/chars/123/123_23.png", "art/chars/123/123_24.png", "art/chars/123/123_25.png", "art/chars/123/123_26.png", "art/chars/123/123_27.png", "art/chars/123/123_28.png", "art/chars/123/123_29.png", "art/chars/123/123_3.png", "art/chars/123/123_30.png", "art/chars/123/123_31.png", "art/chars/123/123_32.png", "art/chars/123/123_33.png", "art/chars/123/123_34.png", "art/chars/123/123_35.png", "art/chars/123/123_36.png", "art/chars/123/123_37.png", "art/chars/123/123_38.png", "art/chars/123/123_39.png", "art/chars/123/123_4.png", "art/chars/123/123_41.png", "art/chars/123/123_43.png", "art/chars/123/123_44.png", "art/chars/123/123_45.png", "art/chars/123/123_46.png", "art/chars/123/123_47.png", "art/chars/123/123_48.png", "art/chars/123/123_49.png", "art/chars/123/123_5.png", "art/chars/123/123_50.png", "art/chars/123/123_51.png", "art/chars/123/123_52.png", "art/chars/123/123_53.png", "art/chars/123/123_54.png", "art/chars/123/123_55.png", "art/chars/123/123_56.png", "art/chars/123/123_57.png", "art/chars/123/123_58.png", "art/chars/123/123_59.png", "art/chars/123/123_6.png", "art/chars/123/123_60.png", "art/chars/123/123_67.png", "art/chars/123/123_68.png", "art/chars/123/123_69.png", "art/chars/123/123_7.png", "art/chars/123/123_70.png", "art/chars/123/123_71.png", "art/chars/123/123_72.png", "art/chars/123/123_73.png", "art/chars/123/123_74.png", "art/chars/123/123_75.png", "art/chars/123/123_76.png", "art/chars/123/123_77.png", "art/chars/123/123_78.png", "art/chars/123/123_79.png", "art/chars/123/123_8.png", "art/chars/123/123_80.png", "art/chars/123/123_81.png", "art/chars/123/123_82.png", "art/chars/123/123_9.png", "art/chars/123_all_head1.png", "art/chars/123_all_head2.png", "art/chars/123_all_name1.png", "art/chars/123_all_name2.png", "art/chars/4/4_1.png", "art/chars/4/4_10.png", "art/chars/4/4_11.png", "art/chars/4/4_12.png", "art/chars/4/4_13.png", "art/chars/4/4_14.png", "art/chars/4/4_15.png", "art/chars/4/4_16.png", "art/chars/4/4_17.png", "art/chars/4/4_18.png", "art/chars/4/4_19.png", "art/chars/4/4_2.png", "art/chars/4/4_20.png", "art/chars/4/4_21.png", "art/chars/4/4_22.png", "art/chars/4/4_23.png", "art/chars/4/4_24.png", "art/chars/4/4_25.png", "art/chars/4/4_26.png", "art/chars/4/4_27.png", "art/chars/4/4_28.png", "art/chars/4/4_29.png", "art/chars/4/4_3.png", "art/chars/4/4_30.png", "art/chars/4/4_31.png", "art/chars/4/4_32.png", "art/chars/4/4_33.png", "art/chars/4/4_34.png", "art/chars/4/4_35.png", "art/chars/4/4_36.png", "art/chars/4/4_37.png", "art/chars/4/4_38.png", "art/chars/4/4_39.png", "art/chars/4/4_4.png", "art/chars/4/4_40.png", "art/chars/4/4_41.png", "art/chars/4/4_42.png", "art/chars/4/4_43.png", "art/chars/4/4_44.png", "art/chars/4/4_45.png", "art/chars/4/4_46.png", "art/chars/4/4_47.png", "art/chars/4/4_48.png", "art/chars/4/4_49.png", "art/chars/4/4_5.png", "art/chars/4/4_50.png", "art/chars/4/4_51.png", "art/chars/4/4_52.png", "art/chars/4/4_53.png", "art/chars/4/4_54.png", "art/chars/4/4_55.png", "art/chars/4/4_56.png", "art/chars/4/4_57.png", "art/chars/4/4_58.png", "art/chars/4/4_59.png", "art/chars/4/4_6.png", "art/chars/4/4_60.png", "art/chars/4/4_61.png", "art/chars/4/4_62.png", "art/chars/4/4_63.png", "art/chars/4/4_64.png", "art/chars/4/4_65.png", "art/chars/4/4_66.png", "art/chars/4/4_7.png", "art/chars/4/4_8.png", "art/chars/4/4_9.png", "art/chars/4_all_head1.png", "art/chars/4_all_head2.png", "art/chars/4_all_name1.png", "art/chars/4_all_name2.png", "art/chars/5/5_1.png", "art/chars/5/5_10.png", "art/chars/5/5_11.png", "art/chars/5/5_12.png", "art/chars/5/5_13.png", "art/chars/5/5_14.png", "art/chars/5/5_15.png", "art/chars/5/5_16.png", "art/chars/5/5_17.png", "art/chars/5/5_18.png", "art/chars/5/5_19.png", "art/chars/5/5_2.png", "art/chars/5/5_20.png", "art/chars/5/5_21.png", "art/chars/5/5_22.png", "art/chars/5/5_23.png", "art/chars/5/5_24.png", "art/chars/5/5_25.png", "art/chars/5/5_26.png", "art/chars/5/5_27.png", "art/chars/5/5_28.png", "art/chars/5/5_29.png", "art/chars/5/5_3.png", "art/chars/5/5_30.png", "art/chars/5/5_31.png", "art/chars/5/5_32.png", "art/chars/5/5_33.png", "art/chars/5/5_34.png", "art/chars/5/5_35.png", "art/chars/5/5_36.png", "art/chars/5/5_37.png", "art/chars/5/5_38.png", "art/chars/5/5_39.png", "art/chars/5/5_4.png", "art/chars/5/5_40.png", "art/chars/5/5_41.png", "art/chars/5/5_42.png", "art/chars/5/5_43.png", "art/chars/5/5_44.png", "art/chars/5/5_45.png", "art/chars/5/5_47.png", "art/chars/5/5_48.png", "art/chars/5/5_49.png", "art/chars/5/5_5.png", "art/chars/5/5_50.png", "art/chars/5/5_51.png", "art/chars/5/5_52.png", "art/chars/5/5_54.png", "art/chars/5/5_55.png", "art/chars/5/5_56.png", "art/chars/5/5_57.png", "art/chars/5/5_58.png", "art/chars/5/5_59.png", "art/chars/5/5_6.png", "art/chars/5/5_60.png", "art/chars/5/5_61.png", "art/chars/5/5_62.png", "art/chars/5/5_63.png", "art/chars/5/5_64.png", "art/chars/5/5_65.png", "art/chars/5/5_66.png", "art/chars/5/5_67.png", "art/chars/5/5_68.png", "art/chars/5/5_69.png", "art/chars/5/5_7.png", "art/chars/5/5_70.png", "art/chars/5/5_71.png", "art/chars/5/5_72.png", "art/chars/5/5_73.png", "art/chars/5/5_8.png", "art/chars/5/5_9.png", "art/chars/5_all_head1.png", "art/chars/5_all_head2.png", "art/chars/5_all_name1.png", "art/chars/5_all_name2.png", "art/items/all_items1.png", "art/items/all_items2.png", "art/items/stone.png", "art/skill/ext/401.png", "art/skill/ext/402.png", "art/skill/ext/403.png", "art/skill/ext/404.png", "art/skill/ext/405.png", "art/skill/ext/406.png", "art/skill/ext/407.png", "art/skill/ext/408.png", "art/skill/ext/409.png", "art/skill/ext/410.png", "art/skill/ext/411.png", "art/skill/ext/412.png", "art/skill/ext/413.png", "art/skill/ext/414.png", "art/skill/ext/415.png", "art/skill/ext/416.png", "art/skill/ext/417.png", "art/skill/ext/418.png", "art/skill/ext/419.png", "art/skill/ext/501.png", "art/skill/ext/502.png", "art/skill/ext/503.png", "art/skill/ext/504.png", "art/skill/ext/505.png", "art/skill/ext/506.png", "art/skill/ext/507.png", "art/skill/ext/508.png", "art/skill/ext/509.png", "art/skill/ext/510.png", "art/skill/ext/511.png", "art/skill/ext/512.png", "art/skill/ext/513.png", "art/skill/ext/514.png", "art/skill/ext/515.png", "art/skill/ext/516.png", "art/skill/ext/517.png", "art/skill/ext/518.png", "art/skill/ext/519.png", "art/skill/skill_icons.png", "art/v2/CharaterUI/expbar1.png", "art/v2/CharaterUI/expbar2.png", "art/v2/CharaterUI/stars.png", "art/v2/ascCast/cast_1.png", "art/v2/ascCast/cast_2.png", "art/v2/ascCast/cast_3.png", "art/v2/ascCast/cast_4.png", "art/v2/ascCast/tier1.png", "art/v2/ascCast/tier3.png", "art/v2/ascUI/0.png", "art/v2/ascUI/1.png", "art/v2/ascUI/2.png", "art/v2/ascUI/3.png", "art/v2/ascUI/4.png", "art/v2/ascUI/5.png", "art/v2/ascUI/6.png", "art/v2/ascUI/7.png", "art/v2/ascUI/8.png", "art/v2/ascUI/9.png", "art/v2/charPositionUI/choose.png", "art/v2/charPositionUI/combat.png", "art/v2/charPositionUI/dec.png", "art/v2/charPositionUI/frame1.png", "art/v2/charPositionUI/hbkg.png", "art/v2/charPositionUI/itemHZ_1.png", "art/v2/charPositionUI/itemHZ_2.png", "art/v2/charPositionUI/itemHZ_3.png", "art/v2/charPositionUI/level_bkg.png", "art/v2/charPositionUI/level_label.png", "art/v2/charPositionUI/lframe.png", "art/v2/charPositionUI/lock.png", "art/v2/charPositionUI/mid_frame.png", "art/v2/charPositionUI/mine1.png", "art/v2/charPositionUI/skillHZ.png", "art/v2/charPositionUI/split2.png", "art/v2/charPositionUI/square_bkg.png", "art/v2/charPositionUI/type_1.png", "art/v2/charPositionUI/type_2.png", "art/v2/charPositionUI/type_3.png", "art/v2/charPositionUI/type_4.png", "art/v2/charPositionUI/type_5.png", "art/v2/charPositionUI/union_label.png", "art/v2/cheerUI/14.png", "art/v2/cheerUI/24.png", "art/v2/cheerUI/34.png", "art/v2/cheerUI/44.png", "art/v2/cheerUI/54.png", "art/v2/cheerUI/64.png", "art/v2/cheerUI/74.png", "art/v2/cheerUI/84.png", "art/v2/feishengUI/0.png", "art/v2/feishengUI/1.png", "art/v2/feishengUI/2.png", "art/v2/feishengUI/3.png", "art/v2/feishengUI/4.png", "art/v2/feishengUI/5.png", "art/v2/feishengUI/6.png", "art/v2/feishengUI/7.png", "art/v2/feishengUI/8.png", "art/v2/feishengUI/9.png", "art/v2/feishengUI/seal.png", "art/v2/introUI/close1.png", "art/v2/introUI/damage.png", "art/v2/introUI/defence.png", "art/v2/introUI/health.png", "art/v2/introUI/jp_no_open2.png", "art/v2/introUI/mana.png", "art/v2/introUI/yuanfen_label.png", "art/v2/namingUI/head_101.png", "art/v2/namingUI/head_102.png", "art/v2/namingUI/head_103.png", "art/v2/namingUI/head_104.png", "art/v2/namingUI/head_201.png", "art/v2/namingUI/head_202.png", "art/v2/namingUI/head_203.png", "art/v2/namingUI/head_204.png", "art/v2/pets/101.png", "art/v2/pets/102.png", "art/v2/pets/103.png", "art/v2/pets/104.png", "art/v2/pets/105.png", "art/v2/pets/201.png", "art/v2/pets/202.png", "art/v2/pets/203.png", "art/v2/pets/204.png", "art/v2/pets/205.png", "art/v2/pets/206.png", "art/v2/stoneCastUI/1.png", "art/v2/stoneCastUI/2.png", "art/v2/stoneCastUI/3.png", "art/v2/stoneCastUI/tl1.png", "art/v2/stoneCastUI/tl131.png", "art/v2/stoneCastUI/tl132.png", "art/v2/stoneCastUI/tl133.png", "art/v2/stoneCastUI/tl141.png", "art/v2/stoneCastUI/tl142.png", "art/v2/stoneCastUI/tl143.png", "art/v2/stoneCastUI/tl2.png", "art/v2/stoneCastUI/tl3.png", "art/v2/wakeUI/icon/301.png", "art/v2/wakeUI/icon/302.png", "art/v2/wakeUI/icon/303.png", "art/v2/wakeUI/icon/304.png", "art/v2/wakeUI/icon/305.png", "art/v2/wakeUI/icon/306.png", "art/v2/wakeUI/icon/307.png", "art/v2/wakeUI/icon/308.png", "art/v2/wakeUI/icon/309.png", "art/v2/wakeUI/icon/310.png", "art/v2/wakeUI/icon/311.png", "art/v2/wakeUI/icon/312.png", "art/v2/wakeUI/icon/313.png", "art/v2/wakeUI/icon/314.png", "art/v2/wakeUI/icon/315.png", "art/v2/worldBossUI/below_up_frame.png", "bonuses.css", "bonuses.js", "calculator.js", "calculator.zip", "contest.css", "contest.js", "drafts.js", "editor.html", "edits.js", "engine.js", "enrollment.js", "meta.json", "panel.css", "panel.js", "runtime/NOTICE.txt", "runtime/pyodide-lock.json", "runtime/pyodide.asm.js", "runtime/pyodide.asm.wasm", "runtime/pyodide.js", "runtime/python_stdlib.zip", "style.css", "workshop.css"]
const known = new Set([...core,...editor])
const marker = new URL('./.complete', scope).href
self.oninstall = event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName)
  await cache.addAll(core.map(path=>new Request(new URL(path,scope),{cache:'reload'})))
  // Preserve offline editing across versions even if the update starts on the homepage.
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && name !== cacheName && await caches.match(marker, {cacheName:name})) {
      await prepare(false)
      break
    }
  }
})())
self.onactivate = event => event.waitUntil((async () => {
  await self.clients.claim()
  for(const name of await caches.keys()) {
    if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
  }
})())

let preparing
async function notify(text) {
  for (const client of await self.clients.matchAll({includeUncontrolled:true})) {
    if (client.url.startsWith(scope)) client.postMessage({source:'summit',text})
  }
}
async function prepare(report = true) {
  const cache = await caches.open(cacheName)
  if (!(await cache.match(marker))) {
    const existing = new Set((await cache.keys()).map(req=>req.url))
    const queue = editor.map(path=>new URL(path,scope).href).filter(url=>!existing.has(url))
    const count = queue.length
    let done = 0
    async function load() {
      while(queue.length) {
        const url = queue.shift()
        await cache.add(new Request(url, {cache:'reload'}))
        if (report && ++done%20===0) await notify('准备离线资源　'+done+' / '+count)
      }
    }
    const results = await Promise.allSettled(Array.from({length:6},load))
    if (results.some(r=>r.status==='rejected')) throw Error('cache')
    await cache.put(marker, new Response('ready'))
  }
  if (report) await notify('离线编辑已就绪')
}
self.onmessage = event => {
  if(event.data !== 'prepare') return
  preparing ||= prepare().catch(()=>notify('离线资源未完整缓存，点击重试')).finally(()=>preparing=null)
  event.waitUntil(preparing)
}
self.onfetch = event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return
  const path = decodeURI(new URL(req.url).pathname.slice(new URL(scope).pathname.length)) || 'index.html'
  if (!known.has(path)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const url = new URL(path,scope)
    const cached = await cache.match(url)
    if (cached) return cached
    const res = await fetch(req)
    if (res.ok && !res.redirected) await cache.put(url,res.clone()).catch(()=>{})
    return res
  })())
}
