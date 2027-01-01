# What the interface must offer

`web/hud.js` is an ES module without dependencies. It builds its own DOM in the element it is given and its own `<style>`.
Everything drawn (hearts, coconut, banana, idols, compass, map, title) is CSS or inline SVG, no image files and no web fonts.
Look: a warm animated adventure film: parchment, rope, carved wood, gold; chunky rounded letters (font stack of system fonts with weight 900),
thick dark-brown outlines, small bouncy animations. Must read well on top of a bright green jungle, on a phone in landscape and on a big screen.

```js
import { createHud } from './hud.js'
const hud = createHud(rootElement, { lang: 'da', touch: false, on })   // on(name, value) reports what the player chose
```
`on` is called with: `('start')`, `('continue')`, `('restart')`, `('resume')`, `('pause')`, `('quality', 0..3)` (0 high, 3 minimal), `('volume', 0..1)`,
`('music', 0..1)`, `('effects', 0..1)`, `('steps', bool)`, `('crickets', bool)`, `('lang', 'da'|'en')`, `('invertY', bool)`, `('sensitivity', 0.2..3)`, `('map')`.

Methods:
- `hud.loading(fraction, key)` a loading screen with a coconut that fills up; `key` is a string key.
- `hud.showTitle({ hasSave })` the title screen over the live 3D scene: the logo KOKOSKONGEN (THE COCONUT KING in English), start, continue (only with a save),
  settings, and the controls. `hud.hideTitle()`.
- `hud.update(s)` every frame, so touch the DOM only when a value changed. `s = { hearts, maxHearts, coconuts, bananas, treasures, treasuresTotal,
  idols: [bool, bool, bool] (sun, water, moon), heading (radians, 0 = north, clockwise), markers: [{ kind: 'camp'|'gate'|'sun'|'water'|'moon'|'treasure'|'monkey', angle (radians, same as heading), dist (metres) }],
  prompt: key or null, aiming: bool, fps: number or null }`. The compass is a strip or dial at the top with the markers on it.
- `hud.say(speakerKey, textKey, seconds)` a speech bubble at the bottom; a new one replaces the old. `hud.toast(textKey, icon)` a short message that queues:
  icon is `'treasure'|'idol'|'heart'|'banana'|'coconut'|'monkey'|'checkpoint'`.
- `hud.found(treasureIndex)` a treasure card flies in: the drawing, the name `treasure.<i>` and the text `treasure.<i>.text`, leaves by itself after 4 s.
- `hud.hurt()` a red flash at the edges. `hud.wipe(closed, ms)` returns a promise: a circle of dark closes or opens, like an old cartoon.
- `hud.openMap(state)` / `hud.closeMap()` the parchment map: `state = { canvas (a square canvas with the island, north up), player: { x, z, heading }, marks: [{ kind, x, z, done }], size: 384 }`; world x is east, z is SOUTH (positive z is down on the map), 0,0 is the middle.
- `hud.pause(open)` the pause menu with settings, controls, restart. `hud.ending({ minutes, treasures, treasuresTotal })` the last card.
- `hud.touchControls(handler)` only on touch screens: left stick, buttons for jump, throw and use; calls `handler({ x, y })`, `handler({ jump: bool })`, `handler({ throw: bool })`, `handler({ use: bool })`.
- `hud.setLang(lang)`.

Keys and buttons must work with keyboard focus. Respect `prefers-reduced-motion`.

`web/strings.js` exports `strings = { da: { key: text }, en: { ... } }` and `t(lang, key)` (falls back to English, then to the key). Danish is written by hand,
natural and playful with æ, ø, å; English likewise. Both languages have every key.
Keys: `title`, `subtitle`, `start`, `continue`, `restart`, `resume`, `settings`, `controls`, `quality`, `quality.0..3`, `volume`, `music`, `effects`, `steps`, `crickets`, `language`, `invertY`,
`sensitivity`, `map`, `back`, `fps`, `load.shapes`, `load.island`, `load.sound`, `load.ready`; `control.move`, `.look`, `.jump`, `.throw`, `.use`, `.map`, `.pause`
(WASD, mouse, Space, left mouse button, E, M, Esc; also gamepad);
`prompt.dig`, `prompt.open`, `prompt.feed`, `prompt.take`, `prompt.talk`, `prompt.grab` (grab the liana), `prompt.release` (let go), `prompt.place` (place the idol);
speakers `who.king`, `who.sign`, `who.hero`, `who.parrot`;
`king.hello` (I am the Coconut King. Three idols are missing from my gate: the Sun, the Water and the Moon. Bring them, and I open the treasure vault),
`king.sun` (north: the Sun Temple, mind the holes in the walls), `king.water` (west: behind the waterfall; feed the three stone mouths with coconuts),
`king.moon` (east: over the ravine; the lianas hold, mostly), `king.one`, `king.two` (after one and two idols), `king.open` (the gate opens), `king.party` (the end);
`sign.beach` (coconuts lie under the palms), `sign.camp` (monkeys throw, throw back; a hungry monkey knows where treasure is), `sign.sun`, `sign.water`, `sign.moon`;
`hero.boulder` (run!), `hero.nococonut`, `hero.nobanana`, `hero.idol`, `hero.deep` (too deep), `monkey.dizzy`, `monkey.friend` (follow me!), `monkey.here`;
toasts `got.coconut`, `got.banana`, `got.heart`, `got.checkpoint`, `got.idol.0..2`, `got.treasure`, `got.all`; `end.title`, `end.text`, `end.time`, `end.treasures`;
`treasure.0` to `treasure.11` with `.text`: twelve funny invented treasures (a goblet, a mask, a ruby, a necklace, a golden monkey and a pile of coins repeat as shapes, with different names and one-line stories).
