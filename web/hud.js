// The Coconut King interface: title, loading, HUD, compass, speech, toasts, map, pause, settings, ending, touch controls.
// ES module, no dependencies. Builds its own DOM and <style> inside the root element. Every class starts with ck-.
// Drawn things are CSS or inline SVG only. No images, no web fonts, no localStorage, no inline event attributes.
import { t } from './strings.js'

const TAU = Math.PI * 2
const HALF_VIEW = Math.PI / 2
const HEART_D = 'M12 21 C4 15 2 11.5 2 8.2 C2 5.3 4.3 3 7.2 3 C9 3 10.7 4 12 5.6 C13.3 4 15 3 16.8 3 C19.7 3 22 5.3 22 8.2 C22 11.5 20 15 12 21 Z'

// Inner SVG markup for each drawn icon (viewBox 0 0 24 24). Static strings only, never user data.
// The .ck-ico CSS puts a dark brown outline on every shape, so shapes need no stroke colour of their own.
const MASK_BASE = '<path d="M3.4 6.4 Q12 1.6 20.6 6.4 Q20.6 17.4 12 22.2 Q3.4 17.4 3.4 6.4 Z" fill="#f0c890"/><path d="M5.8 9.6 Q8.4 7.6 10.6 9.4 Q8.4 11.8 5.8 9.6 Z" fill="#3a2210"/><path d="M18.2 9.6 Q15.6 7.6 13.4 9.4 Q15.6 11.8 18.2 9.6 Z" fill="#3a2210"/>'
const GOLD_MONKEY = '<circle cx="4.4" cy="10.8" r="2.6" fill="#ffc83d"/><circle cx="19.6" cy="10.8" r="2.6" fill="#ffc83d"/><circle cx="12" cy="12.6" r="8" fill="#ffc83d"/><ellipse cx="12" cy="15.8" rx="4.8" ry="3.4" fill="#ffe59a"/><ellipse cx="9" cy="11" rx="1.6" ry="1.8" fill="#fff"/><ellipse cx="15" cy="11" rx="1.6" ry="1.8" fill="#fff"/><circle cx="9.3" cy="11.3" r="0.9" fill="#3a2210"/><circle cx="14.7" cy="11.3" r="0.9" fill="#3a2210"/>'
const ICON = {
  coconut: '<circle cx="12" cy="12.8" r="8.3" fill="#8a5a2b"/><path d="M6.2 14.6 Q12 22 17.8 14.6 Q17.2 19.8 12 21.1 Q6.8 19.8 6.2 14.6 Z" fill="#6b3f1b"/><ellipse cx="9" cy="9.4" rx="2.7" ry="1.9" fill="#d9a46a" transform="rotate(-30 9 9.4)"/><circle cx="9.4" cy="15.2" r="1.1" fill="#2a1609"/><circle cx="14.6" cy="15.2" r="1.1" fill="#2a1609"/><circle cx="12" cy="18.2" r="1.1" fill="#2a1609"/>',
  banana: '<path d="M3.2 6.4 C2.2 14.6 7.6 19.8 18.8 19.6 C20.8 19.5 21.4 17.6 19.8 17.2 C12.6 15.6 8.6 12.2 7.4 5.4 C7.1 3.9 4.2 4.6 3.2 6.4 Z" fill="#ffd93b"/><path d="M5.8 9.6 C7.2 14.4 11 17.4 17.4 18" fill="none"/><path d="M3.8 6.2 L2.3 3.4" fill="none"/>',
  heart: `<path d="${HEART_D}" fill="#ff4b3e"/><ellipse cx="7.2" cy="7.6" rx="1.5" ry="1" fill="#ffd0c8" transform="rotate(-35 7.2 7.6)"/>`,
  sun: '<path d="M12 2.2 L13.7 5 L16.8 4.1 L17 7.3 L20.1 8.1 L18.7 11 L21.6 12.4 L19.4 14.8 L20.6 17.8 L17.5 18.2 L16.8 21.3 L13.9 20 L12 22.2 L10.1 20 L7.2 21.3 L6.5 18.2 L3.4 17.8 L4.6 14.8 L2.4 12.4 L5.3 11 L3.9 8.1 L7 7.3 L7.2 4.1 L10.3 5 Z" fill="#ffc83d"/><circle cx="12" cy="12.2" r="5.6" fill="#ffd94d"/><circle cx="10" cy="11.2" r="0.9" fill="#3a2210"/><circle cx="14" cy="11.2" r="0.9" fill="#3a2210"/><path d="M9.6 14.4 Q12 16.2 14.4 14.4" fill="none"/>',
  water: '<path d="M12 2.6 C12 2.6 5.4 10 5.4 14.6 A6.6 6.6 0 0 0 18.6 14.6 C18.6 10 12 2.6 12 2.6 Z" fill="#43b3ff"/><ellipse cx="8" cy="13.4" rx="1.3" ry="2.3" fill="#d8f2ff" transform="rotate(20 8 13.4)"/><circle cx="10.4" cy="14.6" r="0.9" fill="#3a2210"/><circle cx="14" cy="14.6" r="0.9" fill="#3a2210"/><path d="M10.6 17.2 Q12.2 18.2 13.8 17.2" fill="none"/>',
  moon: '<path d="M15 3.6 A8.6 8.6 0 1 0 20.4 16.6 A6.8 6.8 0 0 1 15 3.6 Z" fill="#e9e3ff"/><circle cx="10.4" cy="12.2" r="0.9" fill="#3a2210"/><circle cx="13.4" cy="15.2" r="0.9" fill="#3a2210"/><path d="M6.6 5.8 L7.2 7.4 L8.9 7.6 L7.6 8.7 L8 10.4 L6.6 9.4 L5.2 10.4 L5.6 8.7 L4.3 7.6 L6 7.4 Z" fill="#fff6a8"/>',
  camp: '<path d="M2 20.4 L12 4 L22 20.4 Z" fill="#e0864a"/><path d="M12 4 L15.4 20.4 L22 20.4 Z" fill="#c9652f"/><path d="M8.6 20.4 L12 12.6 L15.4 20.4 Z" fill="#5a3a1a"/>',
  gate: '<path d="M3.5 21 V11 A8.5 8.5 0 0 1 20.5 11 V21 Z" fill="#b9a27a"/><path d="M8.8 21 V14.2 A3.2 3.2 0 0 1 15.2 14.2 V21 Z" fill="#3a2210"/><rect x="10.8" y="4.4" width="2.4" height="3" fill="#8e7a55"/>',
  chest: '<rect x="3" y="9" width="18" height="11" rx="2" fill="#c77b2c"/><path d="M3 9.5 Q12 1.8 21 9.5 Z" fill="#e0984a"/><rect x="2.4" y="13" width="19.2" height="2" fill="#ffd447"/><rect x="10" y="11" width="4" height="4.6" rx="1" fill="#ffd447"/>',
  monkey: '<circle cx="4.2" cy="10.6" r="2.7" fill="#8a5a2b"/><circle cx="4.2" cy="10.6" r="1.3" fill="#e8a27a"/><circle cx="19.8" cy="10.6" r="2.7" fill="#8a5a2b"/><circle cx="19.8" cy="10.6" r="1.3" fill="#e8a27a"/><circle cx="12" cy="12.6" r="8" fill="#8a5a2b"/><ellipse cx="12" cy="15.8" rx="5" ry="3.8" fill="#f0c890"/><ellipse cx="9" cy="11" rx="1.7" ry="1.9" fill="#fff"/><ellipse cx="15" cy="11" rx="1.7" ry="1.9" fill="#fff"/><circle cx="9.3" cy="11.3" r="0.9" fill="#3a2210"/><circle cx="14.7" cy="11.3" r="0.9" fill="#3a2210"/><path d="M10 17.4 Q12 18.8 14 17.4" fill="none"/>',
  coins: '<ellipse cx="12" cy="17.2" rx="8" ry="3" fill="#e09a14"/><rect x="4" y="13" width="16" height="4.2" fill="#e09a14"/><ellipse cx="12" cy="13" rx="8" ry="3" fill="#ffc83d"/><rect x="4" y="8.8" width="16" height="4.2" fill="#e09a14"/><ellipse cx="12" cy="8.8" rx="8" ry="3" fill="#ffd447"/>',
  crown: '<path d="M3 8.5 L7 13.2 L12 6.4 L17 13.2 L21 8.5 L19.2 18.4 H4.8 Z" fill="#ffc83d"/><circle cx="12" cy="14.2" r="1.5" fill="#e0245e"/><circle cx="7.4" cy="15.2" r="1.1" fill="#43b3ff"/><circle cx="16.6" cy="15.2" r="1.1" fill="#43b3ff"/>',
  sign: '<rect x="3" y="3.8" width="18" height="11.6" rx="2" fill="#d9a35c"/><path d="M12 15.4 V21" fill="none"/><circle cx="5.6" cy="6" r="0.9" fill="#6b4a1f"/><circle cx="18.4" cy="6" r="0.9" fill="#6b4a1f"/><path d="M7 9.2 H17 M7 12 H14" fill="none"/>',
  hero: '<ellipse cx="12" cy="15.6" rx="9.6" ry="2.4" fill="#8a5a2b"/><path d="M6.6 15 V8.4 Q12 2.2 17.4 8.4 V15 Z" fill="#c98b4a"/><rect x="6.6" y="11.6" width="10.8" height="2.6" fill="#7a2e1a"/>',
  parrot: '<path d="M8 16.8 L5.8 21.6 L9.2 19.8 L10.4 22 L11.4 17.8 Z" fill="#e0412f"/><path d="M9 5.6 L10.8 7.4 L12 4.2 L13.2 7.4 L15 5.6 L14.2 8.6 Z" fill="#e0412f"/><circle cx="12" cy="11.4" r="7" fill="#35c759"/><path d="M14.6 10.4 Q17.4 11.2 14 15 Q12.6 13.4 14.6 10.4 Z" fill="#1f9d42"/><path d="M17.8 10.4 L21.6 12.2 L17.8 14 Z" fill="#ffb13b"/><circle cx="10" cy="10.2" r="1.7" fill="#fff"/><circle cx="10.3" cy="10.3" r="0.9" fill="#3a2210"/>',
  goblet: '<path d="M6.4 3.4 H17.6 Q17.6 12 12 13.2 Q6.4 12 6.4 3.4 Z" fill="#ffc83d"/><path d="M8.6 5.6 Q9 9 10.8 10.6" fill="none"/><path d="M11 13.2 H13 V18.6 H16.4 V20.8 H7.6 V18.6 H11 Z" fill="#e0984a"/>',
  chalice: '<path d="M5.6 3.4 H18.4 Q18.4 12.2 12 13.2 Q5.6 12.2 5.6 3.4 Z" fill="#c9a24a"/><path d="M6.6 5.6 H17.4 Q16.8 10 12 11.2 Q7.2 10 6.6 5.6 Z" fill="#8c1d3a"/><path d="M10.9 13.2 H13.1 V18.6 H16.2 V20.8 H7.8 V18.6 H10.9 Z" fill="#c9a24a"/>',
  mask: MASK_BASE + '<path d="M7.6 16 Q12 20.2 16.4 16" fill="none"/>',
  mask2: MASK_BASE + '<path d="M7.6 16 Q12 20.2 16.4 16" fill="none"/><path d="M11 17.4 H13 V19.2 H11 Z" fill="#fff"/><path d="M14.6 4.8 L13.4 7.2 L15.4 8.6" fill="none"/>',
  ruby: '<path d="M5.8 8.6 L9.4 4.2 H14.6 L18.2 8.6 L12 20.4 Z" fill="#e0245e"/><path d="M5.8 8.6 H18.2" fill="none"/><path d="M9.4 4.2 L10.6 8.6 L12 20.4 L13.4 8.6 L14.6 4.2" fill="none"/><path d="M9.8 6.4 L10.2 5.2 H11.2 Z" fill="#ffb3c9"/>',
  necklace: '<path d="M3.2 4.6 Q12 19.2 20.8 4.6" fill="none"/><circle cx="5.2" cy="6.2" r="1.2" fill="#ffd447"/><circle cx="8.2" cy="9.6" r="1.2" fill="#ffd447"/><circle cx="16" cy="9.6" r="1.2" fill="#ffd447"/><circle cx="18.8" cy="6.2" r="1.2" fill="#ffd447"/><path d="M9.6 14.4 L12 12.1 L14.4 14.4 L12 19.6 Z" fill="#43b3ff"/><path d="M10.6 14.2 L12 12.9 L13.4 14.2" fill="none"/>',
  goldmonkey: GOLD_MONKEY + '<path d="M10.2 17.4 Q12 18.6 13.8 17.4" fill="none"/>',
  grinmonkey: GOLD_MONKEY + '<path d="M8.2 15.4 Q12 21 15.8 15.4 Z" fill="#3a2210"/><path d="M9.2 15.6 H14.8 V17.1 H9.2 Z" fill="#fff"/>',
  stone: '<path d="M5.4 15.6 Q4.2 6.2 12 5.8 Q19.8 6.2 18.6 15.6 Q17.8 20.6 12 20.6 Q6.2 20.6 5.4 15.6 Z" fill="#d7452f"/><path d="M8.6 9.4 Q10.2 7.6 12.2 8" fill="none"/><path d="M4.4 4.2 L5.8 5.6 M19.6 4.2 L18.2 5.6 M12 1.8 V3.6" fill="none"/>',
  pearls: '<path d="M3 7 Q12 17 21 7" fill="none"/><circle cx="3" cy="7" r="1.6" fill="#fff8e6"/><circle cx="5.25" cy="9.2" r="1.6" fill="#fff8e6"/><circle cx="7.5" cy="10.75" r="1.6" fill="#fff8e6"/><circle cx="9.75" cy="11.7" r="1.6" fill="#fff8e6"/><circle cx="12" cy="12" r="1.6" fill="#fff8e6"/><circle cx="14.25" cy="11.7" r="1.6" fill="#fff8e6"/><circle cx="16.5" cy="10.75" r="1.6" fill="#fff8e6"/><circle cx="18.75" cy="9.2" r="1.6" fill="#fff8e6"/><circle cx="21" cy="7" r="1.6" fill="#fff8e6"/><path d="M10.6 17.4 L12 15.8 L13.4 17.4 L12 19.4 Z" fill="#ffc83d"/>',
  bigcoin: '<circle cx="12" cy="12" r="9.2" fill="#ffc83d"/><circle cx="12" cy="12" r="6.4" fill="none"/><path d="M12 7.2 L13.3 10.5 L16.8 10.7 L14.1 12.8 L15.1 16.2 L12 14.2 L8.9 16.2 L9.9 12.8 L7.2 10.7 L10.7 10.5 Z" fill="#fff0a0"/>',
  map: '<path d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z" fill="#f3e2b8"/><path d="M9 4V18M15 6V20" fill="none"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="#3a2210"/><rect x="14" y="5" width="4" height="14" rx="1" fill="#3a2210"/>',
  jump: '<path d="M12 4 L20 14 H15 V20 H9 V14 H4 Z" fill="#fff4c7"/>',
  throw: '<circle cx="12" cy="12" r="7" fill="#8a5a2b"/><circle cx="9.5" cy="9.5" r="1.8" fill="#c58f55"/>',
  use: '<circle cx="12" cy="12" r="6" fill="none"/><circle cx="12" cy="12" r="2.5" fill="#fff4c7"/>',
  checkpoint: '<path d="M6 3V21" fill="none"/><path d="M6 4 H18 L15 8.5 L18 13 H6 Z" fill="#ff4b3e"/>',
  arrow: '<path d="M12 2 L20 21 L12 16 L4 21 Z" fill="#e8473f"/>'
}

