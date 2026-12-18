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

export function showFailure(error) {
  const box = document.querySelector('#loading')
  box.hidden = false
  box.textContent = '阵容工坊暂时无法载入。' + error.message
  const retry = document.createElement('button')
  retry.textContent = '重新加载'
  retry.onclick = () => location.reload()
  box.append(retry)
}

let initialized = false
async function calculate(action, value) {
  // Lazy initialization keeps the landing form and saved snapshots usable
  // while the engine itself is still uncached.
  const notice = document.createElement('div')
  notice.className = 'calculating'
  notice.setAttribute('role','status')
  notice.textContent = initialized ? '正在复算战力…' : '首次加载本地战力引擎，请稍候…'
  const timer = setTimeout(() => (document.querySelector('dialog[open]') || document.body).append(notice), 350)
  try {
    const {evaluate} = await import('./engine.js')
    const next = await evaluate(action, value)
    initialized = true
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
export const reviews = {pending:'待复核', approved:'已通过', rejected:'已退回'}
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
      if (row.submitted && (row.event !== event || row.review !== 'pending')) continue
      const receipt = receipts.find(r => r.id === requestId(row))
      if (!receipt) continue
      if (!row.submitted) {
        Object.assign(row, {event, submitted:receipt.submitted, slot:receipt.slot})
        row.revision++
      } else if (!receipt.review || receipt.review === row.review) continue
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
