// Draws models to a PNG without a browser or a GPU, so a model can be looked at right after it is built.
// node tools/look.mjs <kind>[,<kind>...] [--lod=0] [--out=shots/look.png] [--wasm=web/game.wasm] [--size=420] [--yaw=35]
// Every kind gets a row: front, three quarters, side and back. Prints triangles, size and any trouble.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { dirname } from 'node:path'
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')))
const kinds = (process.argv[2] || '0').split(',').map(Number)
const { instance: { exports: e } } = await WebAssembly.instantiate(readFileSync(opt.wasm || 'web/game.wasm'), {})
const S = +(opt.size || 420), lod = +(opt.lod || 0), yaw0 = +(opt.yaw || 35)
const MV = 120000, MI = 360000
const vp = e.blood_alloc(MV * 24, 16) >>> 0, ip = e.blood_alloc(MI * 4, 16) >>> 0, np = e.blood_alloc(64, 16) >>> 0
export function build(kind, lod) {
  e.ck_model(kind, lod, vp, MV, ip, MI, np, 4)
  const [nv, ni] = new Uint32Array(e.memory.buffer, np, 2)
  if (nv > MV || ni > MI) throw Error(`kind ${kind}: too big, ${nv} vertices ${ni} indices`)
  return { nv, ni, f: new Float32Array(e.memory.buffer.slice(vp, vp + nv * 24)), u8: new Uint8Array(e.memory.buffer.slice(vp, vp + nv * 24)), idx: new Uint32Array(e.memory.buffer.slice(ip, ip + ni * 4)) }
}
const views = [0, yaw0, 90, 180], W = S * views.length, H = S * kinds.length
const img = new Uint8Array(W * H * 4), depth = new Float32Array(W * H).fill(-1e9)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = (y % S) / S; img[i] = 205 - k * 50; img[i + 1] = 225 - k * 40; img[i + 2] = 235 - k * 60; img[i + 3] = 255 }
kinds.forEach((kind, row) => {
  const m = build(kind, lod); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], bad = 0
  for (let i = 0; i < m.nv; i++) for (let k = 0; k < 3; k++) { const v = m.f[i * 6 + k]; if (!Number.isFinite(v)) bad++; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v) }
  for (const i of m.idx) if (i >= m.nv) bad++
  console.log(`kind ${kind} lod ${lod}: ${m.ni / 3} triangles, ${m.nv} vertices, x ${lo[0].toFixed(2)}..${hi[0].toFixed(2)} y ${lo[1].toFixed(2)}..${hi[1].toFixed(2)} z ${lo[2].toFixed(2)}..${hi[2].toFixed(2)}${bad ? `  BAD NUMBERS: ${bad}` : ''}`)
  if (!m.nv) return
  const c = lo.map((v, k) => (v + hi[k]) / 2), r = Math.hypot(...lo.map((v, k) => hi[k] - v)) / 2 || 1, scale = S * .47 / r
  views.forEach((deg, col) => {
    const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), tilt = .3, ct = Math.cos(tilt), st = Math.sin(tilt)
    const turn = (x, y, z) => { const x1 = x * ca - z * sa, z1 = x * sa + z * ca; return [x1, y * ct - z1 * st, y * st + z1 * ct] }
    const P = new Float32Array(m.nv * 3), L = new Float32Array(m.nv), light = [-.45, .75, .5], s8 = new Int8Array(m.u8.buffer)
    for (let i = 0; i < m.nv; i++) {
      const p = turn(m.f[i * 6] - c[0], m.f[i * 6 + 1] - c[1], m.f[i * 6 + 2] - c[2]); P[i * 3] = col * S + S / 2 + p[0] * scale; P[i * 3 + 1] = row * S + S / 2 - p[1] * scale; P[i * 3 + 2] = p[2]
      const n = turn(s8[i * 24 + 12] / 127, s8[i * 24 + 13] / 127, s8[i * 24 + 14] / 127), leaf = m.u8[i * 24 + 19] == 1
      let d = (n[0] * light[0] + n[1] * light[1] + n[2] * light[2]); if (leaf) d = Math.abs(d) * .7 + .3
      L[i] = (.38 + .75 * Math.max(0, d)) * (.35 + .65 * m.u8[i * 24 + 15] / 127) + (m.u8[i * 24 + 19] == 5 ? .6 : 0)
    }
    for (let t = 0; t < m.ni; t += 3) {
      const [A, B, C] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], ax = P[A * 3], ay = P[A * 3 + 1], bx = P[B * 3], by = P[B * 3 + 1], cx = P[C * 3], cy = P[C * 3 + 1]
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!area || !Number.isFinite(area)) continue
      const leaf = m.u8[A * 24 + 19] == 1; if (area > 0 && !leaf) continue // seen from behind: a hole shows a wrongly wound triangle
      const x0 = Math.max(col * S, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(col * S + S - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(row * S, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(row * S + S - 1, Math.ceil(Math.max(ay, by, cy)))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w1 = ((x + .5 - ax) * (cy - ay) - (y + .5 - ay) * (cx - ax)) / area, w2 = ((bx - ax) * (y + .5 - ay) - (by - ay) * (x + .5 - ax)) / area, w0 = 1 - w1 - w2; if (w0 < -.001 || w1 < -.001 || w2 < -.001) continue
        const z = P[A * 3 + 2] * w0 + P[B * 3 + 2] * w1 + P[C * 3 + 2] * w2, q = y * W + x; if (z <= depth[q]) continue; depth[q] = z
        const l = L[A] * w0 + L[B] * w1 + L[C] * w2
        for (let k = 0; k < 3; k++) img[q * 4 + k] = Math.min(255, l * (m.u8[A * 24 + 16 + k] * w0 + m.u8[B * 24 + 16 + k] * w1 + m.u8[C * 24 + 16 + k] * w2))
      }
    }
  })
})
const table = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = b => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }
const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b }
const raw = Buffer.alloc((W * 4 + 1) * H); for (let y = 0; y < H; y++) Buffer.from(img.buffer, y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1)
const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 6
const out = opt.out || 'shots/look.png'; mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); console.log(out)
