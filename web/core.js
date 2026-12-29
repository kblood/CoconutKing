// The Blood program and its memory. Used by the page, by its workers and by the tests.
export const GRID = 385, HALF = 192, CELLS = 24, KINDS = 83, COLS = 12, SEED = 7
export const VERT_BYTES = 24, INST_BYTES = 64, DOT_BYTES = 32, EVENT_BYTES = 28
export const MAX_INST = 26000, MAX_STATIC = 14000, MAX_DOTS = 1100, BONES = 17 * 16
// Names of the single numbers in `view`, from 48 on.
const NAMES = ['fallOpen', 'time', 'hearts', 'nuts', 'bananas', 'found', 'idols', 'prompt', 'mood', 'camYaw', 'phase', 'aimOn', 'heroYaw', 'insts', 'batches', 'shadows',
  'dots', 'events', 'gate', 'clock', 'shown', 'draws', 'speed', 'rumble', 'fallLoud', 'indoors', 'fed', 'act', 'kingT', 'bridge', 'ball', 'told']

export async function start(module) {
  const instance = await WebAssembly.instantiate(module, {})
  return new Core(instance.exports)
}
export class Core {
  constructor(e) { this.e = e; this.bytes = -1 }
  alloc(n) { const p = this.e.blood_alloc(n, 16) >>> 0; if (!p) throw new Error('no memory'); return p }
  // Memory can move when it grows, so views are made afresh when needed.
  look() {
    const b = this.e.memory.buffer
    if (b.byteLength !== this.bytes) { this.bytes = b.byteLength; this.u8 = new Uint8Array(b); this.f32 = new Float32Array(b); this.u32 = new Uint32Array(b) }
    return this
  }
  // Says what the Blood program tripped over.
  run(f) {
    try { return f() } catch (err) {
      try { const p = this.e.__blood_last_trap_ptr?.() >>> 0; this.bytes = -1; this.look(); let s = ''; for (let i = p; p && this.u8[i] && s.length < 300; i++) s += String.fromCharCode(this.u8[i]); if (s) err.message += ' | ' + s } catch {}
      throw err
    }
  }
  model(kind, lod) {
    const V = 90000, I = 300000
    this.mv ??= this.alloc(V * VERT_BYTES); this.mi ??= this.alloc(I * 4); this.mn ??= this.alloc(8)
    this.run(() => this.e.ck_model(kind, lod, this.mv, V, this.mi, I, this.mn, 2)); this.look()
    const nv = this.u32[this.mn >> 2], ni = this.u32[(this.mn >> 2) + 1]
    if (nv > V || ni > I) throw new Error(`model ${kind}/${lod} is too large: ${nv} ${ni}`)
    return { kind, lod, verts: this.u8.slice(this.mv, this.mv + nv * VERT_BYTES), idx: this.u32.slice(this.mi >> 2, (this.mi >> 2) + ni) }
  }
  sound(id) {
    const n = 32000 * 60; this.ms ??= this.alloc(n * 4)
    const len = this.run(() => this.e.ck_sound(id, this.ms, n)) >>> 0; this.look()
    return this.f32.slice(this.ms >> 2, (this.ms >> 2) + Math.min(len, n))
  }
  terrain() {
    const G = GRID * GRID; this.hs = this.alloc(G * 4); this.sp = this.alloc(G * 4); this.sh = this.alloc(G * 4)
    this.run(() => this.e.ck_terrain(SEED, this.hs, G, this.sp, G, this.sh, G)); this.look()
    return { heights: this.f32.slice(this.hs >> 2, (this.hs >> 2) + G), splat: this.u8.slice(this.sp, this.sp + G * 4), shape: this.u8.slice(this.sh, this.sh + G * 4) }
  }
  // Everything the running game needs; `t` is a terrain made elsewhere.
  prepare(t) {
    const G = GRID * GRID, a = n => this.alloc(n)
    this.G = G; this.hs = a(G * 4); this.sp = a(G * 4); this.st = a(MAX_STATIC * 32); this.cs = a(577 * 4); this.ks = a(KINDS * COLS * 4)
    this.keys = a(MAX_INST * 8); this.out = a(MAX_INST * INST_BYTES); this.batch = a(498 * 16); this.bones = a(BONES * 48); this.dots = a(MAX_DOTS * DOT_BYTES)
    this.evs = a(48 * EVENT_BYTES); this.view = a(96 * 4); this.inp = a(16 * 4); this.sav = a(16 * 4)
    this.size = this.e.ck_state_size() >>> 0; this.g = a(this.size); this.look()
    this.u8.fill(0, this.g, this.g + this.size); this.f32.set(t.heights, this.hs >> 2); this.u8.set(t.splat, this.sp)
    this.statics = this.run(() => this.e.ck_place(SEED, this.hs, G, this.sp, G, this.st, MAX_STATIC, this.cs, 577)) >>> 0
    this.run(() => this.e.ck_rules(this.ks, KINDS * COLS)); this.look()
  }
  // Radius, lowest and highest point of a model.
  bounds(kind, r, lo, hi) { this.look(); const o = (this.ks >> 2) + kind * COLS; this.f32[o + 8] = r; this.f32[o + 9] = lo; this.f32[o + 10] = hi }
  get world() { return [this.hs, this.G, this.st, this.statics, this.cs, 577, this.ks, KINDS * COLS] }
  init() { this.run(() => this.e.ck_init(this.g, 1, ...this.world)) }
  begin() { this.run(() => this.e.ck_begin(this.g, 1)) }
  save() { this.e.ck_save(this.g, 1, this.sav, 16); this.look(); return [...this.f32.subarray(this.sav >> 2, (this.sav >> 2) + 16)] }
  load(list) { this.look(); this.f32.set(list, this.sav >> 2); this.e.ck_load(this.g, 1, this.sav, 16) }
  // input: [dt, aspect, x, y, lookX, lookY, jump, throw, use, fov, shadow half, shadow texels, distance factor]
  frame(input) {
    this.look(); this.f32.set(input, this.inp >> 2)
    this.run(() => this.e.ck_frame(this.g, 1, this.inp, 16, ...this.world, this.keys, MAX_INST * 2, this.out, MAX_INST, this.batch, 498 * 4, this.bones, BONES * 12, this.dots, MAX_DOTS, this.evs, 48, this.view, 96))
    this.look()
    const v = this.f32.subarray(this.view >> 2, (this.view >> 2) + 96), s = this.s ??= {}
    for (let i = 0; i < NAMES.length; i++) s[NAMES[i]] = v[48 + i]
    s.v = v; s.eye = v.subarray(32, 35); s.hero = v.subarray(35, 38); s.dir = v.subarray(38, 41)
    return s
  }
  events() {
    const list = []
    for (let i = 0; i < this.s.events; i++) { const o = (this.evs >> 2) + i * 7; list.push({ id: this.u32[o], a: this.u32[o + 1], b: this.u32[o + 2], v: this.f32[o + 3], x: this.f32[o + 4], y: this.f32[o + 5], z: this.f32[o + 6] }) }
    return list
  }
}
