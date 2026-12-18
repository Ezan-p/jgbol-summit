const sizes = {"calculator.zip": 119460, "runtime/pyodide.asm.wasm": 10105545, "runtime/pyodide-lock.json": 112205, "runtime/python_stdlib.zip": 2360737}
const progress = (stage, percent) => self.postMessage({progress:{stage, percent}})

// Only observe the boot requests in this dedicated worker. Pass chunks through
// to WebAssembly.instantiateStreaming without fetching or buffering a second copy.
function trackBootFiles(fetchFile) {
  const base = new URL('./', location.href)
  const total = Object.values(sizes).reduce((sum, size) => sum + size, 0)
  let loaded = 0, last = -1
  return async (input, options) => {
    const url = new URL(input.url || input, base).href
    if (!url.startsWith(base.href) || !Object.hasOwn(sizes, url.slice(base.href.length)))
      return fetchFile(input, options)
    try {
      const response = await fetchFile(input, options)
      if (!response.ok) throw Error('引擎文件加载失败')
      if (!response.body || typeof TransformStream === 'undefined') return response
      const stream = response.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
          controller.enqueue(chunk)
          loaded += chunk.byteLength
          const percent = Math.floor(loaded * 100 / total)
          if (percent === last) return
          last = percent
          if (percent < 100) progress('files', percent)
          else progress('init')
        }
      }))
      return new Response(stream, response)
    } catch (error) {
      // The runtime may handle a failed WASM fetch without rejecting its startup promise.
      self.postMessage({failed:true})
      throw error
    }
  }
}

async function boot() {
  importScripts('./runtime/pyodide.js')
  const original = self.fetch
  self.fetch = trackBootFiles(original.bind(self))
  try {
    const [py, archive] = await Promise.all([
      loadPyodide({indexURL: new URL('./runtime/', location.href).href}),
      fetch('./calculator.zip').then(r => r.arrayBuffer())
    ])
    progress('rules')
    py.unpackArchive(archive, 'zip')
    return py.runPython('from summit_calc.calculate import request\nrequest')
  } finally {
    self.fetch = original
  }
}
let ready
self.onmessage = async ({data:{id, action, payload}}) => {
  try {
    // Never interpolate a nickname or an imported document into Python code.
    const first = !ready
    const run = await (ready ||= boot())
    // Startup alone must never create a player or write a draft.
    if (action === 'warmup') return self.postMessage({id})
    if (first) progress('calculate')
    const result = JSON.parse(run(action, payload))
    self.postMessage({id, result, error:result.error})
  } catch (error) {
    console.error('战力引擎加载或计算失败', error)
    self.postMessage({id, failed:true})
  }
}
