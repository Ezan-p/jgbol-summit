// All previews run off the UI thread. A failed first load may be retried in place.
let worker, serial = 0
const requests = new Map()
function failed() {
  worker?.terminate()
  worker = null
  for (const {reject,timeout} of requests.values()) {
    clearTimeout(timeout)
    reject(Error('无法启动本地战力引擎。请检查网络与站点缓存后重试。'))
  }
  requests.clear()
}
export function evaluate(action, value) {
  if (!worker) {
    worker = new Worker(new URL('./calculator.js', import.meta.url))
    worker.onerror = worker.onmessageerror = failed
    worker.onmessage = ({data}) => {
      if (data.failed) return failed()
      const request = requests.get(data.id)
      if (!request) return
      requests.delete(data.id)
      clearTimeout(request.timeout)
      if (data.error) request.reject(Error(data.error))
      else request.resolve(data.result)
    }
  }
  const id = ++serial
  return new Promise((resolve, reject) => {
    requests.set(id, {resolve, reject, timeout:setTimeout(failed, 120000)})
    worker.postMessage({id, action, payload:JSON.stringify(value)})
  })
}
