// Feeds every monkey for every treasure and simply runs after it: it must lead there on ground the hero can walk.
// node tools/follow.mjs            all of them, on several cores
// node tools/follow.mjs 7 4        one monkey, one treasure, with its way
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
const T = [[-17, 146], [62.5, 85.5], [-121, 13], [-91, -45], [-62, -80], [-12, -104], [125, 24], [31, 34], [-38, 104], [58, -66], [-30, 34], [45.5, -92]], APES = 14, me = fileURLToPath(import.meta.url)
const [a, t] = process.argv.slice(2)
if (process.send || a) {
  const { bot } = await import('./bot.mjs'), b = await bot(), out = b.core.alloc(20)
  const ape = (i, beg = 0) => { b.core.e.ck_ape(b.core.g, 1, i, beg, out, 5); b.core.look(); return b.core.f32.slice(out >> 2, (out >> 2) + 5) }
  const one = (i, t, talk) => {
    b.core.init(); b.log.length = 0; b.wait(.1); b.core.begin(); b.wait(.1); const m0 = ape(i), s = b.core.save()
    // On the ground beside it, with every other treasure found already.
    let at; for (let r = 1; !at && r < 4; r += .5) for (let k = 0; k < 12 && !at; k++) { const x = m0[0] + r * Math.sin(k / 2), z = m0[2] + r * Math.cos(k / 2); if (Math.abs(b.h(x, z) - b.h(m0[0], m0[2])) < .5) { s[1] = x; s[2] = b.h(x, z); s[3] = z; s[6] = 3; s[7] = 4095 & ~(1 << t); b.core.load(s); b.wait(.2); if (Math.hypot(b.s.hero[0] - x, b.s.hero[2] - z) < .7) at = [x, z] } }
    if (!at) return 'nowhere to stand'; ape(i, 1); b.wait(.3)
    if (b.s.prompt !== 3) return 'no prompt'
    const t0 = performance.now(); b.step({ use: 1 }); const ms = performance.now() - t0; b.step(); let m = ape(i); if (talk) console.log('start', at, 'monkey', [...m].map(v => v.toFixed(2)).join(' ')); if (m[3] === 6) return 'dances'
    let i0 = b.n, stuck = 0, trail = [], walk = 0, last = [...b.s.hero], ok = false
    while (b.n - i0 < 150 * 60) {
      m = ape(i); if (m[3] === 5) { ok = true; break } if (talk && (b.n - i0) % 60 < 8) console.log(((b.n - i0) / 60).toFixed(0), 'hero', b.at(), 'monkey', [...m.slice(0, 3)].map(v => v.toFixed(1)).join(' '))
      trail.push([m[0], m[2]]); if (stuck > 6 && !walk) { // Against a wall: go where the monkey went, as anybody would.
        walk = 1; let best = 1e9, from = 0; trail.forEach(([x, z], n) => { const d = b.dist(x, z); if (d <= best) { best = d; from = n } }); trail.splice(0, from) }
      if (walk) { while (trail.length > 1 && b.dist(...trail[0]) < .8) trail.shift(); if (trail.length < 3) walk = stuck = 0 }
      const [gx, gz] = walk ? trail[0] : [m[0], m[2]]
      for (let k = 0; k < 8; k++) b.go(gx, gz, { near: walk ? .6 : 1.6, max: .017, jumpAt: () => stuck > 2 && (b.n % 40) < 15 }); if (Math.hypot(b.s.hero[0] - m[0], b.s.hero[2] - m[2]) < 1.8) b.step()
      if ((b.n - i0) % 5 === 0) { stuck = Math.hypot(b.s.hero[0] - last[0], b.s.hero[2] - last[2]) < .15 ? stuck + 1 : 0; last = [...b.s.hero] }
    }
    if (!ok) return `lost at ${b.at()}, monkey ${[...m.slice(0, 3)].map(v => v.toFixed(1)).join(' ')}`
    b.wait(1); b.go(...T[t], { near: 1.3, max: 6 }); b.step({ use: 1 }); b.wait(1.6); return b.s.found >> t & 1 ? [(b.n - i0) / 60, ms, b.core.e.memory.buffer.byteLength] : 'arrived, but could not dig at ' + b.at()
  }
  if (a) { console.log(one(+a, +t, true)); process.exit() }
  process.on('message', ([i, t]) => { let r; try { r = one(i, t) } catch (e) { r = 'error ' + e.message } process.send([i, t, r]) }); process.send('ready')
} else {
  const jobs = []; for (let i = 0; i < APES; i++) for (let t = 0; t < T.length; t++) jobs.push([i, t]); const N = Math.max(2, Math.min(8, availableParallelism() >> 1)), res = [], total = jobs.length
  await Promise.all([...Array(N)].map(() => new Promise(done => { const c = fork(me); const next = () => { const j = jobs.pop(); if (j) c.send(j); else { c.kill(); done() } }; c.on('message', m => { if (m !== 'ready') res.push(m); next() }); c.on('exit', done) })))
  const good = res.filter(r => Array.isArray(r[2])), none = res.filter(r => r[2] === 'dances'), bad = res.filter(r => !Array.isArray(r[2]) && r[2] !== 'dances').sort((x, y) => x[0] - y[0] || x[1] - y[1])
  console.log(`${good.length} of ${total} led to the treasure, longest ${Math.max(...good.map(r => r[2][0])).toFixed(0)} s; looking for the way took up to ${Math.max(...good.map(r => r[2][1])).toFixed(0)} ms, memory ${Math.max(...good.map(r => r[2][2])) >> 20} MB`)
  console.log('no way on foot, the monkey dances instead:', none.map(r => r[0] + '>' + r[1]).join(' ') || 'none'); for (const [i, t, r] of bad) console.log(`FAIL monkey ${i} to treasure ${t}: ${r}`)
  process.exit(bad.length || res.length < total ? 1 : 0)
}
