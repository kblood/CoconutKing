// Describes the synthesised sounds in numbers (nobody has to listen): node tools/hear.mjs <id>[,<id>] [--wasm=web/game.wasm]
import { readFileSync } from 'node:fs'
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')))
const { instance: { exports: e } } = await WebAssembly.instantiate(readFileSync(opt.wasm || 'web/game.wasm'), {})
const MAX = 32000 * 70, p = e.blood_alloc(MAX * 4, 16) >>> 0, n = e.blood_alloc(64, 16) >>> 0
for (const id of (process.argv[2] || '0').split(',').map(Number)) {
  const t = performance.now(); e.ck_sound(id, p, MAX, n, 4); const ms = performance.now() - t
  const len = new Uint32Array(e.memory.buffer, n, 1)[0], a = new Float32Array(e.memory.buffer, p, len)
  let peak = 0, sum = 0, cross = 0, bad = 0, jump = 0
  for (let i = 0; i < len; i++) { const v = a[i]; if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); sum += v * v; if (i) { if (a[i - 1] < 0 !== v < 0) cross++; jump = Math.max(jump, Math.abs(v - a[i - 1])) } }
  let bars = ''; for (let b = 0; b < 48; b++) { let m = 0; for (let i = b * len / 48 | 0; i < ((b + 1) * len / 48 | 0); i++) m = Math.max(m, Math.abs(a[i])); bars += ' .:-=+*#%@'[Math.min(9, m * 10 | 0)] }
  console.log(`sound ${id}: ${(len / 32000).toFixed(2)} s, built in ${ms.toFixed(0)} ms, peak ${peak.toFixed(2)}, loudness ${Math.sqrt(sum / len).toFixed(3)}, about ${(cross / 2 / (len / 32000)).toFixed(0)} Hz, start ${a[0]?.toFixed(3)} end ${a[len - 1]?.toFixed(3)}${bad ? ' BAD NUMBERS ' + bad : ''}\n  |${bars}|`)
}
