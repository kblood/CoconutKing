// Draws what the Blood program hands over. WebGL2, no libraries.
import * as S from './shaders.js'
import { GRID, VERT_BYTES, INST_BYTES, DOT_BYTES, MAX_INST, MAX_DOTS } from './core.js'

// 0 high .. 3 minimal. scale: pixels per screen pixel at most; far: how far plants are drawn; half: the shadow map's reach.
export const TIERS = [
  { name: 'high', dpr: 2, msaa: 4, shadow: 2048, half: 46, far: 1.25, grass: [150, .36], motes: 500, bloom: true, rays: true, outline: true, post: true },
  { name: 'medium', dpr: 1.35, msaa: 4, shadow: 1536, half: 38, far: 1, grass: [96, .46], motes: 260, bloom: true, rays: false, outline: true, post: true },
  { name: 'low', dpr: 1, msaa: 0, shadow: 1024, half: 28, far: .72, grass: [52, .62], motes: 0, bloom: false, rays: false, outline: false, post: false },
  { name: 'minimal', dpr: .75, msaa: 0, shadow: 0, half: 0, far: .5, grass: null, motes: 0, bloom: false, rays: false, outline: false, post: false },
]
const UNITS = { tNoise: 0, tShape: 1, tSplat: 2, tHeight: 3, tH: 4, tShadow: 5, tBones: 6, tA: 7, tB: 8, tR: 9 }

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance', stencil: false })
    if (!gl) throw new Error('no-webgl2')
    this.canvas = canvas; this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear')
    this.scale = 1; this.tier = -1; this.models = []; this.info = {}
    this.ubo = gl.createBuffer(); this.block = new Float32Array(16 * 2 + 4 * 6); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, this.block.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo)
    this.empty = gl.createVertexArray()
    this.noise = this.texture(0, gl.RGBA8, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, noise(256), gl.REPEAT, true)
    this.bones = this.texture(6, gl.RGBA32F, 51, 16, gl.RGBA, gl.FLOAT, null, gl.CLAMP_TO_EDGE, false, gl.NEAREST)
  }
  texture(unit, inner, w, h, format, type, data, wrap, mips, filter = this.gl.LINEAR) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter)
    if (mips) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4) }
    return t
  }
  // Starts compiling; `ready` waits without blocking the page.
  compile(src) {
    const gl = this.gl, p = gl.createProgram(), mk = (type, s) => { const h = gl.createShader(type); gl.shaderSource(h, s.replace('#version 300 es', '#version 300 es\n#define TIER ' + this.tier)); gl.compileShader(h); gl.attachShader(p, h); return h }
    const vs = mk(gl.VERTEX_SHADER, src.vs), fs = mk(gl.FRAGMENT_SHADER, src.fs); gl.linkProgram(p); return { p, vs, fs, u: {} }
  }
  finish(name, q) {
    const gl = this.gl; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(`shader ${name}: ${gl.getShaderInfoLog(q.vs) || gl.getShaderInfoLog(q.fs) || gl.getProgramInfoLog(q.p)}`)
    gl.useProgram(q.p); const b = gl.getUniformBlockIndex(q.p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(q.p, b, 0)
    for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i).name, l = gl.getUniformLocation(q.p, a); if (!l) continue; q.u[a] = l; if (a in UNITS) gl.uniform1i(l, UNITS[a]) }
    gl.deleteShader(q.vs); gl.deleteShader(q.fs)
  }
  // The old picture stays, settings and all, until the new programs are ready.
  async setTier(tier) {
    if (tier === this.tier) return; this.tier = tier; const gl = this.gl, t = TIERS[tier], old = this.prog, names = ['model', 'ground', 'sky', 'water', 'fall', 'dots']
    if (t.shadow) names.push('modelShadow'); if (t.grass) names.push('grass'); if (t.motes) names.push('motes'); if (t.post) names.push('final'); if (t.bloom) names.push('bright', 'down', 'upward'); if (t.rays) names.push('rays')
    const next = {}; for (const n of names) next[n] = this.compile(S[n]); const ext = gl.getExtension('KHR_parallel_shader_compile')
    if (ext) for (const n of names) while (!gl.getProgramParameter(next[n].p, ext.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 8))
    if (this.tier !== tier) { for (const n of names) gl.deleteProgram(next[n].p); return }
    for (const n of names) this.finish(n, next[n]); this.prog = next; this.cfg = t; this.drawn = tier; if (old) for (const n in old) gl.deleteProgram(old[n].p)
    if (this.shadowTex) { gl.deleteTexture(this.shadowTex); gl.deleteFramebuffer(this.shadowFb); this.shadowTex = null }
    const n = t.shadow || 1; gl.activeTexture(gl.TEXTURE5); this.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n)
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    this.shadowFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.w = 0
  }
  setTerrain({ heights, splat, shape }) {
    const gl = this.gl, C = gl.CLAMP_TO_EDGE; this.heights = heights
    this.texture(1, gl.RGBA8, GRID, GRID, gl.RGBA, gl.UNSIGNED_BYTE, shape, C, false); this.texture(2, gl.RGBA8, GRID, GRID, gl.RGBA, gl.UNSIGNED_BYTE, splat, C, false)
    this.texture(3, gl.R16F, GRID, GRID, gl.RED, gl.FLOAT, heights, C, false); this.texture(4, gl.R32F, GRID, GRID, gl.RED, gl.FLOAT, heights, C, false, gl.NEAREST)
    // One patch of 32 x 32 m at three levels of detail, each with a skirt that hides the seams.
    const v = [], idx = []; this.patch = []
    for (const step of [1, 2, 4]) {
      const n = 32 / step, base = v.length / 3, first = idx.length, at = (i, j) => base + j * (n + 1) + i; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(i * step, j * step, 0)
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1))
      for (let e = 0; e < 4; e++) { const s = v.length / 3; for (let k = 0; k <= n; k++) { const q = k * step; v.push(...(e === 0 ? [q, 0, 1] : e === 1 ? [q, 32, 1] : e === 2 ? [0, q, 1] : [32, q, 1])) }
        for (let k = 0; k < n; k++) { const a = e === 0 ? at(k, 0) : e === 1 ? at(k, n) : e === 2 ? at(0, k) : at(n, k), b = e === 0 ? at(k + 1, 0) : e === 1 ? at(k + 1, n) : e === 2 ? at(0, k + 1) : at(n, k + 1); if (e === 0 || e === 3) idx.push(a, b, s + k, b, s + k + 1, s + k); else idx.push(a, s + k, b, b, s + k, s + k + 1) } }
      this.patch.push([first * 2, idx.length - first])
    }
    this.groundVao = this.vao(new Float32Array(v), [[0, 3, 12, 0]], new Uint16Array(idx)); this.chunks = []
    for (let z = -192; z < 192; z += 32) for (let x = -192; x < 192; x += 32) { let lo = 1e9, hi = -1e9; for (let j = 0; j <= 32; j++) for (let i = 0; i <= 32; i++) { const h = heights[(z + 192 + j) * GRID + x + 192 + i]; if (h < lo) lo = h; if (h > hi) hi = h } if (hi > -6) this.chunks.push({ x, z, lo: lo - 2, hi }) }
    this.setWater()
  }
  vao(data, attribs, index) {
    const gl = this.gl, a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    for (const [i, n, stride, off] of attribs) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off) }
    if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW) } gl.bindVertexArray(null); return a
  }
  setWater() {
    // The sea: rings that grow outwards. Then the stream, the pool above, the pond and the waterfall.
    const v = [], idx = [], ring = [0, 4, 8, 14, 22, 32, 46, 64, 90, 130, 190, 280, 420, 690], seg = 48
    ring.forEach(r => { for (let k = 0; k < seg; k++) v.push(Math.sin(k / seg * 6.2832) * r, 0, Math.cos(k / seg * 6.2832) * r, -1) })
    const strip = (rows, cols, base, close) => { for (let j = 0; j < rows - 1; j++) for (let k = 0; k < (close ? cols : cols - 1); k++) { const a = base + j * cols + k, b = base + j * cols + (k + 1) % cols; idx.push(a, a + cols, b, b, a + cols, b + cols) } }
    strip(ring.length, seg, 0, true); this.sea = [0, idx.length]
    const line = (knots, wide, across, a0 = 0) => {
      const base = v.length / 4; let len = a0, rows = 0, last = null; for (let s = 1; s < knots.length; s++) { const [ax, az, ah] = knots[s - 1], [bx, bz, bh] = knots[s], d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 2)
        for (let i = 0; i < n + (s === knots.length - 1 ? 1 : 0); i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, h = ah + (bh - ah) * t; if (last) len += Math.hypot(x - last[0], z - last[1]); last = [x, z]; const nx = -(bz - az) / d, nz = (bx - ax) / d; for (let k = 0; k < across; k++) { const o = (k / (across - 1) * 2 - 1) * wide; v.push(x + nx * o, h, z + nz * o, len) } rows++ } }
      strip(rows, across, base, false)
    }
    const first = idx.length; line([[-70, -40, 5], [-62, -16, 4.6], [-58, 12, 3.4], [-66, 46, 2.2], [-78, 82, 1], [-90, 122, .15]], 6.5, 7); line([[-72, -72, 20.4], [-72, -61.4, 20.1]], 3.4, 5)
    const pond = v.length / 4; for (const r of [0, 5, 10, 14.5, 17]) for (let k = 0; k < 32; k++) v.push(-72 + Math.sin(k / 32 * 6.2832) * r / .86, 5 - Math.max(0, Math.cos(k / 32 * 6.2832)) * Math.max(0, r - 10) / 7 * .18, -46 + Math.cos(k / 32 * 6.2832) * r, -1); strip(5, 32, pond, true)
    this.streams = [first * 4, idx.length - first]
    const f0 = idx.length, fb = v.length / 4; for (let j = 0; j <= 14; j++) { const y = j / 14, drop = y * 15.2; for (let k = 0; k <= 16; k++) v.push(-72 + (k / 16 * 2 - 1) * 4, 20.15 - drop + (j === 0 ? 0 : 0), -61.4 + 1.25 * Math.sqrt(y) + .05 * Math.cos(k * 1.7), drop) } strip(15, 17, fb, false); this.falls = [f0 * 4, idx.length - f0]
    this.waterVao = this.vao(new Float32Array(v), [[0, 4, 16, 0]], new Uint32Array(idx))
  }
  // Packs all models into one pair of buffers. Returns nothing; `bounds(kind, r, lo, hi)` is told the size of each.
  setModels(list, bounds) {
    const gl = this.gl; let nv = 0, ni = 0; for (const m of list) { nv += m.verts.length; ni += m.idx.length }
    const verts = new Uint8Array(nv), idx = new Uint32Array(ni); let v = 0, i = 0; this.info.triangles = 0
    for (const m of list) {
      verts.set(m.verts, v); const base = v / VERT_BYTES; for (let k = 0; k < m.idx.length; k++) idx[i + k] = m.idx[k] + base; this.models[m.kind * 3 + m.lod] = [i * 4, m.idx.length]
      if (m.lod === 0) { const f = new Float32Array(m.verts.buffer, m.verts.byteOffset, m.verts.length / 4); let r = 0, lo = 1e9, hi = -1e9; for (let k = 0; k < f.length; k += 6) { r = Math.max(r, f[k] * f[k] + f[k + 2] * f[k + 2]); lo = Math.min(lo, f[k + 1]); hi = Math.max(hi, f[k + 1]) } if (f.length) bounds(m.kind, Math.sqrt(r), lo, hi) }
      v += m.verts.length; i += m.idx.length
    }
    this.modelVao = gl.createVertexArray(); gl.bindVertexArray(this.modelVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERT_BYTES, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, VERT_BYTES, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, VERT_BYTES, 16); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, VERT_BYTES, 20)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); this.instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf); gl.bufferData(gl.ARRAY_BUFFER, MAX_INST * INST_BYTES, gl.DYNAMIC_DRAW)
    for (let a = 0; a < 10; a++) { gl.enableVertexAttribArray(a); if (a > 3) gl.vertexAttribDivisor(a, 1) } this.instAt(0); gl.bindVertexArray(null); this.info.modelBytes = nv + ni * 4
    this.dotVao = gl.createVertexArray(); gl.bindVertexArray(this.dotVao); this.dotBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf); gl.bufferData(gl.ARRAY_BUFFER, MAX_DOTS * DOT_BYTES, gl.DYNAMIC_DRAW)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, DOT_BYTES, 0); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, DOT_BYTES, 16); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, DOT_BYTES, 20); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, DOT_BYTES, 24); for (let a = 0; a < 4; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1) } gl.bindVertexArray(null)
  }
  instAt(first) {
    const gl = this.gl, o = first * INST_BYTES; gl.vertexAttribPointer(4, 4, gl.FLOAT, false, INST_BYTES, o); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, INST_BYTES, o + 16); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, INST_BYTES, o + 32)
    gl.vertexAttribPointer(7, 4, gl.UNSIGNED_BYTE, true, INST_BYTES, o + 48); gl.vertexAttribIPointer(8, 1, gl.UNSIGNED_INT, INST_BYTES, o + 52); gl.vertexAttribPointer(9, 2, gl.FLOAT, false, INST_BYTES, o + 56)
  }
  resize(cssW, cssH, dpr) {
    const k = Math.min(dpr, this.cfg.dpr) * this.scale, w = Math.max(320, Math.round(cssW * k)), h = Math.max(180, Math.round(cssH * k)); if (w === this.w && h === this.h) return; this.w = w; this.h = h
    const gl = this.gl; if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h } for (const t of this.targets || []) { gl.deleteFramebuffer(t.fb); if (t.tex) gl.deleteTexture(t.tex); for (const r of t.rb || []) gl.deleteRenderbuffer(r) } this.targets = []; if (!this.cfg.post) return
    const inner = this.float ? gl.RGBA16F : gl.RGBA8, type = this.float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, mk = (w, h, depth) => { const tex = this.texture(7, inner, w, h, gl.RGBA, type, null, gl.CLAMP_TO_EDGE, false), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); const t = { tex, fb, w, h, rb: [] }; if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); t.rb.push(r) } this.targets.push(t); return t }
    const samples = Math.min(this.cfg.msaa, gl.getInternalformatParameter(gl.RENDERBUFFER, inner, gl.SAMPLES)?.[0] || 0); this.scene = mk(w, h, samples < 2); this.ms = null
    if (samples > 1) { const fb = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, inner, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); this.ms = { fb, rb: [c, d] }; this.targets.push(this.ms) }
    this.blur = []; if (this.cfg.bloom) for (let i = 1; i <= 5; i++) this.blur.push(mk(Math.max(2, w >> i), Math.max(2, h >> i))); this.ray = this.cfg.rays ? mk(Math.max(2, w >> 2), Math.max(2, h >> 2)) : null
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer')
  }
  use(n) { const q = this.prog[n]; this.gl.useProgram(q.p); return q.u }
  // `s` is what core.frame returned, `fov` the view angle.
  draw(core, s, fov, hurt = 0) {
    const gl = this.gl, c = this.cfg, b = this.block, v = s.v; this.calls = 0; this.tris = 0
    const right = v.subarray(41, 44), up = v.subarray(44, 47)
    b.set(v.subarray(0, 32)); b.set([...s.eye, s.time, ...s.hero, s.fallOpen, .46 / .9998, .74 / .9998, .49 / .9998, c.shadow ? 1 / c.shadow : 0, c.half, c.post ? 0 : 1, this.drawn, c.grass ? c.grass[0] * c.grass[1] * .5 : 0, ...right, this.h, ...up, s.indoors], 32); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, b)
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.bones); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 51, 16, gl.RGBA, gl.FLOAT, core.f32, core.bones >> 2)
    const total = this.total(core, s); gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf); gl.bufferData(gl.ARRAY_BUFFER, MAX_INST * INST_BYTES, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, core.u8, core.out, total * INST_BYTES)
    if (s.dots) { gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf); gl.bufferData(gl.ARRAY_BUFFER, MAX_DOTS * DOT_BYTES, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, core.u8, core.dots, s.dots * DOT_BYTES) }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE)
    if (c.shadow) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb); gl.viewport(0, 0, c.shadow, c.shadow); gl.clear(gl.DEPTH_BUFFER_BIT); this.use('modelShadow'); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); this.batches(core, s.batches, s.shadows); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, c.post ? (this.ms || this.scene).fb : null); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT)
    let u = this.use('model'); gl.uniform1f(u.uOutline, 0); this.batches(core, 0, s.batches)
    if (c.outline) { gl.uniform1f(u.uOutline, .006); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); this.batches(core, 0, s.batches, (k, lod) => k >= 50 && lod === 0 && k !== 73 && k !== 76); gl.disable(gl.CULL_FACE) }
    u = this.use('ground'); gl.bindVertexArray(this.groundVao); const far = 1 / Math.max(.6, c.far)
    for (const q of this.chunks) { const d = this.sees(s, fov, q); if (d < 0) continue; const [o, n] = this.patch[d * far < 58 ? 0 : d * far < 130 ? 1 : 2]; gl.uniform3f(u.uChunk, q.x, q.z, 0); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, o); this.calls++; this.tris += n / 3 }
    if (c.grass && s.eye[1] < 60) { u = this.use('grass'); const [n, z] = c.grass; gl.uniform4f(u.uGrid, n, z, Math.floor((s.eye[0] + s.dir[0] * n * z * .22) / z), Math.floor((s.eye[2] + s.dir[2] * n * z * .22) / z)); gl.bindVertexArray(this.empty); gl.drawArraysInstanced(gl.TRIANGLES, 0, 27, n * n); this.calls++; this.tris += n * n * 9 }
    const tan = Math.tan(fov / 2); u = this.use('sky'); gl.uniform2f(u.uTan, tan * this.w / this.h, tan); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
    gl.bindVertexArray(this.waterVao); u = this.use('water'); gl.uniform1f(u.uSea, 1); gl.drawElements(gl.TRIANGLES, this.sea[1], gl.UNSIGNED_INT, this.sea[0]); gl.uniform1f(u.uSea, 0); gl.drawElements(gl.TRIANGLES, this.streams[1], gl.UNSIGNED_INT, this.streams[0])
    this.use('fall'); gl.drawElements(gl.TRIANGLES, this.falls[1], gl.UNSIGNED_INT, this.falls[0]); this.calls += 4
    if (s.dots) { this.use('dots'); gl.bindVertexArray(this.dotVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.dots); this.calls++ }
    if (c.motes) { u = this.use('motes'); gl.uniform1f(u.uCount, c.motes); gl.bindVertexArray(this.empty); gl.drawArrays(gl.POINTS, 0, c.motes); this.calls++ }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty)
    if (c.post) this.post(s, tan, hurt); gl.bindVertexArray(null)
  }
  total(core, s) { const n = s.batches + s.shadows, o = core.batch >> 2; return n ? core.u32[o + (n - 1) * 4 + 2] + core.u32[o + (n - 1) * 4 + 3] : 0 }
  batches(core, from, n, want) {
    const gl = this.gl, u = core.u32; gl.bindVertexArray(this.modelVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf)
    for (let i = from, o = (core.batch >> 2) + from * 4; i < from + n; i++, o += 4) { const kind = u[o], lod = u[o + 1], count = u[o + 3], m = this.models[kind * 3 + lod]; if (!m || !m[1] || (want && !want(kind, lod))) continue; this.instAt(u[o + 2]); gl.drawElementsInstanced(gl.TRIANGLES, m[1], gl.UNSIGNED_INT, m[0], count); this.calls++; this.tris += m[1] / 3 * count }
  }
  // Distance to a piece of ground, or -1 when it is out of view.
  sees(s, fov, q) {
    const cx = q.x + 16, cz = q.z + 16, cy = (q.lo + q.hi) / 2, r = Math.hypot(22.7, (q.hi - q.lo) / 2), dx = cx - s.eye[0], dy = cy - s.eye[1], dz = cz - s.eye[2], v = s.v, z = dx * v[38] + dy * v[39] + dz * v[40], ty = Math.tan(fov / 2), tx = ty * this.w / this.h
    if (z < -r || Math.abs(dx * v[41] + dy * v[42] + dz * v[43]) > z * tx + r * Math.hypot(1, tx) || Math.abs(dx * v[44] + dy * v[45] + dz * v[46]) > z * ty + r * Math.hypot(1, ty)) return -1; return Math.max(0, Math.hypot(dx, dz) - 22)
  }
  pass(name, from, to, a) { const gl = this.gl, u = this.use(name); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : this.w, to ? to.h : this.h); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, from.tex); if (u.uA) gl.uniform4f(u.uA, ...a); gl.drawArrays(gl.TRIANGLES, 0, 3); this.calls++ }
  post(s, tan, hurt) {
    const gl = this.gl, c = this.cfg; if (this.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.fb); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]) }
    let ray = 0; const q = this.blur
    if (c.bloom) {
      this.pass('bright', this.scene, q[0], [.5 / this.w * 1.5, .5 / this.h * 1.5, 0, 0]); for (let i = 1; i < q.length; i++) this.pass('down', q[i - 1], q[i], [.5 / q[i - 1].w, .5 / q[i - 1].h, 0, 0])
      if (c.rays) { const v = s.v, d = [.46, .74, .49], z = d[0] * v[38] + d[1] * v[39] + d[2] * v[40]; if (z > .12) { const x = (d[0] * v[41] + d[1] * v[42] + d[2] * v[43]) / z / (tan * this.w / this.h), y = (d[0] * v[44] + d[1] * v[45] + d[2] * v[46]) / z / tan; ray = Math.min(1, Math.max(0, 2.1 - Math.hypot(x, y))) * .55; if (ray > .01) this.pass('rays', q[2], this.ray, [x * .5 + .5, y * .5 + .5, this.w / this.h, 1]) } }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = q.length - 1; i > 0; i--) this.pass('upward', q[i], q[i - 1], [.5 / q[i].w, .5 / q[i].h, .9, 0]); gl.disable(gl.BLEND)
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, q[0].tex)
    } else { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, this.noise) }
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.ray && ray > .01 ? this.ray.tex : this.noise); this.pass('final', this.scene, null, [c.bloom ? .16 : 0, ray > .01 ? ray : 0, hurt, .62])
  }
}

