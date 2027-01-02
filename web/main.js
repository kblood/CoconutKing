// The page: loads, asks the Blood program for a frame, draws it, and passes news on to the interface and the sound.
import { start, KINDS } from './core.js'
import { Renderer, TIERS } from './gl.js'
import { hire } from './crew.js'
import { createInput } from './input.js'
import { createAudio } from './audio.js'
import { createHud } from './hud.js'
import { t } from './strings.js'

const args = new URLSearchParams(location.search), test = args.has('test'), KEY = 'coconut-king', $ = id => document.getElementById(id)
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d } catch { return d } }, write = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)) } catch {} }
const startLang = () => { const l = args.has('lang') ? args.get('lang') : read('.settings', {}).lang; return l === 'da' ? 'da' : 'en' } // English unless the player chose Danish
const SAY = [['king', ['hello', 'sun', 'water', 'moon', 'one', 'two', 'open', 'party', 'bring']], ['sign', ['beach', 'camp', 'sun', 'water', 'moon']], ['hero', { 10: 'boulder', 11: 'nococonut', 12: 'nobanana', 13: 'fall' }], null, ['monkey', ['dizzy', 'friend', 'here']]]
const TOAST = { 1: 'got.banana', 2: 'got.heart', 3: 'got.mouth.1', 4: 'got.mouth.2', 6: 'got.fall', 7: 'got.all', 10: 'got.idol.0', 11: 'got.idol.1', 12: 'got.idol.2', 13: 'fell.bunch' }, ICON = ['treasure', 'idol', 'heart', 'banana', 'coconut', 'monkey', 'checkpoint'], PROMPT = ['', 'dig', 'open', 'feed', 'take', 'talk', 'grab', 'release', 'place']
const TREASURES = [[-17, 146], [62.5, 85.5], [-121, 13], [-91, -45], [-62, -80], [-12, -104], [125, 24], [31, 34], [-38, 104], [58, -66], [-30, 34], [45.5, -92]], PLACES = { camp: [0, 122], gate: [0, -30], sun: [34, -62], water: [-72, -58], moon: [104, -30] }
const FOV = 1.02

boot().catch(err => { console.error(err); const lang = startLang(), old = /no-webgl2/.test(err.message); $('oops').textContent = old ? t(lang, 'error.webgl') : t(lang, 'error.generic') + ' ' + err.message; $('oops').hidden = false })

