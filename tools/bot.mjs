// A player without eyes: steers the real game through its real inputs. Used by tools/play.mjs.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { start, KINDS } from '../web/core.js'
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
export async function bot(wasm = 'web/game.wasm') {
  const core = await start(await WebAssembly.compile(readFileSync(wasm)))
  const f = '.lanes/terrain.bin', G = 385 * 385; let t
  if (existsSync(f)) { const b = readFileSync(f), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length); t = { heights: new Float32Array(ab, 0, G), splat: new Uint8Array(ab, G * 4, G * 4), shape: new Uint8Array(ab, G * 8, G * 4) } }
  else { t = core.terrain(); writeFileSync(f, Buffer.concat([Buffer.from(t.heights.buffer), Buffer.from(t.splat), Buffer.from(t.shape)])) }
  core.prepare(t); for (let k = 1; k < KINDS; k++) core.bounds(k, 1.2, 0, 2)
  core.init()
  const b = { core, t, s: null, log: [], look: 0, n: 0, x: 0, y: 0, jump: 0, throw: 0, use: 0, ms: 0, max: 0 }
  b.h = (x, z) => { const i = Math.round(x + 192), j = Math.round(z + 192); return t.heights[j * 385 + i] }
  b.step = (o = {}) => {
    const t0 = performance.now()
    b.s = core.frame([1 / 60, 1.78, o.x ?? 0, o.y ?? 0, o.look ?? 0, o.lookY ?? 0, o.jump ? 1 : 0, o.throw ? 1 : 0, o.use ? 1 : 0, 1.05, 45, 2048, 1])
    const d = performance.now() - t0; b.ms += d; b.max = Math.max(b.max, d); b.n++
    for (const e of core.events()) if (e.id !== 1) { b.log.push([+(b.n / 60).toFixed(1), ['', 'sound', 'say', 'toast', 'found', 'hurt', 'wipe', 'end', 'save'][e.id], e.a, e.b]); b.onEvent?.(e) }
    return b.s
  }
  b.wait = (sec, o) => { for (let i = 0; i < sec * 60; i++) b.step(o) }
  b.face = (x, z) => { for (let i = 0; i < 60; i++) { const [px, , pz] = b.s.hero, d = wrap(Math.atan2(x - px, z - pz) - b.s.camYaw); if (Math.abs(d) < .01) break; b.step({ look: -d * .5 }) } }
  b.dist = (x, z) => Math.hypot(b.s.hero[0] - x, b.s.hero[2] - z)
  // Runs to a point; hops when stuck. Returns whether it got there.
  b.go = (x, z, { near = .8, max = 40, speed = 1, jumpAt } = {}) => {
    let stuck = 0, side = 0, lastX = 0, lastZ = 0
    for (let i = 0; i < max * 60; i++) {
      const [px, , pz] = b.s.hero, d = Math.hypot(x - px, z - pz); if (d < near) return true
      const a = wrap(Math.atan2(x - px, z - pz) - b.s.camYaw + (side > 0 ? 1.1 : 0))
      if (i % 20 === 0) { if (Math.hypot(px - lastX, pz - lastZ) < .5) stuck++; else stuck = 0; lastX = px; lastZ = pz; if (stuck > 2) { side = 40; stuck = 0 } }
      side--
      b.step({ y: Math.cos(a) * speed, x: -Math.sin(a) * speed, look: -a * .06, jump: (stuck > 0 && i % 30 < 12) || jumpAt?.(px, pz) })
      if (b.stop?.()) return false
    }
    return false
  }
  b.at = () => [...b.s.hero].map(v => +v.toFixed(2)).join(' ')
  return b
}
