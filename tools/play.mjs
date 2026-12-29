// Plays parts of the game without a picture and says what happened: node tools/play.mjs [walk|ape|dig|sun|water|moon|gate|all]
import { bot } from './bot.mjs'
const what = process.argv[2] || 'walk', b = await bot(); let bad = 0
const ok = (c, text) => { console.log((c ? 'ok   ' : 'FAIL ') + text); if (!c) bad++ }
const put = (x, z, y, extra = {}) => { const s = b.core.save(); s[1] = x; s[2] = y ?? b.h(x, z); s[3] = z; Object.assign(s, extra); b.core.load(s); b.wait(.3) }
const T = {
  walk() {
    const y0 = b.s.hero[1]; let top = 0; b.step({ jump: 1 }); for (let i = 0; i < 60; i++) { b.step({ jump: i < 20 }); top = Math.max(top, b.s.hero[1] - y0) }
    ok(top > 1.2 && top < 2.6, `jump ${top.toFixed(2)} m, back on ground ${(b.s.hero[1] - y0).toFixed(2)}`)
    for (const [x, z] of [[0, 122], [-7, 92], [5, 60], [0, 20], [0, -10]]) ok(b.go(x, z, { near: 2 }), `trail ${x},${z}: at ${b.at()} hearts ${b.s.hearts} nuts ${b.s.nuts} t ${(b.n / 60).toFixed(0)}`)
    ok(b.s.nuts > 0, 'picked up coconuts: ' + b.s.nuts)
  },
}
const more = await import('./play_more.mjs').catch(e => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e }); more?.add(T, b, ok, put)
for (const k of what === 'all' ? Object.keys(T) : [what]) { console.log('--', k); b.core.init(); b.look = b.n = b.log.length = 0; b.wait(.5); ok(b.s.phase === 0, 'title'); b.core.begin(); b.wait(.5); ok(b.s.phase === 1, 'playing, hero at ' + b.at()); T[k]() }
console.log('events', JSON.stringify(b.log.slice(-24))); console.log(`${b.n} frames, ${(b.ms / b.n).toFixed(2)} ms each, worst ${b.max.toFixed(1)}; ${b.s.insts} drawn, ${b.s.batches}+${b.s.shadows} batches, ${b.core.statics} standing`)
process.exit(bad ? 1 : 0)
