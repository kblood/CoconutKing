// Pictures of the real page in a real browser, without a window and without sound.
// node tools/shoot.mjs [--q=0] [--views=title,beach,...] [--out=shots/web] [--size=1280x720] [--time] [--live]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { serve } from './serve.mjs'
const need = createRequire(process.env.CK_NODE || 'C:/Devstuff/GameDev/OpenCity/package.json'), puppeteer = need('puppeteer-core')
const o = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1'] })), home = fileURLToPath(new URL('..', import.meta.url)), out = join(home, o.out || 'shots/web'), [W, H] = (o.size || '1280x720').split('x').map(Number); mkdirSync(out, { recursive: true })
// name: x, z, way to look (degrees, 0 north, clockwise), pitch, treasures and idols as in a save, seconds to run first
const VIEWS = { title: null, beach: [0, 141, 0, 0], camp: [6, 131, -30, .05], sea: [-6, 143, 160, 0], palms: [-24, 139, 40, 0], trail: [2, 100, 0, 0], jungle: [-14, 74, 30, -.05], deep: [30, 50, -60, -.1], plaza: [0, 16, 0, -.05], gate: [0, -8, 0, -.15], king: [-6, -3, -60, 0], fall: [-66, -34, -14, -.1], pool: [-84, -40, 60, 0], stream: [-56, 6, 200, .1], sundoor: [34, -50, 0, 0], sun: [34, -64, 0, .05], altar: [34, -98, 0, .05], ravine: [66, -28, 85, .1], moon: [108, -30, 90, 0], hill: [58, -66, 230, .1], vault: [0, -46, 0, .05, { idols: 42 }], inside: [34, -104, 180, .05] }
const server = await serve(0), port = server.address().port, q = +(o.q || 0), names = (o.views || 'title,beach,camp,trail,jungle,plaza,gate,fall,sun,ravine').split(','); let browser, bad = 0
try {
  browser = await puppeteer.launch({ executablePath: process.env.CK_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, timeout: 600000, protocolTimeout: 900000, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 }, args: ['--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.env.CK_CHROME ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : ['--use-angle=d3d11'])] })
  const page = await browser.newPage(); page.on('console', m => { if (m.type() !== 'log' && m.type() !== 'info') { console.log('[' + m.type() + ']', m.text().slice(0, 700)); if (m.type() === 'error') bad++ } }); page.on('pageerror', e => { bad++; console.log('[page]', e.message.slice(0, 900)) })
  const t0 = Date.now(); await page.goto(`http://127.0.0.1:${port}/?test&still&nosound&q=${q}`, { timeout: 600000 }); await page.waitForFunction(() => document.documentElement.dataset.ready || !document.getElementById('oops').hidden, { timeout: 900000, polling: 100 })
  const oops = await page.evaluate(() => document.getElementById('oops').textContent); if (oops) throw new Error(oops)
  console.log('loaded in', Date.now() - t0, 'ms;', await page.evaluate(() => { const g = ck.gfx.gl, e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL) + '; models ' + (ck.gfx.info.modelBytes / 1e6).toFixed(1) + ' MB; statics ' + ck.core.statics }))
  for (const n of names) {
    const v = VIEWS[n]; if (v === undefined) { console.log('no view', n); continue }
    const r = await page.evaluate(async (v, time) => {
      const c = ck.core, draw = ck.gfx.draw; ck.gfx.draw = () => {}; c.init()
      if (v) { const G = 385, i = Math.round(v[0] + 192), j = Math.round(v[1] + 192), h = Math.max(c.f32[(c.hs >> 2) + j * G + i], 0), x = v[4] || {}; c.load([1, v[0], h + .1, v[1], 3, 5, 2, x.found || 0, x.shown || 0, x.idols || 0, x.fed || 0, 0xfffff, 9, 0, 0, 0]); c.begin(); document.querySelector('#hud').style.visibility = 'hidden'; ck.mode = 'play'; const want = Math.PI - v[2] * Math.PI / 180; ck.frame(1 / 60, {}); let d = want - ck.s.camYaw; ck.frame(1 / 60, { lookX: -d, lookY: v[3] - .1 }) }
      for (let i = 0; i < 40; i++) ck.frame(1 / 60, {}); ck.gfx.draw = draw; for (let i = 0; i < 2; i++) ck.frame(1 / 60, {}); const png = ck.gfx.canvas.toDataURL('image/png'), s = ck.s, g = ck.gfx, res = { png, insts: s.insts, calls: g.calls, tris: Math.round(g.tris), err: g.gl.getError(), at: [...s.hero].map(q => +q.toFixed(1)) }
      if (time) { const px = new Uint8Array(4), flush = () => g.gl.readPixels(0, 0, 1, 1, g.gl.RGBA, g.gl.UNSIGNED_BYTE, px); flush(); let a = performance.now(); for (let i = 0; i < 60; i++) ck.frame(1 / 60, {}); const cpu = performance.now() - a; flush(); res.ms = +((performance.now() - a) / 60).toFixed(2); res.cpu = +(cpu / 60).toFixed(2) }
      return res
    }, v, !!o.time)
    writeFileSync(join(out, n + '.png'), Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; if (r.err) bad++; console.log(n, JSON.stringify(r))
  }
} catch (e) { bad++; console.log('FAILED', e.message.slice(0, 1500)) } finally { await browser?.close(); server.close() }
process.exit(bad ? 1 : 0)