// Four kinds of noise in one picture that repeats without a seam.
function noise(n) {
  const rnd = seed => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; let x = s ^ s >>> 15; x = Math.imul(x, 0x2c1b3c6d); return ((x ^ x >>> 12) >>> 0) / 4294967296 } }, out = new Uint8Array(n * n * 4)
  const fbm = (ch, seed, first, octaves) => {
    const sum = new Float32Array(n * n); let amp = 1
    for (let o = 0, f = first; o < octaves; o++, f *= 2, amp *= .52) { const r = rnd(seed + o), g = new Float32Array(f * f).map(() => r()); for (let y = 0; y < n; y++) { const fy = y / n * f, j = fy | 0, v = fy - j, sv = v * v * (3 - 2 * v), j1 = (j + 1) % f; for (let x = 0; x < n; x++) { const fx = x / n * f, i = fx | 0, u = fx - i, su = u * u * (3 - 2 * u), i1 = (i + 1) % f, a = g[j * f + i], b = g[j * f + i1], c = g[j1 * f + i], d = g[j1 * f + i1]; sum[y * n + x] += amp * (a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv) } } }
    let lo = 1e9, hi = -1e9; for (const v of sum) { if (v < lo) lo = v; if (v > hi) hi = v } for (let i = 0; i < n * n; i++) out[i * 4 + ch] = (sum[i] - lo) / (hi - lo) * 255
  }
  fbm(0, 11, 4, 6); fbm(1, 47, 8, 5); const r = rnd(5), c = 14, pts = Array.from({ length: c * c }, () => [r(), r()])
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * c, fy = y / n * c, i = fx | 0, j = fy | 0; let a = 9, b = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = pts[(j + q + c) % c * c + (i + p + c) % c], d = Math.hypot(i + p + k[0] - fx, j + q + k[1] - fy); if (d < a) { b = a; a = d } else if (d < b) b = d } out[(y * n + x) * 4 + 2] = Math.min(255, (b - a) * 255); out[(y * n + x) * 4 + 3] = r() * 255 }
  return out
}
