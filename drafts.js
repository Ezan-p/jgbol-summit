// Never persist a registration code. Each row contains a complete, immutable
// result for fast reloads, along with the revision that was last displayed.
const dbName = 'summit:' + new URL('.', location.href).pathname
const key = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
const now = () => Date.now() / 1000
const stale = '阵容记录已变化，请从「我的阵容」重新打开。'
const storageError = '无法保存到本机。请检查浏览器的站点存储权限及剩余空间。'
let ready

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('drafts', {keyPath:'entry.id'})
    req.onerror = () => reject(Error(storageError))
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => { db.close(); ready = null }
      resolve(db)
    }
  })
}

// Keep read, revision check and write in the same transaction across tabs.
// Do CPU and network work outside this transaction.
async function access(mode, read, handle) {
  const db = await (ready ||= openDB())
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', mode)
    const store = tx.objectStore('drafts')
    let value, error
    tx.oncomplete = () => resolve(value)
    tx.onabort = () => reject(error || Error(storageError))
    const req = read(store)
    req.onsuccess = () => {
      try { value = handle(req.result, store) }
      catch (err) { error = err; tx.abort() }
    }
  })
}

// Separate database, so old editor tabs and draft exports never see the identity.
// Serialize first use across tabs in one IndexedDB read/write transaction.
export function signupIdentity({origin,event}) {
  return new Promise((resolve,reject)=>{
    const failed=()=>reject(Error('无法保存报名身份，请允许浏览器存储并重试。'))
    const open=indexedDB.open(dbName+':signup',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('identities')
    open.onerror=failed
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('identities','readwrite')
      const store=tx.objectStore('identities')
      const id=JSON.stringify([origin,event])
      const req=store.get(id)
      let identity
      tx.oncomplete=()=>{db.close(); resolve(identity)}
      tx.onabort=()=>{db.close(); failed()}
      req.onsuccess=()=>{
        identity=req.result
        if(identity===undefined){
          identity=key()+key()
          store.add(identity,id)
        }else if(!/^[0-9a-f]{64}$/.test(identity))tx.abort()
      }
    }
  })
}

export function showFailure(error) {
  const box = document.querySelector('#loading')
  box.hidden = false
  box.textContent = '阵容工坊暂时无法载入。' + error.message
  const retry = document.createElement('button')
  retry.textContent = '重新加载'
  retry.onclick = () => location.reload()
  box.append(retry)
}

function engineProgress(notice) {
  const stages = {
    files:'正在读取战力引擎文件',
    init:'正在初始化战力引擎',
    rules:'正在载入战力规则',
    calculate:'正在计算阵容战力'
  }
  notice.classList.add('engine-progress')
  notice.innerHTML = '<span role="status"></span><b></b><progress max="100" aria-label="战力引擎加载进度"></progress>'
  const [label, detail, bar] = notice.children
  return ({stage, percent}) => {
    if (label.textContent !== stages[stage]) label.textContent = stages[stage]
    if (percent != null) {
      detail.textContent = percent + '%'
      bar.value = percent
    } else {
      const steps = Object.keys(stages)
      detail.textContent = (steps.indexOf(stage) + 1) + ' / ' + steps.length
      bar.removeAttribute('value')
    }
  }
}

async function calculate(action, value) {
  // A player can enter before warmup finishes, or use an online-only browser.
  const {evaluate, engineReady} = await import('./engine.js')
  const initialized = engineReady()
  const notice = document.createElement('div')
  notice.className = 'calculating'
  let update, timer
  if (!initialized) {
    update = engineProgress(notice)
    update({stage:'files'})
  } else {
    notice.setAttribute('role','status')
    notice.textContent = '正在复算战力…'
  }
  const submit = action === 'new' && document.querySelector('#signup button[type=submit]')
  if (submit && !initialized) submit.after(notice)
  else timer = setTimeout(() => (document.querySelector('dialog[open]') || document.body).append(notice), 350)
  try {
    const next = await evaluate(action, value, update)
    if (!next?.summary?.name?.trim() || !next.summary.lineup_style?.trim())
      throw Error('请填写玩家昵称和阵容流派。')
    return next
  } finally {
    clearTimeout(timer)
    notice.remove()
  }
}

function verify(result, ref) {
  if (!result || result.entry.revision !== ref.revision) throw Error(stale)
  return result
}

async function storeDraft(next, previous) {
  const id = previous?.id || key()
  next.entry = {...next.summary, id, revision: (previous?.revision || 0) + 1, updated: now(), submitted: null}
  delete next.summary
  return access('readwrite', s => s.get(id), (existing, s) => {
    if (previous && verify(existing, previous).entry.submitted) throw Error('已参赛的阵容不可修改。')
    if (previous) s.put(next)
    else s.add(next)
    return next
  })
}

// A submission advances the local revision once to invalidate other open
// editors. Its server receipt always refers to the submitted revision.
export const requestId = row => row.id + '_r' + (row.revision - (row.submitted ? 1 : 0))
export const reviews = {pending:'待复核', approved:'已通过', rejected:'已退回', removed:'已移除'}
export const reviewLabel = row => reviews[row.review] || '已参赛'

export async function competitionEntries(rows) {
  const results = await Promise.all(rows.map(r => api('load', r)))
  return results.map(({entry, npc}) => {
    if (entry.submitted) throw Error('阵容已提交，请刷新列表。')
    return {id: requestId(entry), npc, power:entry.power}
  })
}

// Recovery after an interrupted response uses the server receipts, never a
// local guess about quota. A more recent draft must not be locked in error.
export function reconcile(event, receipts) {
  return access('readwrite', s => s.getAll(), (all, s) => {
    for (const item of all) {
      const row = item.entry
      if (row.submitted && row.event !== event) continue
      const receipt = receipts.find(r => r.id === requestId(row))
      if (!receipt) continue
      if (!row.submitted) {
        Object.assign(row, {event, submitted:receipt.submitted, slot:receipt.slot})
        row.revision++
      } else if (!receipt.review || receipt.review === row.review || row.review==='removed' ||
                 (row.review!=='pending' && receipt.review!=='removed')) continue
      if (receipt.review) row.review = receipt.review
      s.put(item)
    }
    return all.map(item => item.entry)
  })
}

export async function api(path, value) {
  switch (path) {
    case 'meta': {
      const response = await fetch('./meta.json')
      if (!response.ok) throw Error('请联网后重新加载游戏配表。')
      return response.json()
    }
    case 'list':
      return access('readonly', s => s.getAll(), all =>
        all.map(item => item.entry).sort((a,b) => b.updated - a.updated))
    case 'new':
      return storeDraft(await calculate('new',value))
    case 'load':
      return access('readonly', s => s.get(value.id), r => verify(r, value))
    case 'save':
      return storeDraft(await calculate('preview',value.npc),value.entry)
    case 'clone':
      return storeDraft(await calculate('preview',value))
    case 'remove':
      return access('readwrite', s => s.get(value.id), (draft,s) => {
        if (verify(draft,value).entry.submitted) throw Error('已参赛的记录不可删除。')
        s.delete(value.id)
      })
    default: throw Error('不支持的阵容操作')
  }
}
