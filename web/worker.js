// Builds models, the island and sounds away from the page, each worker with its own copy of the Blood program.
import { start } from './core.js'
let core
onmessage = async ({ data }) => {
  try {
    if (data.module) { core = await start(data.module); postMessage({ ready: true }); return }
    const { job, id, a, b } = data
    if (job === 'model') { const m = core.model(a, b); postMessage({ id, value: m }, [m.verts.buffer, m.idx.buffer]) }
    else if (job === 'terrain') { const t = core.terrain(); postMessage({ id, value: t }, [t.heights.buffer, t.splat.buffer, t.shape.buffer]) }
    else if (job === 'sound') { const s = core.sound(a); postMessage({ id, value: s }, [s.buffer]) }
  } catch (err) { postMessage({ id: data.id ?? -1, error: String(err?.message || err) }) }
}
