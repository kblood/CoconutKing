// A few workers that share a queue of jobs. Where workers are not allowed, the page does the work itself, a little at a time.
import { start } from './core.js'
export async function hire(module) {
  const count = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1)), queue = [], waiting = new Map(), idle = []; let next = 1, workers = []
  const feed = () => { while (queue.length && idle.length) { const w = idle.pop(), q = queue.shift(); w.busy = q.id; waiting.set(q.id, q); w.postMessage(q.message) } }
  try {
    workers = await Promise.all(Array.from({ length: count }, () => new Promise((ok, no) => {
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), late = setTimeout(() => no(new Error('worker silent')), 8000); w.onerror = e => { clearTimeout(late); no(new Error(e.message || 'worker')) }
      w.onmessage = ({ data }) => { if (data.ready) { clearTimeout(late); ok(w); return } const q = waiting.get(data.id); waiting.delete(data.id); idle.push(w); if (q) data.error ? q.no(new Error(data.error)) : q.ok(data.value); else if (data.error) no(new Error(data.error)); feed() }
      w.postMessage({ module })
    })))
  } catch (err) { console.warn('no workers, building on the page:', err.message); for (const w of workers) w.terminate?.(); workers = [] }
  if (!workers.length) {
    const core = await start(module); let last = performance.now()
    return { size: 1, async do(job, a, b) { if (performance.now() - last > 40) { await new Promise(r => setTimeout(r)); last = performance.now() } return job === 'model' ? core.model(a, b) : job === 'terrain' ? core.terrain() : core.sound(a) }, leave() {} }
  }
  idle.push(...workers)
  return { size: count, do: (job, a, b) => new Promise((ok, no) => { const id = next++; queue.push({ id, ok, no, message: { job, id, a, b } }); feed() }), leave() { for (const w of workers) w.terminate() } }
}
