importScripts('./runtime/pyodide.js')
async function boot() {
  const [py, archive] = await Promise.all([
    loadPyodide({indexURL: new URL('./runtime/', location.href).href}),
    fetch('./calculator.zip').then(r => {
      if (!r.ok) throw Error('缺少战力规则文件')
      return r.arrayBuffer()
    })
  ])
  py.unpackArchive(archive, 'zip')
  return py.runPython('from summit_calc.calculate import request\nrequest')
}
const ready = boot()
self.onmessage = async ({data:{id, action, payload}}) => {
  try {
    // Never interpolate a nickname or an imported document into Python code.
    const run = await ready
    const result = JSON.parse(run(action, payload))
    self.postMessage({id, result, error:result.error})
  } catch (error) {
    console.error('战力引擎加载或计算失败', error)
    self.postMessage({id, failed:true})
  }
}