const TOAST_ICON = { treasure: 'coins', idol: 'sun', heart: 'heart', banana: 'banana', coconut: 'coconut', monkey: 'monkey', checkpoint: 'checkpoint' }
const MARK_ICON = { camp: 'camp', gate: 'gate', sun: 'sun', water: 'water', moon: 'moon', treasure: 'chest', monkey: 'monkey' }
const SPEAKER_ICON = { king: 'crown', sign: 'sign', hero: 'hero', parrot: 'parrot', monkey: 'monkey' }
const TREASURE_ICON = ['goblet', 'mask', 'ruby', 'necklace', 'goldmonkey', 'coins', 'chalice', 'mask2', 'stone', 'pearls', 'grinmonkey', 'bigcoin']

// Parchment with torn edges: a jagged square in SVG, seeded so it looks the same every time.
function parchmentSvg() {
  let s = 11
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const pts = []
  const side = (ax, ay, bx, by, nx, ny) => {
    const n = 16
    for (let i = 0; i < n; i++) {
      const t = i / n
      const j = (rnd() - 0.4) * 4
      pts.push([ax + (bx - ax) * t + nx * j, ay + (by - ay) * t + ny * j])
    }
  }
  side(0, 0, 100, 0, 0, -1)
  side(100, 0, 100, 100, 1, 0)
  side(100, 100, 0, 100, 0, 1)
  side(0, 100, 0, 0, -1, 0)
  const d = 'M' + pts.map((p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join(' L') + ' Z'
  return `<svg class="ck-parch-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ck-parch-base" d="${d}"/><path class="ck-parch-stain" d="${d}" transform="translate(2 2) scale(.96)"/></svg>`
}
const TAIL_SVG = '<svg class="ck-tail" viewBox="0 0 40 60" aria-hidden="true"><path d="M8 58 C4 42 28 40 25 26 C22 13 10 15 14 6" fill="none" stroke="#3a2210" stroke-width="11" stroke-linecap="round"/><path d="M8 58 C4 42 28 40 25 26 C22 13 10 15 14 6" fill="none" stroke="#c77b2c" stroke-width="5" stroke-linecap="round"/></svg>'

// Flags drawn as inline SVG (Windows does not show flag emoji). Union Jack for English, Dannebrog for Dansk.
const FLAG = {
  da: '<svg class="ck-flag-svg ck-fl-da" viewBox="0 0 37 28" aria-hidden="true"><rect width="37" height="28" fill="#c8102e"/><rect x="12" width="8" height="28" fill="#fff"/><rect y="10" width="37" height="8" fill="#fff"/></svg>',
  en: '<svg class="ck-flag-svg ck-fl-en" viewBox="0 0 60 30" aria-hidden="true"><rect width="60" height="30" fill="#012169"/><path d="M0 0 L60 30 M60 0 L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0 L60 30 M60 0 L0 30" stroke="#c8102e" stroke-width="2.5"/><path d="M30 0 V30 M0 15 H60" stroke="#fff" stroke-width="10"/><path d="M30 0 V30 M0 15 H60" stroke="#c8102e" stroke-width="6"/></svg>'
}
const svgIcon = (name) => `<svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[name] || ICON.coconut}</svg>`
const heartSvg = `<svg class="ck-heart-svg" viewBox="0 0 24 24" aria-hidden="true"><path class="ck-heart-base" d="${HEART_D}"/><path class="ck-heart-fill" d="${HEART_D}"/><path class="ck-heart-hl" d="M6.1 8.2 Q6.5 5.9 8.8 5.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".75"/></svg>`

const wrapAngle = (a) => ((a % TAU) + TAU + Math.PI) % TAU - Math.PI
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const pct = (v) => clamp(v, 0, 100).toFixed(2) + '%'
const distLabel = (d, T) => (d >= 1000 ? (d / 1000).toFixed(1) + ' ' + T('unit.km') : Math.round(d) + ' ' + T('unit.m'))

const CSS = `
.ck-root{position:absolute;inset:0;z-index:10;pointer-events:none;overflow:hidden;--ck-u:clamp(22px,4.6vh,48px);font-family:"Trebuchet MS","Segoe UI",system-ui,"Helvetica Neue",Arial,sans-serif;font-weight:900;color:#3a2210;line-height:1.15;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
@media (max-height:500px){.ck-root{--ck-u:clamp(18px,7vh,30px)}.ck-logo{font-size:clamp(34px,13vh,64px)}.ck-subtitle{margin:.2em 0 .8em;font-size:14px}.ck-menu{flex-direction:row;flex-wrap:wrap;justify-content:center;max-width:92vw}.ck-menu .ck-btn{min-width:0;font-size:16px;margin:4px}.ck-stats,.ck-corner{top:6px}.ck-compass{width:min(36vw,320px);height:52px;top:6px}.ck-card{top:30px}.ck-card.ck-mid,.ck-card.ck-tick{top:32px}.ck-mk{top:3px;width:24px;height:24px}.ck-mk-d{font-size:10px}}
.ck-root *{box-sizing:border-box}
.ck-hidden{display:none!important}
.ck-layer{position:absolute;inset:0}
.ck-ico{width:1em;height:1em;flex:none;display:block;overflow:visible}
.ck-ico *{stroke:#3a2210;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.ck-panel{position:relative;background:linear-gradient(#fbefd2,#ecd39c);border:4px solid #3a2210;border-radius:20px;box-shadow:0 7px 0 #3a2210,0 12px 24px rgba(0,0,0,.35);padding:clamp(14px,2.5vh,26px) clamp(16px,3vw,30px)}
.ck-btn{pointer-events:auto;font:inherit;font-weight:900;font-size:clamp(16px,3.2vh,28px);color:#3a2210;background:linear-gradient(#ffe68f,#f3b53c);border:4px solid #3a2210;border-radius:999px;padding:.4em 1.4em;margin:6px;box-shadow:0 6px 0 #3a2210;cursor:pointer;text-shadow:0 2px 0 #fff4c7;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease,filter .12s ease}
.ck-btn:hover{filter:brightness(1.07);transform:translateY(-2px)}
.ck-btn:active{transform:translateY(4px);box-shadow:0 2px 0 #3a2210}
.ck-btn:focus-visible,.ck-iconbtn:focus-visible,.ck-switch:focus-visible{outline:4px solid #fff;outline-offset:4px}
.ck-btn.ck-alt{background:linear-gradient(#f0dcae,#caa265)}
.ck-btn.ck-red{background:linear-gradient(#ff8a6e,#e0412f);color:#fff;text-shadow:0 2px 0 #7a1d12}
.ck-seg{display:inline-flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}
.ck-seg .ck-btn{margin:0;padding:.2em .8em;font-size:clamp(13px,2.4vh,18px);box-shadow:0 3px 0 #3a2210;background:linear-gradient(#f7e7bd,#e0c183)}
.ck-seg .ck-btn[aria-pressed="true"]{background:linear-gradient(#ffe68f,#f3b53c);box-shadow:inset 0 3px 0 rgba(255,255,255,.5),0 3px 0 #3a2210}
.ck-switch{pointer-events:auto;width:clamp(56px,8vh,70px);height:clamp(30px,4.6vh,38px);border:4px solid #3a2210;border-radius:999px;background:#c9b48a;position:relative;padding:0;cursor:pointer;box-shadow:inset 0 3px 0 rgba(0,0,0,.2)}
.ck-switch::after{content:"";position:absolute;top:50%;left:3px;width:calc(100% - 6px);height:0;border-radius:50%}
.ck-switch i{position:absolute;top:50%;left:4px;width:calc(50% - 6px);aspect-ratio:1;transform:translateY(-50%);border-radius:50%;background:#fff4c7;border:3px solid #3a2210;transition:left .15s ease}
.ck-switch[aria-pressed="true"]{background:#f3b53c}
.ck-switch[aria-pressed="true"] i{left:calc(50% + 2px)}
.ck-range{accent-color:#e8962a;width:min(44vw,240px);pointer-events:auto}
.ck-title,.ck-loading{pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.ck-title{background:radial-gradient(ellipse at 50% 40%,rgba(255,240,190,0) 30%,rgba(30,40,10,.55) 100%)}
.ck-logo{margin:0;font-size:clamp(40px,12vh,124px);letter-spacing:.02em;line-height:1;color:#ffd447;text-shadow:0 4px 0 #3a2210,4px 0 0 #3a2210,-4px 0 0 #3a2210,0 -4px 0 #3a2210,3px 3px 0 #3a2210,-3px 3px 0 #3a2210,3px -3px 0 #3a2210,-3px -3px 0 #3a2210,0 12px 22px rgba(0,0,0,.4)}
.ck-letter{display:inline-block;position:relative;color:#ffd447;animation:ck-bounce 1.5s cubic-bezier(.3,1.5,.5,1) infinite}
.ck-letter:nth-child(even){color:#ffb13b}
.ck-sp{display:inline-block;width:.3em}
.ck-letter-coco{width:.9em;height:.9em}
.ck-letter-coco .ck-ico{width:.95em;height:.95em;display:block;margin:0 auto;filter:drop-shadow(0 3px 0 #3a2210)}
.ck-tail{position:absolute;left:66%;top:-.3em;width:.6em;height:.95em;overflow:visible;transform-origin:30% 100%;animation:ck-tailwag 2.6s ease-in-out infinite;pointer-events:none}
.ck-tail svg{width:100%;height:100%;display:block;overflow:visible}
.ck-subtitle{margin:.4em 0 1.2em;font-size:clamp(14px,3vh,22px);color:#fff4c7;text-shadow:0 2px 0 #3a2210}
.ck-menu{pointer-events:none;display:flex;flex-direction:column;align-items:center}
.ck-menu .ck-btn{min-width:min(70vw,300px)}
.ck-flags{pointer-events:none;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 12px;margin-top:.9em;max-width:92vw}
.ck-flag{pointer-events:auto;font:inherit;font-weight:900;font-size:clamp(13px,2.4vh,17px);color:#3a2210;display:inline-flex;align-items:center;gap:.5em;min-height:44px;margin:0;padding:.3em .9em .3em .4em;background:linear-gradient(#f7e7bd,#e0c183);border:3px solid #3a2210;border-radius:999px;box-shadow:0 3px 0 #3a2210;cursor:pointer;opacity:.7;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease,opacity .12s ease}
.ck-flag:hover{opacity:.95;transform:translateY(-2px)}
.ck-flag:active{transform:translateY(3px);box-shadow:0 1px 0 #3a2210}
.ck-flag:focus-visible{outline:4px solid #fff;outline-offset:3px}
.ck-flag[aria-pressed="true"]{opacity:1;background:linear-gradient(#ffe68f,#f3b53c);box-shadow:inset 0 3px 0 rgba(255,255,255,.5),0 3px 0 #3a2210;outline:3px solid #fff;outline-offset:2px}
.ck-flag-svg{display:block;flex:none;height:1.3em;border:2px solid #3a2210;border-radius:3px;background:#fff}
.ck-flag-svg.ck-fl-da{width:1.72em}
.ck-flag-svg.ck-fl-en{width:2.6em}
.ck-flag-name{white-space:nowrap}
@media (min-width:900px) and (min-aspect-ratio:4/3){.ck-title{align-items:flex-end;padding-right:3vw;background:linear-gradient(90deg,rgba(30,40,10,0) 55%,rgba(30,40,10,.5) 100%)}.ck-title>*{width:min(37vw,700px)}.ck-title .ck-logo{font-size:min(12vh,4.1vw);white-space:nowrap}}
.ck-loading{background:radial-gradient(ellipse at 50% 35%,#7fcf5a 0%,#2f7d32 60%,#173d1a 100%);color:#fff4c7}
.ck-coco{position:relative;width:clamp(120px,28vh,240px);height:clamp(120px,28vh,240px);border-radius:50%;background:radial-gradient(circle at 35% 30%,#a8733c,#6b3f1b 70%);border:6px solid #3a2210;box-shadow:0 8px 0 #1d1108,inset -12px -14px 0 rgba(0,0,0,.25);overflow:hidden;animation:ck-bob 1.6s ease-in-out infinite}
.ck-coco-milk{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fffdf2,#f0e8cf);clip-path:inset(100% 0 0 0 round 50%);transition:clip-path .25s linear}
.ck-loadtext{margin-top:22px;font-size:clamp(16px,3.4vh,26px);text-shadow:0 3px 0 #1d3d12}
.ck-hud{pointer-events:none}
.ck-stats{position:absolute;left:clamp(8px,1.6vw,18px);top:clamp(8px,1.6vh,18px);display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.ck-hearts{display:flex;gap:4px}
.ck-heart{position:relative;width:var(--ck-u);height:var(--ck-u);display:block;filter:drop-shadow(0 3px 0 rgba(0,0,0,.25))}
.ck-heart-svg{width:100%;height:100%;display:block;overflow:visible}
.ck-heart-base{fill:#3a2210;stroke:#3a2210;stroke-width:4;stroke-linejoin:round}
.ck-heart-fill{fill:#ff4b3e}
.ck-heart.ck-half .ck-heart-fill{clip-path:inset(0 50% 0 0)}
.ck-heart.ck-empty .ck-heart-fill{fill:#6b5a48}
.ck-heart.ck-empty .ck-heart-hl{opacity:.2}
.ck-chips{display:flex;gap:6px;flex-wrap:wrap}
.ck-chip{display:flex;align-items:center;gap:6px;background:linear-gradient(#fff4d2,#f0d9a2);border:3px solid #3a2210;border-radius:999px;padding:2px 12px 2px 4px;box-shadow:0 3px 0 #3a2210;font-size:calc(var(--ck-u)*.55);min-width:calc(var(--ck-u)*1.9)}
.ck-chip .ck-ico{width:calc(var(--ck-u)*.85);height:calc(var(--ck-u)*.85)}
.ck-idols{display:flex;gap:6px}
.ck-idol{width:calc(var(--ck-u)*.95);height:calc(var(--ck-u)*.95);border:3px solid #3a2210;border-radius:50%;background:#f3e0b0;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #3a2210;filter:grayscale(1) brightness(.75);opacity:.6}
.ck-idol .ck-ico{width:70%;height:70%}
.ck-idol.ck-on{filter:none;opacity:1;background:#fff1c4;animation:ck-pop .5s ease-out}
.ck-corner{position:absolute;right:clamp(8px,1.6vw,18px);top:clamp(8px,1.6vh,18px);display:flex;gap:8px;pointer-events:none}
.ck-iconbtn{pointer-events:auto;width:calc(var(--ck-u)*1.3);height:calc(var(--ck-u)*1.3);border-radius:14px;border:4px solid #3a2210;background:linear-gradient(#ffe68f,#f0b03a);box-shadow:0 5px 0 #3a2210;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;touch-action:manipulation}
.ck-iconbtn .ck-ico{width:60%;height:60%}
.ck-iconbtn:active{transform:translateY(3px);box-shadow:0 2px 0 #3a2210}
.ck-fps{position:absolute;right:clamp(8px,1.6vw,18px);top:calc(var(--ck-u)*1.3 + 30px);color:#fff4c7;font-size:14px;text-shadow:0 2px 0 #1d1108}
.ck-compass{position:absolute;left:50%;top:clamp(8px,1.6vh,18px);transform:translateX(-50%);width:min(40vw,520px);height:62px;border:4px solid #3a2210;border-radius:16px;background:linear-gradient(#8a5a2b,#5b3816);box-shadow:0 5px 0 #3a2210;overflow:hidden}
.ck-strip{position:absolute;inset:0}
.ck-notch{position:absolute;left:50%;top:0;transform:translateX(-50%);width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-top:12px solid #ffc83d;z-index:2}
.ck-card{position:absolute;top:34px;width:10px;height:10px;transform:translate(-50%,-50%);border-radius:50%;background:#ffe9a8;box-shadow:0 0 0 2px #3a2210}
.ck-card.ck-north{width:0;height:0;top:18px;background:none;border-radius:0;box-shadow:none;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:14px solid #ff4b3e;filter:drop-shadow(1px 0 0 #3a2210) drop-shadow(-1px 0 0 #3a2210) drop-shadow(0 1px 0 #3a2210)}
.ck-card.ck-mid{width:6px;height:6px;top:36px;background:#e9c97a;box-shadow:0 0 0 1.5px #3a2210}
.ck-card.ck-tick{width:3px;height:9px;top:36px;border-radius:2px;background:#f3dfa6;box-shadow:none}
.ck-mk{position:absolute;top:4px;width:28px;height:28px;transform:translateX(-50%);border:3px solid #3a2210;border-radius:50%;background:#fff4c7;box-shadow:0 2px 0 #3a2210;display:flex;align-items:center;justify-content:center}
.ck-mk.ck-edge{opacity:.7}
.ck-mk-ico{width:100%;height:100%;display:flex;align-items:center;justify-content:center}
.ck-mk .ck-ico{width:80%;height:80%}
.ck-mk-d{position:absolute;top:100%;left:50%;transform:translateX(-50%);font-size:11px;white-space:nowrap;color:#fff4c7;text-shadow:0 2px 0 #1d1108}
.ck-k-treasure{background:#ffd45a}
.ck-k-sun{background:#ffe066}
.ck-k-moon{background:#e9e3ff}
.ck-k-water{background:#bfe6ff}
.ck-k-camp,.ck-k-gate,.ck-k-monkey{background:#fff4c7}
.ck-cross{position:absolute;left:50%;top:50%;width:28px;height:28px;transform:translate(-50%,-50%);border:3px solid rgba(255,255,255,.9);border-radius:50%;box-shadow:0 0 0 2px rgba(58,34,16,.7),inset 0 0 0 2px rgba(58,34,16,.5);opacity:0;transition:opacity .12s}
.ck-cross.ck-on{opacity:1}
.ck-prompt{position:absolute;left:50%;bottom:24%;transform:translateX(-50%) scale(.9);opacity:0;background:#3a2210;color:#ffe9a8;border:3px solid #ffc83d;border-radius:14px;padding:6px 16px;font-size:clamp(14px,2.8vh,20px);white-space:nowrap;box-shadow:0 4px 0 #1d1108;transition:opacity .15s,transform .15s}
.ck-prompt.ck-on{opacity:1;transform:translateX(-50%) scale(1)}
.ck-toasts{position:absolute;left:50%;top:30%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center}
.ck-toast{display:flex;align-items:center;gap:10px;background:linear-gradient(#fff6dc,#f2d795);border:4px solid #3a2210;border-radius:999px;padding:6px 18px 6px 8px;box-shadow:0 5px 0 #3a2210;font-size:clamp(15px,3vh,22px);animation:ck-pop .45s cubic-bezier(.2,1.6,.4,1);transition:opacity .3s,transform .3s}
.ck-toast .ck-ico{width:calc(var(--ck-u)*1.1);height:calc(var(--ck-u)*1.1)}
.ck-toast.ck-out{opacity:0;transform:translateY(-14px)}
.ck-say{position:absolute;left:50%;bottom:clamp(10px,4vh,40px);transform:translate(-50%,20px);display:flex;align-items:flex-end;gap:12px;width:min(90vw,680px);opacity:0;transition:opacity .25s,transform .25s;pointer-events:none}
.ck-say.ck-on{opacity:1;transform:translate(-50%,0)}
.ck-touch .ck-say{width:max(260px,min(calc(100vw - 500px),680px))}
.ck-speaker{flex:none;width:clamp(54px,11vh,96px);height:clamp(54px,11vh,96px);border:4px solid #3a2210;border-radius:50%;background:radial-gradient(#fff4c7,#e8c77f);box-shadow:0 5px 0 #3a2210;display:flex;align-items:center;justify-content:center}
.ck-speaker .ck-ico{width:70%;height:70%}
.ck-bubble{position:relative;flex:1;background:linear-gradient(#fffaea,#f5e2b2);border:4px solid #3a2210;border-radius:20px;padding:clamp(10px,2vh,16px) clamp(14px,2vw,22px);box-shadow:0 6px 0 #3a2210}
.ck-who{font-size:clamp(13px,2.4vh,18px);color:#b4500f;margin-bottom:2px;text-transform:uppercase;letter-spacing:.05em}
.ck-saytext{font-size:clamp(15px,3vh,22px);line-height:1.3}
.ck-found{position:absolute;left:50%;top:50%;width:min(80vw,340px);transform:translate(-50%,160vh) rotate(-10deg);opacity:0;background:linear-gradient(#fffaea,#f2d795);border:5px solid #3a2210;border-radius:18px;box-shadow:0 8px 0 #3a2210,0 14px 26px rgba(0,0,0,.35);padding:16px;text-align:center;transition:transform .7s cubic-bezier(.2,1.3,.4,1),opacity .3s}
.ck-found.ck-on{transform:translate(-50%,-50%) rotate(-2deg);opacity:1}
.ck-found-ico{width:min(40vw,150px);height:min(40vw,150px);margin:0 auto}
.ck-found-ico .ck-ico{width:100%;height:100%}
.ck-found-title{font-size:clamp(16px,3.4vh,26px);color:#7a3e10;margin-top:6px}
.ck-found-text{font-size:clamp(13px,2.6vh,18px);margin-top:6px;line-height:1.3}
.ck-hurt{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(255,40,30,0) 45%,rgba(220,20,20,.8) 100%);opacity:0;transition:opacity .15s}
.ck-hurt.ck-on{opacity:1}
.ck-wipe{position:absolute;inset:0;background:#1d1108;clip-path:circle(0% at 50% 50%);pointer-events:none;z-index:12}
.ck-modal,.ck-map,.ck-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;padding:12px}
.ck-modal{background:rgba(36,22,8,.55);z-index:30}
.ck-mpanel{width:min(94vw,560px);max-height:92vh;overflow:auto}
.ck-mtitle{margin:0 0 10px;font-size:clamp(20px,4vh,34px);color:#7a3e10;text-shadow:0 2px 0 #fff4c7}
.ck-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:3px dotted rgba(58,34,16,.35);font-size:clamp(14px,2.6vh,20px)}
.ck-row:last-child{border-bottom:0}
.ck-ctl{margin:8px 0;font-size:clamp(14px,2.6vh,19px)}
.ck-pausepanel{text-align:center}
.ck-pausepanel .ck-btn{min-width:min(60vw,280px)}
.ck-map{background:rgba(20,12,4,.62);z-index:15}
.ck-mappanel{display:flex;flex-direction:column;align-items:center;gap:8px;max-width:94vw}
.ck-mappanel{background:none;border:0;box-shadow:none;padding:0}
.ck-maptitle{font-size:clamp(18px,4vh,30px);color:#fff4c7;text-shadow:0 3px 0 #3a2210}
.ck-mapwrap{position:relative;padding:18px 22px;background:none;border:0;box-shadow:none}
.ck-parch{position:absolute;inset:-4px;z-index:0;pointer-events:none;filter:drop-shadow(0 7px 0 rgba(58,34,16,.85))}
.ck-parch-svg{width:100%;height:100%;display:block;overflow:visible}
.ck-parch-base{fill:#f5e1b0;stroke:#6b4422;stroke-width:3;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.ck-parch-stain{fill:rgba(150,100,40,.16)}
.ck-mapbox{position:relative;width:min(384px,72vmin);height:min(384px,72vmin);border:3px solid #5a3a1a;border-radius:10px;overflow:hidden;background:#c9e7f0}
.ck-mapcanvasbox{position:absolute;inset:0}
.ck-mapcanvas{width:100%;height:100%;display:block}
.ck-mapmarks{position:absolute;inset:0;pointer-events:none}
.ck-mapmark{position:absolute;width:clamp(22px,4.2vh,34px);height:clamp(22px,4.2vh,34px);transform:translate(-50%,-50%);border:3px solid #3a2210;border-radius:50%;background:#fff4c7;box-shadow:0 2px 0 #3a2210;display:flex;align-items:center;justify-content:center}
.ck-mapmark .ck-ico{width:70%;height:70%}
.ck-mapmark.ck-done{opacity:.45;filter:grayscale(1)}
.ck-player{position:absolute;width:clamp(24px,4.6vh,38px);height:clamp(24px,4.6vh,38px);transform:translate(-50%,-50%);pointer-events:none}
.ck-player .ck-ico{width:100%;height:100%}
.ck-end{background:rgba(40,25,8,.72);z-index:25}
.ck-endpanel{width:min(92vw,520px);text-align:center}
.ck-endtitle{font-size:clamp(28px,7vh,64px);line-height:1.05;color:#ffd447;text-shadow:0 4px 0 #3a2210,3px 3px 0 #3a2210,-3px 3px 0 #3a2210,3px -3px 0 #3a2210,-3px -3px 0 #3a2210}
.ck-endtext{font-size:clamp(15px,3vh,22px);line-height:1.35;margin:12px 0}
.ck-endstats{font-size:clamp(15px,3vh,22px);margin:8px 0}
.ck-touchlayer{pointer-events:none;z-index:5}
.ck-stick{position:absolute;left:clamp(10px,3vw,30px);bottom:clamp(10px,4vh,40px);width:clamp(120px,30vh,200px);height:clamp(120px,30vh,200px);border-radius:50%;background:rgba(255,244,199,.25);border:4px solid rgba(58,34,16,.75);pointer-events:auto;touch-action:none}
.ck-knob{position:absolute;left:50%;top:50%;width:44%;height:44%;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff6d0,#f0b03a);border:4px solid #3a2210;box-shadow:0 4px 0 #3a2210;pointer-events:none}
.ck-tbtns{position:absolute;right:clamp(10px,3vw,30px);bottom:clamp(10px,4vh,40px);display:flex;gap:12px;align-items:flex-end}
.ck-tbtn{pointer-events:auto;width:clamp(64px,15vh,96px);height:clamp(64px,15vh,96px);border-radius:50%;border:4px solid #3a2210;background:radial-gradient(circle at 35% 30%,#fff6d0,#f0b03a 70%);box-shadow:0 6px 0 #3a2210;display:flex;align-items:center;justify-content:center;padding:0;touch-action:none;cursor:pointer}
.ck-tbtn .ck-ico{width:55%;height:55%}
.ck-tbtn.ck-down{transform:translateY(4px);box-shadow:0 2px 0 #3a2210;filter:brightness(.92)}
@keyframes ck-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ck-bounce{0%,60%,100%{transform:translateY(0) scale(1,1)}12%{transform:translateY(-.06em) scale(1.03,.97)}30%{transform:translateY(-.22em) scale(.97,1.05)}46%{transform:translateY(0) scale(1.07,.9)}}
@keyframes ck-tailwag{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(12deg)}}
@keyframes ck-pop{0%{transform:scale(.6)}60%{transform:scale(1.12)}100%{transform:scale(1)}}
@media (min-width:1600px) and (min-height:900px){.ck-compass{width:min(40vw,600px);height:72px}.ck-card{top:40px}.ck-card.ck-north{top:24px}.ck-card.ck-mid,.ck-card.ck-tick{top:42px}.ck-mk{width:34px;height:34px;top:6px}.ck-mk-d{font-size:13px}}
@media (orientation:portrait) and (max-width:600px){.ck-logo{font-size:10vw}.ck-root .ck-saytext{font-size:15px;line-height:1.2}.ck-root .ck-speaker{width:52px;height:52px}.ck-say{gap:8px}.ck-prompt{white-space:normal;width:max-content;max-width:92vw;text-align:center}.ck-stick{width:34vw;height:34vw}.ck-compass{top:150px;width:92vw}.ck-touch .ck-prompt{bottom:calc(34vw + 50px)}.ck-touch .ck-say{bottom:calc(34vw + 110px);width:94vw}.ck-tbtns{gap:8px}.ck-tbtn{width:17vw;height:17vw}}
@media (prefers-reduced-motion:reduce){.ck-root *,.ck-root *::before,.ck-root *::after{animation:none!important;transition:none!important}}
`

export function createHud(root, options = {}) {
  const doc = root.ownerDocument || globalThis.document
  const on = typeof options.on === 'function' ? options.on : () => {}
  const touch = !!options.touch
  let lang = options.lang === 'da' ? 'da' : 'en'
  const cfg = Object.assign({ quality: 0, volume: 0.8, music: 0.7, effects: 0.7, steps: false, crickets: false, invertY: false, sensitivity: 1 }, options.settings)

  // Memo of last values written. A write happens only when a value differs from the last one.
  const memo = Object.create(null)
  const changed = (k, v) => {
    if (memo[k] === v) return false
    memo[k] = v
    return true
  }
  const vis = (k, el, shown) => {
    if (changed('v:' + k, !!shown)) {
      if (shown) el.classList.remove('ck-hidden')
      else el.classList.add('ck-hidden')
    }
  }
  const lit = (k, el, v) => {
    if (changed('l:' + k, !!v)) {
      if (v) el.classList.add('ck-on')
      else el.classList.remove('ck-on')
    }
  }
  const T = (k) => t(lang, k)
  const make = (tag, cls, html) => {
    const e = doc.createElement(tag)
    if (cls) e.className = cls
    if (html) e.innerHTML = html
    return e
  }
  const bound = [] // [element, key, 'text' | 'label'] re-translated by setLang
  const bind = (e, key, attr) => {
    bound.push([e, key, attr || 'text'])
    if (attr === 'label') e.setAttribute('aria-label', T(key))
    else if (attr === 'title') e.title = T(key)
    else e.textContent = T(key)
    return e
  }
  const button = (cls, key, fn) => {
    const b = bind(make('button', 'ck-btn ' + cls), key)
    b.addEventListener('click', fn)
    return b
  }
  const iconButton = (icon, key, fn) => {
    const b = make('button', 'ck-iconbtn', svgIcon(icon))
    bind(b, key, 'label')
    b.addEventListener('click', fn)
    return b
  }
  const focusEl = (e) => {
    if (e && typeof e.focus === 'function') e.focus()
  }
  const reduceMotion = () => {
    const w = doc.defaultView
    return !!(w && typeof w.matchMedia === 'function' && w.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }

  // Logo: one bouncing span per letter. The first O becomes a coconut, and the last letter gets a monkey tail.
  function fillLogo(el, text) {
    el.setAttribute('aria-label', text)
    while (el.firstChild) el.removeChild(el.firstChild)
    const chars = Array.from(text)
    let last = -1
    chars.forEach((ch, i) => {
      if (ch !== ' ') last = i
    })
    let coco = false
    chars.forEach((ch, i) => {
      if (ch === ' ') {
        el.appendChild(make('span', 'ck-sp'))
        return
      }
      const s = make('span', 'ck-letter')
      s.setAttribute('aria-hidden', 'true')
      s.style.animationDelay = (i * 0.11).toFixed(2) + 's'
      if (!coco && ch === 'O') {
        coco = true
        s.classList.add('ck-letter-coco')
        s.innerHTML = svgIcon('coconut')
      } else {
        s.textContent = ch
      }
      if (i === last) s.appendChild(make('span', 'ck-tail', TAIL_SVG))
      el.appendChild(s)
    })
  }

  root.classList.add('ck-root')
  if (touch) root.classList.add('ck-touch')
  root.setAttribute('lang', lang)
  const css = make('style')
  css.textContent = CSS
  root.appendChild(css)

  // Loading screen: a coconut whose milk rises with the fraction.
  const loadLayer = make('div', 'ck-layer ck-loading ck-hidden')
  const coco = make('div', 'ck-coco')
  const milk = make('div', 'ck-coco-milk')
  coco.appendChild(milk)
  const loadText = make('div', 'ck-loadtext')
  loadLayer.appendChild(coco)
  loadLayer.appendChild(loadText)
  let loadKey = 'load.shapes'

  // Title screen over the live scene.
  const titleLayer = make('div', 'ck-layer ck-title ck-hidden')
  const logo = make('h1', 'ck-logo')
  fillLogo(logo, T('title'))
  bound.push([logo, 'title', 'logo'])
  const subtitle = bind(make('p', 'ck-subtitle'), 'subtitle')
  const titleMenu = make('div', 'ck-menu')
  const btnStart = button('', 'start', () => on('start'))
  const btnContinue = button('', 'continue', () => on('continue'))
  const btnTitleSettings = button('ck-alt', 'settings', () => openModal('settings', btnTitleSettings))
  const btnTitleControls = button('ck-alt', 'controls', () => openModal('controls', btnTitleControls))
  titleMenu.appendChild(btnStart)
  titleMenu.appendChild(btnContinue)
  titleMenu.appendChild(btnTitleSettings)
  titleMenu.appendChild(btnTitleControls)
  titleLayer.appendChild(logo)
  titleLayer.appendChild(subtitle)
  titleLayer.appendChild(titleMenu)
  // Flag row on the title screen: the same choice as the settings control.
  const flagBtn = (code) => {
    const b = make('button', 'ck-flag', FLAG[code])
    b.appendChild(bind(make('span', 'ck-flag-name'), 'lang.' + code))
    bind(b, 'lang.pick.' + code, 'label')
    bind(b, 'lang.pick.' + code, 'title')
    b.addEventListener('click', () => chooseLang(code))
    return b
  }
  const flagDa = flagBtn('da')
  const flagEn = flagBtn('en')
  const flagRow = bind(make('div', 'ck-flags'), 'language', 'label')
  flagRow.setAttribute('role', 'group')
  flagRow.appendChild(flagDa)
  flagRow.appendChild(flagEn)
  titleLayer.appendChild(flagRow)

  // In-game HUD.
  const hudLayer = make('div', 'ck-layer ck-hud ck-hidden')
  const stats = make('div', 'ck-stats')
  const heartsBox = make('div', 'ck-hearts')
  const chips = make('div', 'ck-chips')
  const chip = (icon) => {
    const el = make('div', 'ck-chip', svgIcon(icon))
    const val = make('span', 'ck-chip-val')
    el.appendChild(val)
    chips.appendChild(el)
    return val
  }
  const coconutVal = chip('coconut')
  const bananaVal = chip('banana')
  const treasureVal = chip('coins')
  const idolsBox = make('div', 'ck-idols')
  const idolEls = ['sun', 'water', 'moon'].map((n) => {
    const e = make('div', 'ck-idol', svgIcon(n))
    idolsBox.appendChild(e)
    return e
  })
  stats.appendChild(heartsBox)
  stats.appendChild(chips)
  stats.appendChild(idolsBox)

  const corner = make('div', 'ck-corner')
  const mapBtn = iconButton('map', 'map', () => on('map'))
  const pauseBtn = iconButton('pause', 'control.pause', () => on('pause'))
  corner.appendChild(mapBtn)
  corner.appendChild(pauseBtn)
  const fpsEl = make('div', 'ck-fps ck-hidden')

  const compass = make('div', 'ck-compass')
  const strip = make('div', 'ck-strip')
  const notch = make('div', 'ck-notch')
  // Sixteen marks around the compass: north (red triangle), cardinals (gold dots), halves (small dots), the rest (ticks).
  const cards = []
  for (let i = 0; i < 16; i++) {
    const kind = i === 0 ? 'north' : i % 4 === 0 ? 'card' : i % 2 === 0 ? 'mid' : 'tick'
    const el = make('div', 'ck-card')
    strip.appendChild(el)
    cards.push({ angle: (i * Math.PI) / 8, kind, el, left: '', cls: '' })
  }
  compass.appendChild(strip)
  compass.appendChild(notch)
  const markers = []
  const markerEntry = (i) => {
    if (!markers[i]) {
      const el = make('div', 'ck-mk')
      const ico = make('span', 'ck-mk-ico')
      const lab = make('span', 'ck-mk-d')
      el.appendChild(ico)
      el.appendChild(lab)
      strip.appendChild(el)
      markers[i] = { el, ico, lab, kind: '', left: '', cls: '', label: '' }
    }
    return markers[i]
  }

  const hearts = []
  const ensureHearts = (n) => {
    while (hearts.length < n) {
      const el = make('span', 'ck-heart', heartSvg)
      heartsBox.appendChild(el)
      hearts.push({ el, state: '' })
    }
    while (hearts.length > n) {
      const h = hearts.pop()
      heartsBox.removeChild(h.el)
    }
  }

  const promptEl = make('div', 'ck-prompt')
  const cross = make('div', 'ck-cross')
  const toastBox = make('div', 'ck-toasts')
  const sayEl = make('div', 'ck-say')
  const speaker = make('div', 'ck-speaker')
  const bubble = make('div', 'ck-bubble')
  const who = make('div', 'ck-who')
  const saytext = make('div', 'ck-saytext')
  bubble.appendChild(who)
  bubble.appendChild(saytext)
  sayEl.appendChild(speaker)
  sayEl.appendChild(bubble)
  const foundEl = make('div', 'ck-found')
  const foundIco = make('div', 'ck-found-ico')
  const foundTitle = make('div', 'ck-found-title')
  const foundText = make('div', 'ck-found-text')
  foundEl.appendChild(foundIco)
  foundEl.appendChild(foundTitle)
  foundEl.appendChild(foundText)
  const hurtEl = make('div', 'ck-hurt')

  for (const e of [stats, corner, fpsEl, compass, cross, promptEl, toastBox, sayEl, foundEl, hurtEl]) hudLayer.appendChild(e)

  // Screen wipe (old cartoon circle).
  const wipeEl = make('div', 'ck-wipe')

  // Parchment map.
  const mapLayer = make('div', 'ck-map ck-hidden')
  const mapPanel = make('div', 'ck-panel ck-mappanel')
  const mapTitle = bind(make('div', 'ck-maptitle'), 'map')
  const mapWrap = make('div', 'ck-mapwrap')
  const mapBox = make('div', 'ck-mapbox')
  const canvasBox = make('div', 'ck-mapcanvasbox')
  const markBox = make('div', 'ck-mapmarks')
  const playerEl = make('div', 'ck-player', svgIcon('arrow'))
  mapBox.appendChild(canvasBox)
  mapBox.appendChild(markBox)
  mapBox.appendChild(playerEl)
  mapWrap.appendChild(make('div', 'ck-parch', parchmentSvg()))
  mapWrap.appendChild(mapBox)
  const mapClose = button('ck-alt', 'back', () => {
    closeMap()
    on('map')
  })
  mapPanel.appendChild(mapTitle)
  mapPanel.appendChild(mapWrap)
  mapPanel.appendChild(mapClose)
  mapLayer.appendChild(mapPanel)
  mapLayer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      mapClose.click()
    }
  })
  let mapCanvas = null
  let mapOpen = false

  // Pause menu.
  const pauseLayer = make('div', 'ck-modal ck-hidden')
  const pausePanel = make('div', 'ck-panel ck-mpanel ck-pausepanel')
  const pauseTitle = bind(make('div', 'ck-mtitle'), 'title')
  const btnResume = button('', 'resume', () => {
    pause(false)
    on('resume')
  })
  const btnPauseSettings = button('ck-alt', 'settings', () => openModal('settings', btnPauseSettings))
  const btnPauseControls = button('ck-alt', 'controls', () => openModal('controls', btnPauseControls))
  const btnPauseRestart = button('ck-red', 'restart', () => {
    pause(false)
    on('restart')
  })
  pausePanel.appendChild(pauseTitle)
  pausePanel.appendChild(btnResume)
  pausePanel.appendChild(btnPauseSettings)
  pausePanel.appendChild(btnPauseControls)
  pausePanel.appendChild(btnPauseRestart)
  pauseLayer.appendChild(pausePanel)
  pauseLayer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      btnResume.click()
    }
  })

  // Settings and controls, shown in one modal over the title or the pause menu.
  const modal = make('div', 'ck-modal ck-hidden')
  const mPanel = make('div', 'ck-panel ck-mpanel')
  const mTitle = make('div', 'ck-mtitle')
  const mBody = make('div')
  const mBack = button('ck-alt', 'back', () => closeModal())
  mPanel.appendChild(mTitle)
  mPanel.appendChild(mBody)
  mPanel.appendChild(mBack)
  modal.appendChild(mPanel)
  let mTitleKey = 'settings'
  let modalReturn = null
  let modalOpen = false

  const row = (labelKey, control) => {
    const r = make('div', 'ck-row')
    r.appendChild(bind(make('span', 'ck-label'), labelKey))
    r.appendChild(control)
    return r
  }
  const settingsBody = make('div')
  const qBtns = [0, 1, 2, 3].map((i) => {
    const b = bind(make('button', 'ck-btn'), 'quality.' + i)
    b.addEventListener('click', () => {
      cfg.quality = i
      syncSettings()
      on('quality', i)
    })
    return b
  })
  const qSeg = make('div', 'ck-seg')
  qBtns.forEach((b) => qSeg.appendChild(b))
  const loudness = ['volume', 'music', 'effects'].map((key) => {
    const r = bind(make('input', 'ck-range'), key, 'label')
    r.setAttribute('type', 'range')
    r.setAttribute('min', '0')
    r.setAttribute('max', '100')
    r.setAttribute('step', '1')
    r.addEventListener('input', () => {
      cfg[key] = Number(r.value) / 100
      on(key, cfg[key])
    })
    return [key, r]
  })
  const switches = ['steps', 'crickets', 'invertY'].map((key) => {
    const b = bind(make('button', 'ck-switch', '<i></i>'), key, 'label')
    b.addEventListener('click', () => {
      cfg[key] = !cfg[key]
      syncSettings()
      on(key, cfg[key])
    })
    return [key, b]
  })
  const langDa = bind(make('button', 'ck-btn'), 'lang.da')
  const langEn = bind(make('button', 'ck-btn'), 'lang.en')
  const langSeg = make('div', 'ck-seg')
  langSeg.appendChild(langDa)
  langSeg.appendChild(langEn)
  langDa.addEventListener('click', () => chooseLang('da'))
  langEn.addEventListener('click', () => chooseLang('en'))
  const sens = bind(make('input', 'ck-range'), 'sensitivity', 'label')
  sens.setAttribute('type', 'range')
  sens.setAttribute('min', '0.2')
  sens.setAttribute('max', '3')
  sens.setAttribute('step', '0.1')
  sens.addEventListener('input', () => {
    cfg.sensitivity = Number(sens.value)
    on('sensitivity', cfg.sensitivity)
  })
  settingsBody.appendChild(row('quality', qSeg))
  for (const [key, r] of loudness) settingsBody.appendChild(row(key, r))
  for (const [key, b] of switches.slice(0, 2)) settingsBody.appendChild(row(key, b))
  settingsBody.appendChild(row('language', langSeg))
  settingsBody.appendChild(row('invertY', switches[2][1]))
  settingsBody.appendChild(row('sensitivity', sens))

  const controlsBody = make('div')
  for (const k of ['control.move', 'control.look', 'control.jump', 'control.throw', 'control.use', 'control.map', 'control.pause']) {
    controlsBody.appendChild(bind(make('p', 'ck-ctl'), k))
  }

  function syncSettings() {
    qBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === cfg.quality)))
    for (const [key, b] of switches) b.setAttribute('aria-pressed', String(!!cfg[key]))
    for (const [code, b] of [['da', langDa], ['en', langEn], ['da', flagDa], ['en', flagEn]]) b.setAttribute('aria-pressed', String(lang === code))
    for (const [key, r] of loudness) r.value = String(Math.round(cfg[key] * 100))
    sens.value = String(cfg.sensitivity)
  }

  function openModal(kind, back) {
    mTitleKey = kind === 'controls' ? 'controls' : 'settings'
    mTitle.textContent = T(mTitleKey)
    while (mBody.firstChild) mBody.removeChild(mBody.firstChild)
    mBody.appendChild(mTitleKey === 'controls' ? controlsBody : settingsBody)
    syncSettings()
    modalReturn = back || null
    modalOpen = true
    vis('modal', modal, true)
    titleLayer.inert = pauseLayer.inert = true
    // The button is at the bottom; on a small screen the list must still open at the top.
    mBack.focus({ preventScroll: true })
    mPanel.scrollTop = 0
  }
  function closeModal() {
    if (!modalOpen) return
    modalOpen = false
    vis('modal', modal, false)
    titleLayer.inert = pauseLayer.inert = false
    focusEl(modalReturn)
    modalReturn = null
  }
  // Wherever the focus is: Escape closes the dialog first, and only the dialog.
  doc.addEventListener('keydown', (e) => {
    if (modalOpen && e.key === 'Escape') {
      e.stopPropagation()
      closeModal()
    }
  }, true)

  // End card.
  const endLayer = make('div', 'ck-end ck-hidden')
  const endPanel = make('div', 'ck-panel ck-endpanel')
  const endTitle = bind(make('div', 'ck-endtitle'), 'end.title')
  const endText = bind(make('p', 'ck-endtext'), 'end.text')
  const endStats = make('div', 'ck-endstats')
  const endResume = button('', 'explore', () => {
    vis('end', endLayer, false)
    on('resume')
  })
  const endRestart = button('ck-alt', 'restart', () => on('restart'))
  endPanel.appendChild(endTitle)
  endPanel.appendChild(endText)
  endPanel.appendChild(endStats)
  endPanel.appendChild(endResume)
  endPanel.appendChild(endRestart)
  endLayer.appendChild(endPanel)
  let endState = null

  // Touch controls, built on the first call to touchControls().
  const touchLayer = make('div', 'ck-layer ck-touchlayer ck-hidden')
  let touchFn = () => {}
  let touchBuilt = false

  root.appendChild(loadLayer)
  root.appendChild(titleLayer)
  root.appendChild(hudLayer)
  root.appendChild(wipeEl)
  root.appendChild(mapLayer)
  root.appendChild(endLayer)
  root.appendChild(touchLayer)
  root.appendChild(pauseLayer)
  root.appendChild(modal)

  wipeEl.style.clipPath = 'circle(0% at 50% 50%)'

  // ---- Screens ----

  function loading(fraction, key) {
    const f = clamp(Number(fraction) || 0, 0, 1)
    if (typeof key === 'string' && key !== loadKey) loadKey = key
    if (changed('load', f)) milk.style.clipPath = `inset(${((1 - f) * 100).toFixed(2)}% 0 0 0 round 50%)`
    if (changed('loadKey', loadKey)) loadText.textContent = T(loadKey)
    vis('loading', loadLayer, true)
    vis('title', titleLayer, false)
    vis('hud', hudLayer, false)
    vis('map', mapLayer, false)
    vis('end', endLayer, false)
    vis('pause', pauseLayer, false)
    closeModal()
  }

  function showTitle(opts) {
    const o = opts || {}
    vis('cont', btnContinue, !!o.hasSave)
    vis('loading', loadLayer, false)
    vis('hud', hudLayer, false)
    vis('map', mapLayer, false)
    vis('end', endLayer, false)
    vis('pause', pauseLayer, false)
    vis('title', titleLayer, true)
    closeModal()
    focusEl(btnStart)
  }

  function hideTitle() {
    vis('title', titleLayer, false)
    vis('loading', loadLayer, false)
    closeModal()
    vis('hud', hudLayer, true)
  }

  // ---- HUD, once per frame ----

  function update(s) {
    if (!s) return
    const maxH = Math.max(0, Math.round(s.maxHearts || 0))
    if (changed('maxH', maxH)) ensureHearts(maxH)
    const hp = Number(s.hearts) || 0
    for (let i = 0; i < hearts.length; i++) {
      const v = hp - i
      const st = v >= 1 ? 'full' : v >= 0.5 ? 'half' : 'empty'
      const h = hearts[i]
      if (h.state !== st) {
        h.state = st
        h.el.className = 'ck-heart ck-' + st
      }
    }
    if (changed('coconuts', s.coconuts | 0)) coconutVal.textContent = String(s.coconuts | 0)
    if (changed('bananas', s.bananas | 0)) bananaVal.textContent = String(s.bananas | 0)
    const tr = (s.treasures | 0) + '/' + (s.treasuresTotal | 0)
    if (changed('treasures', tr)) treasureVal.textContent = tr
    for (let i = 0; i < 3; i++) {
      const have = !!(s.idols && s.idols[i])
      if (changed('idol' + i, have)) idolEls[i].className = 'ck-idol' + (have ? ' ck-on' : '')
    }

    const h = Number(s.heading) || 0
    for (const c of cards) {
      const p = place(c.angle, h)
      if (c.left !== p.left) {
        c.left = p.left
        c.el.style.left = p.left
      }
      const cls = 'ck-card ck-' + c.kind + (p.edge ? ' ck-hidden' : '')
      if (c.cls !== cls) {
        c.cls = cls
        c.el.className = cls
      }
    }
    const list = Array.isArray(s.markers) ? s.markers : []
    const taken = [] // where a distance is already written: numbers never overlap
    for (let i = 0; i < list.length; i++) {
      const m = list[i]
      const e = markerEntry(i)
      if (e.kind !== m.kind) {
        e.kind = m.kind
        e.ico.innerHTML = svgIcon(MARK_ICON[m.kind] || 'chest')
      }
      const p = place(m.angle, h)
      if (e.left !== p.left) {
        e.left = p.left
        e.el.style.left = p.left
      }
      const cls = 'ck-mk ck-k-' + m.kind + (p.edge ? ' ck-edge' : '')
      if (e.cls !== cls) {
        e.cls = cls
        e.el.className = cls
      }
      const at = parseFloat(p.left)
      const free = !p.edge && taken.every((q) => Math.abs(q - at) > (innerWidth < 900 ? 18 : 11))
      if (free) taken.push(at)
      const label = free && Number.isFinite(m.dist) ? distLabel(m.dist, T) : ''
      if (e.label !== label) {
        e.label = label
        e.lab.textContent = label
      }
    }
    for (let i = list.length; i < markers.length; i++) {
      const e = markers[i]
      if (e.cls !== 'ck-hidden') {
        e.cls = 'ck-hidden'
        e.el.className = 'ck-mk ck-hidden'
      }
    }

    if (changed('prompt', s.prompt || null)) {
      if (s.prompt) {
        promptEl.textContent = T(s.prompt)
        lit('prompt', promptEl, true)
      } else {
        lit('prompt', promptEl, false)
      }
    }
    lit('aim', cross, s.aiming)

    const fps = s.fps == null ? null : Math.round(s.fps)
    if (changed('fps', fps)) {
      if (fps == null) {
        fpsEl.className = 'ck-fps ck-hidden'
      } else {
        fpsEl.className = 'ck-fps'
        fpsEl.textContent = T('fps') + ' ' + fps
      }
    }
  }

  // Position on the compass strip: the view spans 90 degrees either side of the heading. Markers behind are pinned to the ends, dimmed.
  function place(angle, heading) {
    const rel = wrapAngle(angle - heading)
    return {
      left: pct(clamp(50 + (rel / HALF_VIEW) * 50, 4, 96)),
      edge: Math.abs(rel) > HALF_VIEW
    }
  }

  // ---- Speech, toasts, found card, hurt flash, wipe ----

  let sayState = null
  let sayTimer = 0
  function renderSay() {
    if (!sayState) {
      lit('say', sayEl, false)
      return
    }
    const name = String(sayState.who).split('.')[1] || 'sign'
    who.textContent = T(sayState.who)
    saytext.textContent = T(sayState.key)
    speaker.innerHTML = svgIcon(SPEAKER_ICON[name] || 'sign')
    lit('say', sayEl, true)
  }
  function say(who_, key, seconds) {
    sayState = { who: String(who_ || 'who.sign'), key: String(key || '') }
    renderSay()
    clearTimeout(sayTimer)
    sayTimer = setTimeout(() => {
      sayState = null
      renderSay()
    }, Math.max(0.5, Number(seconds) || 4) * 1000)
  }

  const toastQueue = []
  let toastBusy = false
  function nextToast() {
    const item = toastQueue.shift()
    if (!item) {
      toastBusy = false
      return
    }
    toastBusy = true
    const e = make('div', 'ck-toast', svgIcon(TOAST_ICON[item.icon] || 'coconut'))
    const txt = make('span', 'ck-toast-text')
    txt.textContent = T(item.key)
    e.appendChild(txt)
    toastBox.appendChild(e)
    setTimeout(() => {
      e.classList.add('ck-out')
      setTimeout(() => {
        if (e.parentNode === toastBox) toastBox.removeChild(e)
        nextToast()
      }, 300)
    }, 1900)
  }
  function toast(key, icon) {
    toastQueue.push({ key: String(key), icon: String(icon || 'coconut') })
    if (!toastBusy) nextToast()
  }

  let foundIndex = null
  let foundTimer = 0
  function renderFound() {
    if (foundIndex == null) return
    const n = foundIndex
    foundIco.innerHTML = svgIcon(TREASURE_ICON[n])
    foundTitle.textContent = T('treasure.' + n)
    foundText.textContent = T('treasure.' + n + '.text')
  }
  function found(treasureIndex) {
    foundIndex = ((Math.floor(Number(treasureIndex) || 0) % 12) + 12) % 12
    renderFound()
    lit('found', foundEl, true)
    clearTimeout(foundTimer)
    foundTimer = setTimeout(() => lit('found', foundEl, false), 4000)
  }

  let hurtTimer = 0
  function hurt() {
    lit('hurt', hurtEl, true)
    clearTimeout(hurtTimer)
    hurtTimer = setTimeout(() => lit('hurt', hurtEl, false), 450)
  }

  // closed true: the dark circle grows to cover the screen. false: it shrinks away.
  function wipe(closed, ms) {
    const dur = reduceMotion() ? 0 : Math.max(0, Number(ms) || 600)
    const from = closed ? 0 : 80
    const to = closed ? 80 : 0
    return new Promise((resolve) => {
      wipeEl.style.transition = 'none'
      wipeEl.style.clipPath = `circle(${from}% at 50% 50%)`
      setTimeout(() => {
        wipeEl.style.transition = dur ? `clip-path ${dur}ms ease-in-out` : 'none'
        wipeEl.style.clipPath = `circle(${to}% at 50% 50%)`
        setTimeout(resolve, dur + 30)
      }, 30)
    })
  }

  // ---- Map ----

  function openMap(st) {
    const state = st || {}
    const size = Math.max(120, Math.round(Number(state.size) || 384))
    const dim = `min(max(${size}px, 62vmin), 80vmin, max(140px, 100vh - 170px))`
    if (changed('mapDim', dim)) {
      mapBox.style.width = dim
      mapBox.style.height = dim
    }
    if (mapCanvas !== (state.canvas || null)) {
      mapCanvas = state.canvas || null
      while (canvasBox.firstChild) canvasBox.removeChild(canvasBox.firstChild)
      if (mapCanvas) {
        mapCanvas.classList.add('ck-mapcanvas')
        canvasBox.appendChild(mapCanvas)
      }
    }
    const ext = Number(state.extent) > 0 ? Number(state.extent) : 300
    const marks = Array.isArray(state.marks) ? state.marks : []
    const sig = ext + ';' + marks.map((m) => [m.kind, m.x, m.z, m.done ? 1 : 0].join(',')).join('|')
    if (changed('mapSig', sig)) {
      while (markBox.firstChild) markBox.removeChild(markBox.firstChild)
      for (const m of marks) {
        const e = make('div', 'ck-mapmark ck-k-' + m.kind + (m.done ? ' ck-done' : ''), svgIcon(MARK_ICON[m.kind] || 'chest'))
        e.style.left = pct(50 + ((Number(m.x) || 0) / ext) * 50)
        e.style.top = pct(50 + ((Number(m.z) || 0) / ext) * 50)
        markBox.appendChild(e)
      }
    }
    const p = state.player
    if (p) {
      const left = pct(50 + ((Number(p.x) || 0) / ext) * 50)
      const top = pct(50 + ((Number(p.z) || 0) / ext) * 50)
      const deg = ((Number(p.heading) || 0) * 180) / Math.PI
      const key = left + '|' + top + '|' + deg.toFixed(1)
      if (changed('mapPlayer', key)) {
        playerEl.style.left = left
        playerEl.style.top = top
        playerEl.style.transform = `translate(-50%,-50%) rotate(${deg.toFixed(1)}deg)`
      }
    }
    mapOpen = true
    vis('map', mapLayer, true)
    focusEl(mapClose)
  }

  function closeMap() {
    mapOpen = false
    vis('map', mapLayer, false)
  }

  // ---- Pause, ending ----

  function pause(open) {
    vis('pause', pauseLayer, !!open)
    if (open) focusEl(btnResume)
    else closeModal()
  }

  function renderEnd() {
    if (!endState) return
    while (endStats.firstChild) endStats.removeChild(endStats.firstChild)
    const a = make('div')
    a.textContent = T('end.time') + ': ' + endState.minutes + ' ' + T('unit.min')
    const b = make('div')
    b.textContent = T('end.treasures') + ': ' + endState.treasures + '/' + endState.total
    endStats.appendChild(a)
    endStats.appendChild(b)
  }
  function ending(st) {
    const o = st || {}
    endState = {
      minutes: Math.max(0, Math.round(Number(o.minutes) || 0)),
      treasures: o.treasures | 0,
      total: o.treasuresTotal | 0
    }
    renderEnd()
    vis('end', endLayer, true)
    focusEl(endResume)
  }

  // ---- Touch ----

  function touchControls(handler) {
    touchFn = typeof handler === 'function' ? handler : () => {}
    vis('touch', touchLayer, true)
    if (touchBuilt) return
    touchBuilt = true

    const stick = make('div', 'ck-stick')
    const knob = make('div', 'ck-knob')
    stick.appendChild(knob)
    let sid = null
    const moveStick = (e) => {
      const r = stick.getBoundingClientRect()
      const R = Math.max(1, r.width / 2)
      let dx = e.clientX - (r.left + R)
      let dy = e.clientY - (r.top + R)
      const lim = R * 0.7
      const len = Math.hypot(dx, dy)
      if (len > lim) {
        dx *= lim / len
        dy *= lim / len
      }
      knob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px),calc(-50% + ${dy.toFixed(1)}px))`
      touchFn({ x: dx / lim, y: -dy / lim })
    }
    const endStick = (e) => {
      if (e.pointerId !== sid) return
      sid = null
      knob.style.transform = 'translate(-50%,-50%)'
      touchFn({ x: 0, y: 0 })
    }
    stick.addEventListener('pointerdown', (e) => {
      sid = e.pointerId
      if (stick.setPointerCapture) stick.setPointerCapture(e.pointerId)
      moveStick(e)
    })
    stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === sid) moveStick(e)
    })
    stick.addEventListener('pointerup', endStick)
    stick.addEventListener('pointercancel', endStick)

    const tbox = make('div', 'ck-tbtns')
    const tbtn = (name, icon, labelKey) => {
      const b = make('button', 'ck-tbtn', svgIcon(icon))
      bind(b, labelKey, 'label')
      const press = (v) => {
        if (!changed('t:' + name, v)) return
        if (v) b.classList.add('ck-down')
        else b.classList.remove('ck-down')
        touchFn({ [name]: v })
      }
      b.addEventListener('pointerdown', (e) => {
        if (b.setPointerCapture) b.setPointerCapture(e.pointerId)
        press(true)
      })
      b.addEventListener('pointerup', () => press(false))
      b.addEventListener('pointercancel', () => press(false))
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') press(true)
      })
      b.addEventListener('keyup', (e) => {
        if (e.key === 'Enter' || e.key === ' ') press(false)
      })
      return b
    }
    tbox.appendChild(tbtn('throw', 'throw', 'control.throw'))
    tbox.appendChild(tbtn('use', 'use', 'control.use'))
    tbox.appendChild(tbtn('jump', 'jump', 'control.jump'))
    touchLayer.appendChild(stick)
    touchLayer.appendChild(tbox)
  }

  // ---- Language ----

  function chooseLang(l) {
    setLang(l)
    on('lang', lang)
  }

  function setLang(l) {
    if (l !== 'da' && l !== 'en') return
    if (l === lang) return
    lang = l
    root.setAttribute('lang', lang)
    for (const [e, key, attr] of bound) {
      if (attr === 'label') e.setAttribute('aria-label', T(key))
      else if (attr === 'title') e.title = T(key)
      else if (attr === 'logo') fillLogo(e, T(key))
      else e.textContent = T(key)
    }
    mTitle.textContent = T(mTitleKey)
    loadText.textContent = T(loadKey)
    for (const k of Object.keys(memo)) delete memo[k]
    syncSettings()
    renderSay()
    renderFound()
    renderEnd()
  }

  syncSettings()

  return {
    loading,
    showTitle,
    hideTitle,
    update,
    say,
    toast,
    found,
    hurt,
    wipe,
    openMap,
    closeMap,
    pause,
    ending,
    touchControls,
    setLang
  }
}
