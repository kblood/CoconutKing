// Plays the sounds that the Blood program computed: one-shots placed in the world, loops, and music that fades with the mood.
export function createAudio(crew) {
  const RATE = 32000, raw = new Map(), bufs = new Map(), asked = new Map(), loops = new Map(), last = new Map(); let ctx = null, main, music, sfx, volume = .8, tune = .7, effects = .7, mood = 0, playing = 0, live = 0, quiet = false
  // The sliders for music and effects stand at 70 % for the intended mix, so both can go up as well as down.
  const MUSIC = .6, EFFECTS = 1 / .7, turn = (node, v, t) => { if (node) node.gain.setTargetAtTime(v, ctx.currentTime, t) }
  const need = id => { if (!asked.has(id)) asked.set(id, crew.do('sound', id).then(d => { if (d.length) raw.set(id, d) }).catch(e => console.warn('sound', id, e.message))); return asked.get(id) }
  const buffer = id => { let b = bufs.get(id); if (b) return b; const d = raw.get(id); if (!d) { need(id); return null } b = ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); bufs.set(id, b); raw.delete(id); return b }
  const a = {
    // The short sounds first, music when there is time.
    async prepare() { await Promise.all([...Array(30).keys()].map(need)); await need(40); await need(41); await need(45); for (const i of [43, 42, 44]) await need(i) },
    // Browsers only allow sound after a click or a key.
    wake() {
      if (ctx) { if (ctx.state === 'suspended' && !quiet) ctx.resume(); return }
      const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; try { ctx = new C({ latencyHint: 'interactive' }) } catch { return }
      main = ctx.createGain(); main.gain.value = volume; const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -14; squeeze.ratio.value = 5; main.connect(squeeze).connect(ctx.destination)
      sfx = ctx.createGain(); sfx.gain.value = effects * EFFECTS; sfx.connect(main); music = ctx.createGain(); music.gain.value = tune * MUSIC; music.connect(main)
    },
    crickets: false,
    set volume(v) { volume = v; turn(main, v, .03) },
    set music(v) { tune = v; turn(music, v * MUSIC, .03) },
    set effects(v) { effects = v; turn(sfx, v * EFFECTS, .03) },
    // For the tests: what the mixer stands at, and which loops are heard.
    get levels() { return ctx && { main: main.gain.value, music: music.gain.value, effects: sfx.gain.value, loops: [...loops].filter(([, l]) => l.v).map(([id]) => id) } },
    get state() { return ctx?.state },
    sleep(on) { quiet = on; return ctx && (on ? ctx.suspend() : ctx.resume()) },
    play(id, loud = 1, at, s) {
      if (!ctx || ctx.state !== 'running' || live > 26) return; const now = ctx.currentTime; if (now - (last.get(id) ?? -9) < .035) return
      let g = loud, pan = 0; if (at && s) { const d = [at.x - s.eye[0], at.y - s.eye[1], at.z - s.eye[2]], l = Math.hypot(...d), h = Math.hypot(at.x - s.hero[0], at.y - s.hero[1], at.z - s.hero[2]); g *= 1 / (1 + (Math.min(l, h) / 9) ** 2); pan = l > .5 ? (d[0] * s.v[41] + d[2] * s.v[43]) / l * .8 : 0 } if (g < .012) return
      const b = buffer(id); if (!b) return; last.set(id, now); const n = ctx.createBufferSource(), q = ctx.createGain(); n.buffer = b; n.playbackRate.value = [11, 12, 24, 25].includes(id) ? 1 : .93 + Math.random() * .14; q.gain.value = g; let end = q
      if (ctx.createStereoPanner && Math.abs(pan) > .05) { const p = ctx.createStereoPanner(); p.pan.value = pan; q.connect(p); end = p } n.connect(q); end.connect(sfx); live++; n.onended = () => { live--; end.disconnect() }; n.start()
    },
    loop(id, loud, to = sfx, fade = .15) {
      let l = loops.get(id); if (!l) { if (loud < .01) return; const b = buffer(id); if (!b) return; const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; n.loop = true; g.gain.value = 0; n.connect(g).connect(to); n.start(); l = { n, g, v: 0 }; loops.set(id, l) }
      if (Math.abs(l.v - loud) > .01 || (!loud && l.v)) { l.v = loud; l.g.gain.setTargetAtTime(loud, ctx.currentTime, fade); l.quiet = ctx.currentTime } if (!loud && ctx.currentTime - l.quiet > fade * 8) { l.n.stop(); l.g.disconnect(); loops.delete(id) }
    },
    frame(s) {
      if (!ctx || ctx.state !== 'running') return
      const wild = s.indoors > .5 ? .12 : .5; a.loop(40, wild, sfx, .6); a.loop(45, a.crickets ? wild : 0, sfx, .3); a.loop(20, s.fallLoud * .7); a.loop(19, s.rumble)
      if (s.mood !== mood) { mood = s.mood; playing = ctx.currentTime } for (const m of [41, 42, 43, 44]) a.loop(m, m === mood ? 1 : 0, music, m === 42 && mood === 42 ? .12 : .7)
    },
  }
  return a
}
