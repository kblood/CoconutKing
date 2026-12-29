// Triangles of every model at its three levels of detail, and the length of every sound. node tools/count.mjs [wasm]
import { readFileSync } from 'node:fs'
import { start, KINDS } from '../web/core.js'
const core = await start(await WebAssembly.compile(readFileSync(process.argv[2] || 'web/game.wasm')))
const names = Object.fromEntries([...readFileSync(new URL('../game/src/kinds.blood', import.meta.url), 'utf8').matchAll(/const (\w+): u32 = (\d+)/g)].map(m => [m[2], m[1]]))
let bytes = 0, ms = 0
for (let k = 1; k < KINDS; k++) { if (!names[k]) continue; const row = []; for (let l = 0; l < 3; l++) { const t = performance.now(), m = core.model(k, l); ms += performance.now() - t; bytes += m.verts.length + m.idx.length * 4; row.push(m.idx.length / 3) } console.log(String(k).padStart(2), names[k].padEnd(15), row.map(n => String(n).padStart(6)).join('')) }
console.log((bytes / 1e6).toFixed(1), 'MB of models in', Math.round(ms), 'ms on one core')
if (process.argv[3]) for (let i = 0; i < 45; i++) { const t = performance.now(), s = core.sound(i); if (!s.length) continue; let p = 0, q = 0; for (const v of s) { p = Math.max(p, Math.abs(v)); q += v * v } console.log('sound', i, (s.length / 32000).toFixed(2) + ' s', 'peak', p.toFixed(2), 'rms', Math.sqrt(q / s.length).toFixed(3), Math.round(performance.now() - t) + ' ms') }
