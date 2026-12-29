// Loads the wasm, builds the terrain and the garden, and offers them to other tools. Run alone it counts what stands on the island.
import { readFileSync } from 'node:fs'
export async function world(wasm = 'web/game.wasm') {
  const { instance: { exports: e } } = await WebAssembly.instantiate(readFileSync(wasm), {}), N = 385, G = N * N, a = n => e.blood_alloc(n, 16) >>> 0
  const w = { e, a, N, G, h: a(G * 4), s: a(G * 4), n: a(G * 4), max: 30000 }; w.inst = a(w.max * 32); w.cells = a(577 * 4)
  let t = performance.now(); e.ck_terrain(7, w.h, G, w.s, G, w.n, G); w.tTerrain = performance.now() - t
  t = performance.now(); w.count = e.ck_place(7, w.h, G, w.s, G, w.inst, w.max, w.cells, 577) >>> 0; w.tPlace = performance.now() - t
  return w
}
if (process.argv[1].endsWith('world.mjs')) {
  const w = await world(), k = {}, u = new Uint32Array(w.e.memory.buffer, w.inst, w.count * 8); for (let i = 0; i < w.count; i++) k[u[i * 8 + 6]] = (k[u[i * 8 + 6]] || 0) + 1
  console.log(`terrain ${w.tTerrain.toFixed(0)} ms, garden ${w.tPlace.toFixed(0)} ms, ${w.count} things`, JSON.stringify(k))
}
