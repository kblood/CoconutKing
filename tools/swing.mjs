// How forgiving are the lianas? Tries the ravine many times, starting at different moments: node tools/swing.mjs [tries]
import { bot } from './bot.mjs'
let bad = 0; const b = await bot(), tries = +process.argv[2] || 24; b.wait(.5); b.core.begin(); b.wait(.5); const east = () => -(Math.PI / 2 - b.s.camYaw) * .2
const put = x => { const s = b.core.save(); s[1] = x; s[2] = 12; s[3] = -30; s[4] = 3; b.core.load(s); b.wait(.3) }
const legs = [[66, 70.2, 80.8, 81.6], [82.6, 84, 91.3, 92.1], [92.8, 94.5, 103.9, 106.6]]
for (const early of [2.2, 1.4, .6]) for (const [n, [x0, edge, target, land]] of legs.entries()) {
  let good = 0, missed = 0; const at = []
  for (let k = 0; k < tries; k++) {
    put(x0); b.face(110, -30); b.wait(k * .23)
    for (let i = 0; i < 200 && b.s.act !== 1; i++) b.step({ y: 1, look: east(), jump: b.s.hero[0] > edge })
    if (b.s.act !== 1) { missed++; b.wait(4); continue }
    let far = -99, i = 0
    for (; i < 900 && b.s.act === 1; i++) { const x = b.s.hero[0], back = x < far - .02; far = Math.max(far, x); b.step({ y: 1, look: east(), jump: x > target - early || (back && x > target - 5) }); if (back) far = -99 }
    const from = b.s.hero[0]; for (let j = 0; j < 80; j++) b.step({ y: b.s.hero[0] < land ? 1 : -.3, look: east() })
    if (b.s.hero[1] > 11.5) good++; else at.push(from.toFixed(1)); b.wait(4)
  }
  console.log(`let go ${early} m before: gap ${n + 1}: ${good} of ${tries} across, ${missed} missed the liana${at.length ? ', fell after letting go at ' + at.join(' ') : ''}`); bad += tries - good
}
process.exit(bad ? 1 : 0)