async function boot() {
  const canvas = $('view'), touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches
  const set = Object.assign({ quality: -1, volume: .8, music: .7, effects: .7, steps: false, crickets: false, invertY: false, sensitivity: 1, lang: 'en' }, read('.settings', {})); if (args.has('lang')) set.lang = args.get('lang')
  if (typeof set.music === 'boolean') set.music = set.music ? .7 : 0 // it was a switch once
  const gfx = new Renderer(canvas), auto = !args.has('q'); let tier = args.has('q') ? +args.get('q') : set.quality >= 0 ? set.quality : guess(gfx.gl, touch), chosen = args.has('q') || set.quality >= 0
  let mode = 'load', hud, input, audio, core, s = null, saved = read('.save', null), last = 0, dirty = true, map = null, hurt = 0, terrain, ended = false
  hud = createHud($('hud'), { lang: set.lang, touch, settings: { ...set, quality: tier }, on })
  hud.loading(0, 'load.shapes')

  // Everything is computed here and now; the only file is the Blood program itself.
  const module = await compile(), crew = await hire(module); core = await start(module)
  const jobs = []; for (let k = 1; k < KINDS; k++) for (let l = 0; l < 3; l++) jobs.push([k, l]); let done = 0; const total = jobs.length + 26, step = n => { done += n; hud.loading(done / total, done < total * .75 ? 'load.shapes' : 'load.island') }
  const island = crew.do('terrain').then(t => { step(20); return t }), tierReady = gfx.setTier(tier), models = await Promise.all(jobs.map(([k, l]) => crew.do('model', k, l).then(m => { step(1); return m })))
  terrain = await island; core.prepare(terrain); gfx.setModels(models, (k, r, lo, hi) => core.bounds(k, r, lo, hi)); gfx.setTerrain(terrain); await tierReady; core.init(); step(6); hud.loading(1, 'load.ready')
  audio = createAudio(crew); audio.volume = set.volume; audio.music = set.music; audio.effects = set.effects; audio.crickets = set.crickets; const sounds = args.has('nosound') ? Promise.resolve() : audio.prepare(); sounds.then(() => crew.leave())
  input = createInput(canvas, { onAny: () => { if (!args.has('nosound')) audio.wake() }, onPause: only => { if (mode === 'play') pause(true); else if (mode === 'map') chart(false); else if (mode === 'pause' && !only) pause(false) }, onMap: () => { if (mode === 'play') chart(true); else if (mode === 'map') chart(false) } })
  input.sensitivity = set.sensitivity; input.invert = set.invertY
  mode = 'title'; hud.showTitle({ hasSave: !!saved }); document.documentElement.dataset.ready = '1'

  function on(name, v) {
    if (audio && !args.has('nosound')) audio.wake()
    if (['start', 'continue', 'restart', 'resume'].includes(name)) audio?.play(25, .5)
    if (name === 'start') play(null); else if (name === 'continue') play(saved); else if (name === 'restart') { saved = null; write('.save', null); hud.pause(false); audio.sleep(false); restart() } else if (name === 'resume') { if (ended) { ended = false; mode = 'play'; input.start(); input.lock() } else pause(false) } else if (name === 'pause') pause(mode === 'play'); else if (name === 'map') chart(mode !== 'map')
    else if (name === 'quality') { tier = v; chosen = true; set.quality = v; gfx.scale = 1; gfx.setTier(v).then(() => { dirty = true }) } else if (['volume', 'music', 'effects', 'crickets'].includes(name)) { set[name] = v; if (audio) audio[name] = v; taste(name === 'music' || name === 'crickets' ? null : 9) } else if (name === 'steps') { set.steps = v; taste(v ? 0 : null) } else if (name === 'lang') set.lang = v; else if (name === 'invertY') { set.invertY = v; input.invert = v } else if (name === 'sensitivity') { set.sensitivity = v; input.sensitivity = v }
    if (['quality', 'volume', 'music', 'effects', 'steps', 'crickets', 'lang', 'invertY', 'sensitivity'].includes(name)) write('.settings', set)
  }
  // The pause is silent, so a change of sound is let through for a moment: you hear what you choose.
  let tasted = 0, hush = 0
  async function taste(id) {
    if (!audio || args.has('nosound')) return; clearTimeout(hush); hush = setTimeout(() => { if (mode === 'pause') audio.sleep(true) }, 2500)
    await audio.sleep(false); if (s) audio.frame(s); if (id !== null && performance.now() - tasted > 250) { tasted = performance.now(); audio.play(id, id ? .6 : .32) }
  }
  async function play(from) {
    if (mode !== 'title') return; mode = 'wipe'; input.lock(); await hud.wipe(true, 420); core.init(); if (from) core.load(from); core.begin(); hud.hideTitle(); if (touch) hud.touchControls(h => input.touch(h)); mode = 'play'; input.start(); await hud.wipe(false, 520)
  }
  async function restart() { mode = 'wipe'; ended = false; input.stop(); input.lock(); await hud.wipe(true, 420); core.init(); core.begin(); hud.hideTitle(); hud.showTitle({ hasSave: false }); hud.hideTitle(); mode = 'play'; input.start(); await hud.wipe(false, 520) }
  const keep = () => { if (mode === 'play' || mode === 'map') { saved = core.save(); write('.save', saved) } }; addEventListener('pagehide', keep)
  function pause(yes) { if (yes && mode === 'play') { keep(); mode = 'pause'; input.stop(); input.unlock(); hud.pause(true); audio.sleep(true) } else if (!yes && mode === 'pause') { mode = 'play'; hud.pause(false); audio.sleep(false); input.start(); input.lock() } }
  function chart(yes) {
    if (yes && mode === 'play') { mode = 'map'; input.stop(); input.unlock(); const marks = Object.entries(PLACES).map(([kind, [x, z]]) => ({ kind, x, z, done: kind === 'sun' ? idol(0) > 0 : kind === 'water' ? idol(1) > 0 : kind === 'moon' ? idol(2) > 0 : false })); TREASURES.forEach(([x, z], i) => { const f = s.found >> i & 1; if (f || s.shown >> i & 1) marks.push({ kind: 'treasure', x, z, done: !!f }) }); map ??= drawMap(terrain); hud.openMap({ canvas: map, player: { x: s.hero[0], z: s.hero[2], heading: Math.PI - s.heroYaw }, marks, extent: 192, size: 620 }) }
    else if (!yes && mode === 'map') { mode = 'play'; hud.closeMap(); input.start(); input.lock() }
  }
  const idol = i => s.idols >> i * 2 & 3
  function news(e) {
    if (e.id === 1) { if (!e.b || set.steps) audio.play(e.a, e.v, e, s) } else if (e.id === 2) { const w = SAY[e.a]; if (w?.[1][e.b]) hud.say('who.' + w[0], `${w[0]}.${w[1][e.b]}`, e.v) } else if (e.id === 3) hud.toast(TOAST[e.a] || 'got.checkpoint', ICON[e.b]); else if (e.id === 4) hud.found(e.a); else if (e.id === 5) { hurt = 1; hud.hurt(); shake(.7, 180) }
    else if (e.id === 6) hud.wipe(!!e.a, e.v * 1000); else if (e.id === 7) { ended = true; mode = 'end'; input.stop(); input.unlock(); hud.ending({ minutes: Math.max(1, Math.round(e.v / 60)), treasures: bits(s.found), treasuresTotal: 12 }) } else if (e.id === 8) { saved = core.save(); write('.save', saved) }
  }
  const shake = (strong, ms) => { try { input.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * .6 }); if (touch) navigator.vibrate?.(ms / 3) } catch {} }
  const bits = n => { let c = 0; for (; n; n &= n - 1) c++; return c }

  // One frame. Returns the state, so tests can step by hand.
  let fps = 60, slow = 0, fast = 0, falls = 0
  function frame(dt, forced) {
    const c = gfx.cfg; gfx.resize(canvas.clientWidth, canvas.clientHeight, args.has('dpr') ? +args.get('dpr') : devicePixelRatio || 1); const i = forced || input.read(dt)
    s = core.frame([dt, gfx.w / gfx.h, i.x || 0, i.y || 0, i.lookX || 0, i.lookY || 0, i.jump || 0, i.throw || 0, i.use || 0, FOV, c.half, c.shadow || 1024, c.far]); hurt = Math.max(0, hurt - dt * 1.6)
    for (const e of core.events()) news(e); audio.frame(s); gfx.draw(core, s, FOV, hurt)
    if (mode !== 'title' && mode !== 'load') {
      const [x, , z] = s.hero, mark = (kind, [a, b]) => ({ kind, angle: Math.atan2(a - x, -(b - z)), dist: Math.hypot(a - x, b - z) }), marks = [mark('gate', PLACES.gate)]; ['sun', 'water', 'moon'].forEach((k, n) => { if (!idol(n)) marks.push(mark(k, PLACES[k])) }); TREASURES.forEach((p, n) => { if (s.shown >> n & 1 && !(s.found >> n & 1)) marks.push(mark('treasure', p)) })
      hud.update({ hearts: s.hearts, maxHearts: 3, coconuts: s.nuts, bananas: s.bananas, treasures: bits(s.found), treasuresTotal: 12, idols: [0, 1, 2].map(n => idol(n) > 0), heading: Math.PI - s.camYaw, markers: marks, prompt: s.prompt ? 'prompt.' + PROMPT[s.prompt] : null, aiming: false, fps: args.has('fps') ? fps : null })
    }
    return s
  }
  // Keeps the frame rate up: first fewer pixels, then a simpler picture, as long as the player has not chosen.
  function pace(ms) {
    fps += (1000 / ms - fps) * .05; if (test || ms > 700) return
    if (ms > 21) { slow += ms; fast = 0 } else { slow = Math.max(0, slow - ms * 2); fast += ms }
    if (slow > 1300) { slow = 0; if (gfx.scale > .62) gfx.scale *= .85; else if (!chosen && tier < 3) { tier++; gfx.scale = 1; gfx.setTier(tier) } falls++ } else if (fast > 9000 && gfx.scale < 1 && falls < 4) { fast = 0; gfx.scale = Math.min(1, gfx.scale / .85) }
  }
  function loop(now) {
    requestAnimationFrame(loop); const ms = now - last; last = now; if (document.hidden) return; const w = canvas.clientWidth + 'x' + canvas.clientHeight; if (w !== size) { size = w; dirty = true }
    if (mode === 'pause' || mode === 'map') { input.read(0); if (dirty && s) { dirty = false; frame(0, {}) } return } dirty = false; if (!gfx.prog) return; pace(ms); try { frame(Math.min(ms, 100) / 1000) } catch (err) { console.error(err); $('oops').textContent = err.message; $('oops').hidden = false; mode = 'pause'; throw err }
  }
  let size = ''; document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') pause(true); audio.sleep(true) } else if (mode !== 'pause') audio.sleep(false) }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 300) })
  if (args.has('test')) Object.assign(globalThis, { ck: { core, gfx, frame, input, hud, audio, sounds, get s() { return s }, get mode() { return mode }, set mode(v) { mode = v }, tier: async t => { tier = t; await gfx.setTier(t) }, idol } }); if (!args.has('still')) requestAnimationFrame(loop)
}
async function compile() {
  if (globalThis.CK_WASM) return WebAssembly.compile(await (await fetch('data:application/wasm;base64,' + globalThis.CK_WASM)).arrayBuffer())
  const r = await fetch(new URL('./game.wasm', import.meta.url)); if (!r.ok) throw new Error('game.wasm ' + r.status); return WebAssembly.compile(await r.arrayBuffer())
}
function guess(gl, touch) {
  const e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '').toLowerCase(); if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 3
  if (touch) return /apple|adreno.*(7[3-9]\d|8\d\d)|immortalis|xclipse/.test(n) ? 1 : 2; return /nvidia|geforce|rtx|radeon rx|radeon pro|apple m|arc\(tm\) a|arc\(tm\) b/.test(n) ? 0 : /intel.*(hd|uhd)/.test(n) ? 2 : 1
}
// The parchment map is painted from the same heights as the island.
function drawMap({ heights, splat }) {
  const N = 385, c = document.createElement('canvas'); c.width = c.height = 768; const x = c.getContext('2d'), im = x.createImageData(768, 768), h = (i, j) => heights[Math.min(384, j) * N + Math.min(384, i)]
  for (let j = 0; j < 768; j++) for (let i = 0; i < 768; i++) {
    const u = i >> 1, v = j >> 1, y = h(u, v), k = v * N + u, o = (j * 768 + i) * 4, slope = (h(u + 1, v) - h(u, v)) + (h(u, v + 1) - h(u, v)), sand = splat[k * 4] / 255, path = splat[k * 4 + 1] / 255, rock = splat[k * 4 + 2] / 255; let q = y < 0 ? [196, 178, 134] : [186, 178, 104]
    if (y >= 0) { q = q.map((a, n) => a + ([226, 200, 142][n] - a) * sand); q = q.map((a, n) => a + ([158, 128, 92][n] - a) * rock * .8); q = q.map((a, n) => a + ([238, 214, 158][n] - a) * Math.min(1, path * 1.2)); const l = Math.max(-.3, Math.min(.3, slope * .22)); q = q.map(a => a * (1 - l)); if ((y / 4 | 0) !== (h(u + 1, v) / 4 | 0) || (y / 4 | 0) !== (h(u, v + 1) / 4 | 0)) q = q.map(a => a * .84) } else { const w = Math.sin(y * 3.2); if (y > -5 && w > .8) q = [160, 142, 104] }
    if (y >= 0 !== h(u + 1, v) >= 0 || y >= 0 !== h(u, v + 1) >= 0) q = [92, 62, 34]; im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255
  }
  x.putImageData(im, 0, 0); x.strokeStyle = '#6f98a0'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 7; x.globalAlpha = .8; x.beginPath(); for (const [a, b] of [[-72, -40], [-62, -16], [-58, 12], [-66, 46], [-78, 82], [-90, 122]]) x.lineTo((a + 192) * 2, (b + 192) * 2); x.stroke(); return c
}
