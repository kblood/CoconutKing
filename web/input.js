// Keyboard, mouse, touch and gamepad become one small set of numbers.
export function createInput(canvas, { onPause, onMap, onAny }) {
  const keys = new Set(), st = { x: 0, y: 0, lookX: 0, lookY: 0, jump: 0, throw: 0, use: 0, sensitivity: 1, invert: false, active: false, locked: false, pad: false }
  // A press shorter than a frame still counts.
  const tap = { jump: 0, throw: 0, use: 0 }, held = { jump: 0, throw: 0, use: 0 }, touch = { x: 0, y: 0 }; let edge = 0, noLock = false, padWas = {}
  const map = { Space: 'jump', KeyE: 'use', Enter: 'use', KeyF: 'throw', ControlLeft: 'throw' }
  addEventListener('keydown', e => {
    onAny?.(); if (e.repeat) { if (st.active && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault(); return }
    if (e.code === 'KeyM' || (e.code === 'Tab' && st.active)) { onMap(); e.preventDefault(); return } if (e.code === 'Escape' || e.code === 'KeyP') { onPause(); return }
    if (!st.active) return; keys.add(e.code); const m = map[e.code]; if (m) { held[m] = 1; tap[m] = 1; e.preventDefault() } if (e.code.startsWith('Arrow')) e.preventDefault()
  })
  addEventListener('keyup', e => { keys.delete(e.code); const m = map[e.code]; if (m) held[m] = 0 })
  addEventListener('blur', () => { keys.clear(); held.jump = held.throw = held.use = 0; edge = 0 })
  const lock = () => { if (noLock || document.pointerLockElement === canvas || !canvas.requestPointerLock) return; try { const p = canvas.requestPointerLock(); p?.catch?.(() => { noLock = true }) } catch { noLock = true } }
  document.addEventListener('pointerlockerror', () => { noLock = true })
  document.addEventListener('pointerlockchange', () => { const now = document.pointerLockElement === canvas; if (st.locked && !now && st.active) onPause(true); st.locked = now })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  const fingers = new Map()
  canvas.addEventListener('pointerdown', e => {
    onAny?.(); if (!st.active) return
    if (e.pointerType === 'mouse') { if (!st.locked && !noLock) { lock(); return } if (e.button === 0) { held.throw = 1; tap.throw = 1 } else if (e.button === 2) { held.use = 1; tap.use = 1 } return }
    fingers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture?.(e.pointerId)
  })
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse') { if (e.button === 0) held.throw = 0; else if (e.button === 2) held.use = 0 } fingers.delete(e.pointerId) }); addEventListener('pointercancel', e => fingers.delete(e.pointerId))
  let mx = 0, my = 0
  canvas.addEventListener('pointermove', e => {
    if (!st.active) return
    if (e.pointerType === 'mouse') { if (st.locked || noLock) { if (Math.abs(e.movementX) < 400) { mx += e.movementX; my += e.movementY } } if (noLock && !st.locked) { const q = e.clientX / innerWidth; edge = q < .07 ? -(1 - q / .07) : q > .93 ? 1 - (1 - q) / .07 : 0 } return }
    const f = fingers.get(e.pointerId); if (f) { mx += (e.clientX - f[0]) * 1.9; my += (e.clientY - f[1]) * 1.9; f[0] = e.clientX; f[1] = e.clientY }
  })
  canvas.addEventListener('pointerleave', () => { edge = 0 })
  st.touch = h => { if ('x' in h) { touch.x = h.x; touch.y = h.y } for (const k of ['jump', 'throw', 'use']) if (k in h) { held[k] = h[k] ? 1 : 0; if (h[k]) { tap[k] = 1; onAny?.() } } }
  st.lock = lock; st.unlock = () => { if (document.pointerLockElement) document.exitPointerLock() }
  st.start = () => { st.active = true; tap.jump = tap.throw = tap.use = 0 }; st.stop = () => { st.active = false; keys.clear(); held.jump = held.throw = held.use = 0; mx = my = edge = 0 }
  const k = (...c) => c.some(q => keys.has(q)) ? 1 : 0
  st.read = dt => {
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + touch.x, y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + touch.y, lx = mx * .0024, ly = my * .0024, jump = held.jump | tap.jump, thr = held.throw | tap.throw, use = held.use | tap.use; mx = my = 0; tap.jump = tap.throw = tap.use = 0
    lx += (edge + k('KeyL') - k('KeyJ')) * 2.4 * dt; ly += (k('KeyK') - k('KeyI')) * 1.6 * dt
    st.pad = false
    for (const p of navigator.getGamepads?.() || []) {
      if (!p || !p.connected || p.axes.length < 2) continue; const dead = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, b = i => p.buttons[i]?.pressed ? 1 : 0, hit = i => { const n = b(i), r = n && !padWas[i]; padWas[i] = n; return r }
      x += dead(p.axes[0]) + b(15) - b(14); y -= dead(p.axes[1]) + b(13) - b(12); const rx = dead(p.axes[2] || 0), ry = dead(p.axes[3] || 0); lx += rx * Math.abs(rx) * 3.4 * dt; ly += ry * Math.abs(ry) * 2.2 * dt
      jump |= b(0); use |= b(1); thr |= b(2) | b(7); if (hit(3) || hit(8)) onMap(); if (hit(9)) onPause(); if (rx || ry || dead(p.axes[0]) || b(0)) st.pad = p; break
    }
    if (!st.active) { x = y = lx = ly = 0; jump = thr = use = 0 }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l }
    st.x = x; st.y = y; st.lookX = lx * st.sensitivity; st.lookY = ly * st.sensitivity * (st.invert ? -1 : 1); st.jump = jump ? 1 : 0; st.throw = thr ? 1 : 0; st.use = use ? 1 : 0; return st
  }
  return st
}
