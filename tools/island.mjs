// Draws the island from above: node tools/island.mjs  -> shots/island.png (one pixel per metre, twice as large)
import { readFileSync } from 'node:fs'
import { png } from './png.mjs'
const { instance: { exports: e } } = await WebAssembly.instantiate(readFileSync('web/game.wasm'), {})
const N = 385, a = n => e.blood_alloc(n, 16) >>> 0, h = a(N * N * 4), s = a(N * N * 4), n = a(N * N * 4)
const t = performance.now(); e.ck_terrain(7, h, N * N, s, N * N, n, N * N); console.log('terrain', (performance.now() - t).toFixed(0), 'ms')
const H = new Float32Array(e.memory.buffer, h, N * N), S = new Uint8Array(e.memory.buffer, s, N * N * 4), Q = new Uint8Array(e.memory.buffer, n, N * N * 4)
const Z = 2, img = new Uint8Array(N * N * Z * Z * 4)
for (let y = 0; y < N * Z; y++) for (let x = 0; x < N * Z; x++) {
  const o = (y / Z | 0) * N + (x / Z | 0), hh = H[o]; let c = [80, 150, 60]
  const mixc = (d, k) => { c = c.map((v, i) => v + (d[i] - v) * k) }
  mixc([150, 145, 130], S[o * 4 + 2] / 255); mixc([235, 210, 150], S[o * 4] / 255); mixc([170, 120, 75], S[o * 4 + 1] / 255); mixc([60, 110, 90], S[o * 4 + 3] / 600)
  const l = .55 + .6 * ((1 - Q[o * 4] / 255) * .6 + (1 - Q[o * 4 + 1] / 255) * .6) * (Q[o * 4 + 2] / 255); c = c.map(v => v * l); if (hh < 0) c = hh < -3 ? [40, 110, 160] : [80, 180, 200]
  if (Math.abs(hh % 5) < .12 && hh > 0) c = c.map(v => v * .75)
  const q = (y * N * Z + x) * 4; img[q] = c[0]; img[q + 1] = c[1]; img[q + 2] = c[2]; img[q + 3] = 255
}
png('shots/island.png', N * Z, N * Z, img)
