// The monkeys, the treasures and the three temples, played by the robot.
export function add(T, b, ok, put) {
  const tr = [[-17, 146], [62.5, 85.5], [-121, 13], [-91, -45], [-62, -80], [-12, -104], [125, 24], [31, 34], [-38, 104], [58, -66], [-30, 34], [45.5, -92]]
  const all3 = { 4: 3, 5: 9, 6: 5 }
  const tap = k => { b.step({ [k]: 1 }); b.step({ [k]: 1 }); b.step() }
  T.ape = () => {
    put(6.5, 90, undefined, all3); b.face(6.5, 84); b.wait(.2)
    ok(b.s.aimOn === 1, 'aims at a monkey'); let n = 0
    for (let i = 0; i < 6 && !b.log.some(l => l[1] === 'say' && l[2] === 4 && l[3] === 0); i++) { b.face(6.5, 84); tap('throw'); b.wait(1); n++ }
    ok(b.log.some(l => l[1] === 'say' && l[2] === 4), `monkey dizzy after ${n} throws, hearts ${b.s.hearts}`)
    b.wait(2); b.go(6.5, 86.2, { near: .6, max: 4 }); for (let i = 0; i < 12 && b.s.prompt !== 3; i++) b.wait(.4)
    ok(b.s.prompt === 3, 'prompt feed: ' + b.s.prompt); const before = b.s.shown; tap('use'); b.wait(.2)
    ok(b.s.shown !== before, `fed, shows treasure bits ${b.s.shown}`)
    const goal = Math.log2(b.s.shown - before)
    ok(b.go(...tr[goal], { near: 1.4, max: 60 }), `reached treasure ${goal} at ${b.at()}`); b.wait(3)
    ok(b.log.some(l => l[1] === 'say' && l[2] === 4 && l[3] === 2), 'the monkey got there and points')
    tap('use'); b.wait(2); ok(b.s.found === 1 << goal, 'found ' + b.s.found)
  }
  T.dig = () => { for (let i = 0; i < 12; i++) { put(tr[i][0] - 3, tr[i][1] + 2); const y = b.s.hero[1]; const there = b.go(...tr[i], { near: 1.3, max: 8 }); const p = b.s.prompt; tap('use'); b.wait(1.6); ok((b.s.found >> i) & 1, `treasure ${i} ground ${y.toFixed(1)} there ${there} prompt ${p} at ${b.at()}`) } }
  T.sun = () => {
    put(34, -56, undefined, all3); b.wait(1); const hurt = () => b.log.filter(l => l[1] === 'hurt').length
    b.go(34, -64.5, { near: .5 })
    for (const z of [-68, -71, -74]) b.go(34, z, { near: .5 }); ok(hurt() === 0, `past the plates in the middle, hurt ${hurt()}`)
    b.go(35.5, -71, { near: .4 }); b.wait(1.2); ok(hurt() === 1, `standing on a plate hurts: ${hurt()}`); b.wait(2)
    b.go(34, -75.2, { near: .3 })
    for (let r = 0; r < 3; r++) { const z = -77.3 - r * 3.1, up = () => { const t = (b.s.time / 2.7 + r * .33) % 1; return t }; while (!(up() > .99 || up() < .05)) b.step(); b.go(34, z - 1.75, { near: .25 }) }
    ok(hurt() === 1, `through the spikes in time, hurt ${hurt()} at ${b.at()}`)
    ok(b.go(34, -96, { near: .8, max: 8 }), 'over the loose tiles: ' + b.at())
    b.go(34, -106.2, { near: .5, max: 6 }); b.wait(.2); ok(b.s.prompt === 4, 'prompt take ' + b.s.prompt); tap('use'); b.wait(.2); ok((b.s.idols & 3) === 1, 'has the Sun idol')
    b.wait(1.2); const wipes = () => b.log.filter(l => l[1] === 'wipe').length, n = wipes(); const home = b.go(34, -55, { near: 1.5, max: 14 }); b.wait(3); ok(home && wipes() === n, `outran the boulder: ${b.at()} wipes ${wipes() - n} ball ${b.s.ball}`)
    // And someone who does not run is caught and comes back whole.
  }
  T.caught = () => { put(34, -104, undefined, all3); b.wait(1); b.go(34, -106.2, { near: .5 }); tap('use'); b.wait(12); ok(b.s.phase === 1 && b.s.ball === 3 && b.dist(34, -56) < 3, `caught by the boulder, back at ${b.at()} hearts ${b.s.hearts}`) }
  T.water = () => {
    put(-72, -50, 5, all3); b.wait(1); ok(b.s.act === 2, 'swims in the pond, y ' + b.s.hero[1].toFixed(2))
    for (let i = 0; i < 360; i++) b.step({ y: 1, look: -Math.atan2(Math.sin(Math.PI - b.s.camYaw), Math.cos(Math.PI - b.s.camYaw)) * .2 }); ok(b.s.hero[2] > -62, 'the closed waterfall holds: ' + b.at()); ok(b.log.some(l => l[1] === 'say' && l[2] === 2 && l[3] === 13), 'and the hero says what to do'); ok(b.log.filter(l => l[1] === 'say' && l[3] === 13).length === 1, 'once')
    const spots = [[-81.6, -58.4], [-62.2, -58.4], [-93, -56]]
    for (const [x, z] of spots) { put(x + (x < -90 ? 6 : 0), z + 11, undefined, { 5: 9, 4: 3 }); for (let i = 0; i < 8; i++) { const f = b.s.fed; b.face(x, z); tap('throw'); b.wait(1.1); if (b.s.fed !== f) break } console.log('  fed', b.s.fed, 'from', b.at()) }
    ok(b.s.fed === 7, 'three mouths fed: ' + b.s.fed); b.wait(3); ok(b.s.fallOpen === 1, 'waterfall open')
    put(-72, -50, 5); b.go(-72, -60, { near: .7, max: 6 }); b.go(-72, -70.5, { near: .8, max: 8 }); console.log('  inside at', b.at()); b.wait(.2); ok(b.s.prompt === 4, 'prompt take ' + b.s.prompt); tap('use'); ok(((b.s.idols >> 2) & 3) === 1, 'has the Water idol')
  }
  T.moon = () => {
    put(66, -30, 12, all3); b.face(110, -30); let swings = 0
    const east = () => -(Math.PI / 2 - b.s.camYaw) * .2
    for (const [edge, target] of [[70.2, 80.8], [84, 91.3], [94.5, 103.9]]) {
      const x0 = b.s.hero[0]
      for (let i = 0; i < 400 && b.s.act !== 1 && b.s.phase === 1; i++) b.step({ y: 1, look: east(), jump: b.s.hero[0] > edge })
      if (b.s.act !== 1) { ok(false, `no vine at ${edge}: ${b.at()} act ${b.s.act}`); return }
      swings++; const from = b.at(); let far = -99
      for (let i = 0; i < 600 && b.s.act === 1; i++) { const x = b.s.hero[0]; const turned = x < far - .02; far = Math.max(far, x); b.step({ y: 1, look: east(), jump: x > target - 2.2 || (turned && x > target - 5) }); if (turned) far = -99 }
      for (let i = 0; i < 70 && !(i > 10 && b.s.hero[1] < 12.4 && Math.abs(b.s.hero[1] - b.lastY) < .001); i++) { b.lastY = b.s.hero[1]; b.step({ y: b.s.hero[0] < target + .8 ? 1 : -.3, look: east() }) }
      ok(b.s.hero[1] > 11.5, `swing ${swings} from ${x0.toFixed(1)}, caught at ${from}, landed ${b.at()}`); if (b.s.hero[1] < 11.5) return
    }
    b.go(113.8, -30, { near: .6, max: 8 }); b.wait(.2); ok(b.s.prompt === 4, 'prompt take ' + b.s.prompt); tap('use'); b.wait(4); ok(b.s.bridge === 1, 'the bridge unrolled')
    b.go(107, -25.4, { near: .6 }); ok(b.go(70, -25.4, { near: 1, max: 12 }), 'back over the bridge ' + b.at())
  }
  T.gate = () => {
    put(0, -14, 9, { ...all3, 9: 1 + 4 + 16, 10: 7 }); b.wait(.5); b.go(0, -25.5, { near: .6 }); ok(b.go(0, -33, { near: .5, max: 3 }) === false, 'the gate is shut: ' + b.at())
    b.go(0, -23.5, { near: .6 }); b.wait(.2); ok(b.s.prompt === 8, 'prompt place ' + b.s.prompt); tap('use'); b.wait(6); ok(b.s.gate === 1, 'gate open ' + b.s.gate)
    ok(b.go(0, -49, { near: 1, max: 12 }), 'through the mouth: ' + b.at()); b.wait(.5); ok(b.s.phase === 3, 'party'); b.wait(10); ok(b.log.some(l => l[1] === 'end'), 'the end card')
  }
  // A coconut thrown at a banana tree's trunk knocks its bunch down; the bunch can be picked up, and the tree grows a new one after 90 s.
  T.tree = () => {
    const out = b.core.alloc(40), tree = k => { b.core.e.ck_tree(b.core.g, 1, k, out, 10); b.core.look(); return b.core.f32.slice(out >> 2, (out >> 2) + 10) }
    const t0 = tree(0); ok(t0[3] === 1 && t0[5] > 0, `banana tree 0 of ${t0[5]} has its bunch at ${t0[0].toFixed(1)},${t0[2].toFixed(1)}`)
    put(t0[0] - 5, t0[2] + 1, t0[1] + 2, all3); b.wait(.5)
    b.core.run(() => b.core.e.ck_throw(b.core.g, 1, t0[0] - 4, t0[1] + 2.4, t0[2], 14, 0, 0)); b.wait(1.5)
    const t1 = tree(0), bananas = b.s.bananas
    ok(t1[3] === 0 && t1[6] === 1, `thrown coconut knocked the bunch down, bunch hangs ${t1[3]}, lying bunches ${t1[6]}`)
    ok(Math.hypot(t1[7] - t0[0], t1[9] - t0[2]) < 2.5, `the bunch lies at the foot: ${t1[7].toFixed(1)},${t1[9].toFixed(1)}`)
    ok(b.go(t1[7], t1[9], { near: .6, max: 20 }) && b.s.bananas === bananas + 1, `walked to it and picked it up: bananas ${b.s.bananas}`)
    const until = tree(0)[4]; b.wait(Math.max(0, until - b.s.time - 2))
    ok(tree(0)[3] === 0, `still bare 2 s before the 90 s are up, at ${b.s.time.toFixed(1)} of ${until.toFixed(1)}`)
    b.wait(4); ok(tree(0)[3] === 1, `grew a new bunch after 90 s, at ${b.s.time.toFixed(1)}`)
  }
}
