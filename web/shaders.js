// All shaders. Colours are painted in sRGB, light is counted in linear, and every surface shares the same cartoon light.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 uVP; mat4 uLVP;
  vec4 uEye;    // xyz, w time
  vec4 uHero;   // xyz, w how open the waterfall is
  vec4 uSun;    // direction towards the sun, w 1 / shadow texels
  vec4 uSet;    // x shadow half size (0 none), y 1 = draw straight to the screen, z quality 0 high .. 3 minimal, w grass radius
  vec4 uRight;  // xyz, w pixels high
  vec4 uUp;     // xyz, w how deep inside a ruin the camera is
};
#define T uEye.w
uniform sampler2D tNoise;   // r soft clouds, g fine clouds, b cells, a grain; repeats
uniform sampler2D tShape;   // normal x, normal z, open sky
uniform sampler2D tSplat;   // sand, path, rock, wet
uniform sampler2D tHeight;  // metres, smooth
uniform sampler2D tH;       // metres, exact
uniform sampler2DShadow tShadow;
const vec3 SUN = vec3(2.0, 1.76, 1.34), SKY = vec3(.36, .56, .86), GROUND = vec3(.30, .34, .16);
const vec3 HAZE = vec3(.56, .78, .86);
vec3 lin(vec3 c) { return c * c * (c * .305306 + .682171) + c * .012522; }
vec2 mapUV(vec2 xz) { return (xz + 192.5) / 385.; }
float heightExact(vec2 xz) {
  vec2 g = clamp(xz + 192., 0., 383.99); ivec2 i = ivec2(g); vec2 f = g - vec2(i);
  return mix(mix(texelFetch(tH, i, 0).r, texelFetch(tH, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(tH, i + ivec2(0, 1), 0).r, texelFetch(tH, i + ivec2(1, 1), 0).r, f.x), f.y);
}
`
const LIGHT = `
float shadowAt(vec3 p, vec3 n) {
#if TIER < 3
  if (uSet.x <= 0.) return 1.;
  vec4 q = uLVP * vec4(p + n * .07, 1.); vec3 c = q.xyz * .5 + .5; float e = uSun.w;
  vec2 a = abs(q.xy); float edge = smoothstep(.98, .86, max(a.x, a.y)); if (edge <= 0.) return 1.;
  c.z -= .0009; float s = 0.;
#if TIER == 0
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(tShadow, vec3(c.xy + vec2(x, y) * e * 1.15, c.z));
  s /= 9.;
#elif TIER == 1
  s = (texture(tShadow, vec3(c.xy + vec2(-.7, -.3) * e, c.z)) + texture(tShadow, vec3(c.xy + vec2(.3, -.7) * e, c.z)) + texture(tShadow, vec3(c.xy + vec2(.7, .3) * e, c.z)) + texture(tShadow, vec3(c.xy + vec2(-.3, .7) * e, c.z))) * .25;
#else
  s = texture(tShadow, c);
#endif
  return mix(1., s, edge);
#else
  return 1.;
#endif
}
float cloudShade(vec3 p) { return 1. - .42 * smoothstep(.5, .66, texture(tNoise, p.xz * .0042 + T * .0035).r); }
// Bands of light with soft edges, warm where the band ends.
vec3 toon(vec3 albedo, vec3 n, vec3 v, vec3 p, float ao, float sky, float shade, float wrap) {
  float d = (dot(n, uSun.xyz) + wrap) / (1. + wrap);
  float lit = (smoothstep(.0, .16, d) * .62 + smoothstep(.42, .62, d) * .38) * shade;
  vec3 warm = mix(vec3(1.), vec3(1.12, .92, .78), smoothstep(.0, .2, lit) * (1. - smoothstep(.25, .8, lit)));
  vec3 amb = mix(GROUND, SKY, n.y * .5 + .5) * mix(.32, 1., sky) * mix(.35, 1., ao);
  return albedo * (SUN * lit * warm + amb);
}
vec3 fog(vec3 c, vec3 p) {
  vec3 d = p - uEye.xyz; float l = length(d); vec3 r = d / max(l, .001);
  float low = mix(1.25, .45, clamp((p.y - 2.) / 40., 0., 1.));
  float f = 1. - exp(-pow(l * .0046 * low, 1.45));
  float s = pow(max(dot(r, uSun.xyz), 0.), 6.);
  return mix(c, mix(HAZE, vec3(1.25, 1.02, .72), s * .75), f * .93);
}
// Strong light flattens softly instead of burning out; a little warmth and saturation on top.
vec3 grade(vec3 c) {
  c *= 1.02; vec3 x = max(c - .55, 0.); c = min(c, .55) + x / (1. + x * 1.95);
  float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, 1.1), 0.);
  return pow(c, vec3(1. / 2.2));
}
`
const OUT = `
layout(location = 0) out vec4 oC;
void put(vec3 c, float a) { oC = uSet.y > .5 ? vec4(grade(c) * a, a) : vec4(c * a, a); }
void solid(vec3 c) { oC = uSet.y > .5 ? vec4(grade(c), 1.) : vec4(c, 0.); }
`

// ---- models --------------------------------------------------------------------------------------------------------
const MODEL_IN = `
layout(location = 0) in vec3 aP; layout(location = 1) in vec4 aN; layout(location = 2) in vec4 aC; layout(location = 3) in uvec4 aS;
layout(location = 4) in vec4 iA; layout(location = 5) in vec4 iB; layout(location = 6) in vec4 iC; layout(location = 7) in vec4 iT; layout(location = 8) in uint iBone; layout(location = 9) in vec2 iF;
uniform sampler2D tBones;
void bone(uint b, out vec4 a, out vec4 c, out vec4 d) { ivec2 q = ivec2(int(b % 17u) * 3, int(b / 17u)); a = texelFetch(tBones, q, 0); c = texelFetch(tBones, q + ivec2(1, 0), 0); d = texelFetch(tBones, q + ivec2(2, 0), 0); }
void place(out vec3 p, out vec3 n) {
  if (iBone > 0u) {
    vec4 a, b, c, e, f, g; float w = float(aS.z) / 255.;
    bone(iBone - 1u + aS.x, a, b, c); bone(iBone - 1u + aS.y, e, f, g);
    a = mix(e, a, w); b = mix(f, b, w); c = mix(g, c, w); vec4 q = vec4(aP, 1.);
    p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = normalize(vec3(dot(a.xyz, aN.xyz), dot(b.xyz, aN.xyz), dot(c.xyz, aN.xyz)));
    return;
  }
  vec4 q = vec4(aP, 1.); p = vec3(dot(iA, q), dot(iB, q), dot(iC, q));
  n = normalize(vec3(dot(iA.xyz, aN.xyz), dot(iB.xyz, aN.xyz), dot(iC.xyz, aN.xyz)));
  float s = float(aS.w) / 255.;
  if (s > 0.) {
    vec2 o = vec2(iA.w, iC.w); float size = length(iB.xyz);
    float gust = .45 + .9 * textureLod(tNoise, o * .006 + vec2(T * .021, T * .013), 0.).r;
    float t = T * 1.7 + o.x * .37 + o.y * .23;
    vec2 w = vec2(sin(t) + .4 * sin(t * 2.3 + p.y), cos(t * .8) * .6 + .3 * sin(t * 3.1 + p.x)) * .22 * gust;
    p.xz += w * s * size; p.y -= dot(w, w) * s * .25;
    p.xz += sin(T * 6. + p.xz * 5.) * .012 * s;
    // Plants give way to the hero.
    vec2 d = p.xz - uHero.xz; float l = length(d), k = smoothstep(1.15, .15, l) * smoothstep(1.9, .6, abs(p.y - uHero.y));
    p.xz += d / max(l, .05) * k * .42 * s; p.y -= k * .22 * s;
  }
}
`
export const model = {
  vs: HEAD + MODEL_IN + `
out vec3 vP; out vec3 vN; out vec3 vC; out vec3 vO; flat out int vM; out float vAO; flat out vec2 vF; flat out float vSeed;
uniform float uOutline;
void main() {
  vec3 p, n; place(p, n);
  float d = distance(p, uEye.xyz);
  if (uOutline > 0.) p += n * min(uOutline * (.6 + d * .22), .035);
  gl_Position = uVP * vec4(p, 1.);
  vP = p; vN = n; vO = aP; vM = int(aC.w * 255. + .5); vAO = clamp(aN.w, 0., 1.); vF = iF; vSeed = fract(iA.w * .37 + iC.w * .73);
  vec3 c = aC.rgb; c = vM == 1 || vM == 2 || vM == 10 ? c * (iT.rgb * 2.) : c * mix(vec3(1.), iT.rgb * 2., .5); vC = lin(clamp(c, 0., 1.));
}`,
  fs: HEAD + LIGHT + OUT + `
in vec3 vP; in vec3 vN; in vec3 vC; in vec3 vO; flat in int vM; in float vAO; flat in vec2 vF; flat in float vSeed;
uniform float uOutline;
float bayer(ivec2 p) { p &= 3; int v = ((p.x ^ p.y) & 1) * 8 + (p.y & 1) * 4 + (((p.x ^ p.y) >> 1) & 1) * 2 + ((p.y >> 1) & 1); return (float(v) + .5) / 16.; }
void main() {
  vec3 d = uEye.xyz - vP; float dist = length(d); vec3 v = d / dist;
#if TIER < 3
  // Far things fade in dots; so does what stands between the camera and the hero.
  float keep = vF.x; if (dist < 1.4) keep = min(keep, (dist - .35) / 1.05);
  if (vM == 1 || vM == 2 || vM == 10) {
    vec3 h = uHero.xyz + vec3(0., 1., 0.) - uEye.xyz; float hl = length(h); vec3 hd = h / hl; float along = dot(-d, hd);
    if (along < hl - .9) keep = min(keep, mix(.22, 1., smoothstep(.45, 1.5, length(-d - hd * along))));
  }
  if (keep < 1. && keep < bayer(ivec2(gl_FragCoord.xy))) discard;
#endif
  if (uOutline > 0.) { solid(fog(vC * vec3(.10, .07, .09), vP)); return; }
  vec3 n = normalize(vN); if ((vM == 1 || vM == 10) && !gl_FrontFacing) n = -n;
  vec3 c = vC; float ao = vAO, spec = 0., gloss = 24., rim = .16, wrap = .15; vec3 glow = vec3(0.);
#if TIER < 3
  vec2 nu = abs(n.y) > .7 ? vO.xz : (abs(n.x) > abs(n.z) ? vO.zy : vO.xy);
  if (vM == 10) {                                                                                      // a crown: overlapping leaves with a ragged edge
    vec3 w = abs(n); w *= w; w /= w.x + w.y + w.z; vec3 q = vO * (vO.y < 2.5 ? .52 : .19) + vSeed;
    vec4 a = texture(tNoise, q.zy), b = texture(tNoise, q.xz + .37), e = texture(tNoise, q.xy + .71);
    float leaf = dot(w, vec3(a.b, b.b, e.b)), edge = abs(dot(n, v)), thin = smoothstep(90., 30., dist);
    if (edge < (.46 - leaf * .75) * thin) discard;
    n = normalize(n + (vec3(a.g, b.g, e.g) - .5) * 1.5 * mix(.5, 1., thin));
    c *= mix(1., mix(.45, 1.28, smoothstep(.02, .42, leaf)), mix(.45, 1., thin)) * (.72 + .5 * dot(w, vec3(a.r, b.r, e.r))); ao *= mix(.75, 1., smoothstep(.0, .3, leaf)); wrap = .3; rim = .1;
  } else if (vM == 3) {
    float a = texture(tNoise, nu * .11 + vSeed).g, b = texture(tNoise, nu * .47 + vSeed).b;
    c *= .74 + .5 * a; c *= mix(.9, 1.03, smoothstep(.02, .16, b));
    // Moss and lichen settle on what faces the sky.
    float moss = smoothstep(.52, .74, n.y * .62 + texture(tNoise, vP.xz * .09 + vP.y * .05).r * .62 + (1. - ao) * .12 - .12);
    c = mix(c, lin(vec3(.36, .60, .16)) * (.7 + .6 * a), moss * .72); wrap = .1;
  } else if (vM == 2) { float a = texture(tNoise, vec2(nu.x * .9, nu.y * .12) + vSeed).g; c *= .62 + .75 * a; c = mix(c, lin(vec3(.35, .52, .17)), smoothstep(.62, .8, texture(tNoise, nu * .13 + vSeed).r + (.25 - ao * .2)) * .6); }
  else if (vM == 8) { float a = texture(tNoise, vec2(nu.x * .12, nu.y * 1.1) + vSeed).g; c *= .72 + .55 * a; }
  else if (vM == 6) { float a = texture(tNoise, nu * vec2(2.6, .9)).g; c *= .82 + .36 * a; rim = .5; wrap = .35; }
  else if (vM == 1) { c *= .86 + .3 * texture(tNoise, vO.xz * .23 + vSeed).g; }
  else if (vM == 7) { c *= .92 + .16 * texture(tNoise, nu * 3.1).a; wrap = .25; }
#endif
  if (vM == 4) { spec = 1.5; gloss = 26.; rim = .5; }
  if (vM == 9) { spec = 2.4; gloss = 70.; rim = .9; glow = c * .5; }
  if (vM == 5) glow = c * (2.1 + .35 * sin(T * 7. + vSeed * 40.));
  float open = mix(texture(tShape, mapUV(vP.xz)).b, 1., smoothstep(.5, 6.5, vP.y - texture(tHeight, mapUV(vP.xz)).r));
  float shade = shadowAt(vP, n) * cloudShade(vP);
  vec3 o = toon(c, n, v, vP, ao, open, shade, wrap);
  // The sun shines through leaves.
  if (vM == 1 || vM == 10) { float back = pow(clamp(dot(-v, uSun.xyz) * .5 + .5, 0., 1.), 3.) * clamp(.35 - dot(n, uSun.xyz) * .65, 0., 1.); o += c * vec3(1.5, 1.7, .45) * back * 1.5 * shade * ao; }
  if (spec > 0.) { vec3 h = normalize(uSun.xyz + v); float s = pow(max(dot(n, h), 0.), gloss); o += (vM == 4 ? vec3(1.6, 1.25, .6) : vec3(1.4)) * smoothstep(.25, .6, s) * spec * mix(.25, 1., shade);
    vec3 r = reflect(-v, n); o += c * mix(vec3(.2, .16, .1), vec3(.75, .85, .9), smoothstep(-.2, .5, r.y)) * .8 * open; }
  float f = pow(1. - max(dot(n, v), 0.), 3.); o += mix(SKY, SUN * .6, max(dot(-v, uSun.xyz), 0.)) * (c * .7 + .12) * f * rim * 1.6 * mix(.4, 1., open);
  o += glow + vF.y * (c * .6 + vec3(.5, .42, .25));
  solid(fog(o, vP));
}`,
}
export const modelShadow = {
  vs: HEAD + MODEL_IN + `void main() { vec3 p, n; place(p, n); gl_Position = uLVP * vec4(p, 1.); }`,
  fs: `#version 300 es
precision mediump float; void main() {}`,
}

// ---- ground --------------------------------------------------------------------------------------------------------
export const ground = {
  vs: HEAD + `
layout(location = 0) in vec3 aG;                    // grid point 0..32 in x and z, 1 = skirt
uniform vec3 uChunk; out vec3 vP;
void main() { vec2 xz = uChunk.xy + aG.xy; ivec2 i = clamp(ivec2(xz + 192.), ivec2(0), ivec2(384)); float h = texelFetch(tH, i, 0).r; vP = vec3(xz.x, h - aG.z * 2.5, xz.y); gl_Position = uVP * vec4(vP, 1.); }`,
  fs: HEAD + LIGHT + OUT + `
in vec3 vP;
vec3 groundColor(vec3 p, vec3 n, vec4 s, float far, out float grass, out float shine) {
  float a = texture(tNoise, p.xz * .021).r, b = texture(tNoise, p.xz * .13).g, c = texture(tNoise, p.xz * .61).g, e = texture(tNoise, p.xz * .35).b;
  float k = (b - .5) * .55 + (c - .5) * .3;
  float rock = smoothstep(.42, .58, s.b + k * .8 + smoothstep(.78, .6, n.y) * .7), path = smoothstep(.38, .56, s.g + k * .7), sand = smoothstep(.36, .6, s.r + k * .5), wet = s.a;
  vec3 g = mix(lin(vec3(.18, .43, .12)), lin(vec3(.42, .64, .18)), clamp(a * 1.5 - .3 + k * .5, 0., 1.));
  g = mix(g, lin(vec3(.33, .37, .10)), smoothstep(.6, .8, b + a * .3) * .45);                       // leaf litter
  vec3 earth = mix(lin(vec3(.53, .35, .18)), lin(vec3(.74, .53, .29)), clamp(b * 1.3 - .1 + c * .3, 0., 1.));
  earth *= mix(1., mix(.86, 1.05, smoothstep(.03, .16, e)), smoothstep(.45, .7, c));                                                    // pebbles
  vec3 sn = mix(lin(vec3(.93, .78, .50)), lin(vec3(1., .91, .68)), b) * (.94 + .1 * sin(p.x * 3.2 + p.z * 1.1 + b * 9.) * far);
  vec3 r = mix(lin(vec3(.45, .34, .25)), lin(vec3(.76, .60, .40)), clamp(texture(tNoise, vec2((p.x + p.z) * .05, p.y * .19)).g * 1.5 - .25, 0., 1.)); r *= .8 + .45 * c;
  if (n.y > .93 && s.b > .55) {                                                                        // old paving
    vec2 q = p.xz / 1.4; q.x += floor(q.y) * .5; vec2 f = abs(fract(q) - .5); float id = texture(tNoise, floor(q) * .173).a;
    float joint = smoothstep(.44, .485, max(f.x, f.y) + (c - .5) * .05); r = mix(lin(vec3(.70, .55, .35)), lin(vec3(.86, .70, .46)), id) * (.8 + .4 * b); r = mix(r, lin(vec3(.26, .36, .12)), joint);
    r = mix(r, lin(vec3(.36, .56, .17)), smoothstep(.62, .75, a * .6 + b * .5) * .8);
  }
  vec3 o = mix(g, sn, sand); o = mix(o, earth, path * (1. - sand * .6)); o = mix(o, r, rock);
  o = mix(o, o * vec3(.55, .5, .42), wet * .7 * (1. - rock * .5));
  grass = (1. - sand) * (1. - path) * (1. - rock); shine = wet;
  return o;
}
void main() {
  vec4 q = texture(tShape, mapUV(vP.xz)), s = texture(tSplat, mapUV(vP.xz)); vec3 n; n.xz = q.xy * 2. - 1.; n.y = sqrt(max(1. - dot(n.xz, n.xz), .02));
  vec3 d = uEye.xyz - vP; float dist = length(d), grass, shine; vec3 v = d / dist; float near = smoothstep(60., 20., dist);
#if TIER < 3
  float a = texture(tNoise, vP.xz * .3).g, b = texture(tNoise, vP.xz * .3 + vec2(.012, 0.)).g, c = texture(tNoise, vP.xz * .3 + vec2(0., .012)).g;
  n = normalize(n + vec3(a - b, 0., a - c) * 2.6 * near);
#endif
  vec3 col = groundColor(vP, n, s, near, grass, shine);
  float shade = shadowAt(vP, n) * cloudShade(vP), sky = q.b;
  // A round shadow under the hero shows where they will land.
  vec2 h = vP.xz - uHero.xz; float up = uHero.y - vP.y; shade *= 1. - .6 * smoothstep(.55 + up * .05, .12, length(h)) * smoothstep(-.4, 0., up) * smoothstep(9., 1., up);
  float under = smoothstep(.6, -.9, vP.y);
  vec3 o = toon(col, n, v, vP, sky, sky, shade, .1);
  if (vP.y < .9) {                                                                                      // light nets under water, wet sand above
    float w = smoothstep(.75, .25, vP.y); o *= mix(1., .72, w); vec2 u = vP.xz * .16;
    float net = min(texture(tNoise, u + T * .011).b, texture(tNoise, u * 1.13 - T * .013).b); o += SUN * .16 * smoothstep(.16, .02, net) * smoothstep(.1, -.8, vP.y) * shade;
  }
  solid(fog(o, vP));
}`,
}
export const grass = {
  vs: HEAD + `
uniform vec4 uGrid;    // cells per side, cell size, camera cell x, z
out vec3 vP; out vec3 vC; out float vT; out vec3 vN;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main() {
  int side = int(uGrid.x), id = gl_InstanceID; vec2 cell = vec2(id % side, id / side) - uGrid.x * .5 + uGrid.zw;
  float r0 = hash(cell), r1 = hash(cell + 71.3), r2 = hash(cell + 13.7); vec2 xz = (cell + vec2(r0, r1)) * uGrid.y;
  float dist = distance(xz, uEye.xz), fade = smoothstep(uSet.w, uSet.w * .7, dist);
  vec4 s = textureLod(tSplat, mapUV(xz), 0.); vec4 q = textureLod(tShape, mapUV(xz), 0.); float h = heightExact(xz), noise = textureLod(tNoise, xz * .13, 0.).g;
  float ok = fade * smoothstep(.5, .25, s.r + s.g * 1.1 + s.b * 1.3 + (noise - .5) * .6) * step(.55, h) * step(.35, r2 + noise * .9) * step(s.a, .72);
  vec2 nn = q.xy * 2. - 1.; ok *= step(dot(nn, nn), .42);
  gl_Position = vec4(0., 0., -9., 1.); vP = vec3(0.); vC = vec3(0.); vT = 0.; vN = vec3(0., 1., 0.);
  if (ok < .05) return;
  // Three blades of five corners; now and then a flower.
  int blade = gl_VertexID / 9, k = gl_VertexID % 9; int m[9] = int[9](0, 1, 2, 2, 1, 3, 2, 3, 4); int c = m[k];
  float t = c < 2 ? 0. : c < 4 ? .55 : 1., side2 = c == 4 ? 0. : (c % 2 == 0 ? -1. : 1.) * (c < 2 ? 1. : .72);
  float yaw = r0 * 6.283 + float(blade) * 2.1, tall = (.24 + .4 * r1 * (.4 + noise)) * ok * (1. + .12 * float(blade)), lean = .16 + .22 * r2;
  bool flower = r2 > .965;
  vec2 f = vec2(sin(yaw), cos(yaw)), a = vec2(f.y, -f.x); float w = flower ? (c < 2 ? .01 : c < 4 ? .036 : 0.) : .028 + .014 * r0;
  vec3 p = vec3(xz.x, h - .03, xz.y); p.xz += a * side2 * w * (1. + dist * .035) + (flower ? vec2(0.) : f * (lean * t * t * tall + .05 * float(blade))); p.y += flower ? (.3 + .4 * r1 * noise) * ok + t * .03 : tall * t; if (flower) p.xz += f * t * .09;
  float gust = textureLod(tNoise, xz * .012 + vec2(T * .035, T * .02), 0.).r; vec2 wind = vec2(.5, .3) * (gust - .28) * 1.1 + sin(T * 3.3 + xz * 2.1) * .05; p.xz += wind * t * t * tall * 1.5;
  vec2 d = p.xz - uHero.xz; float l = length(d), push = smoothstep(.95, .2, l) * smoothstep(1.2, .2, abs(uHero.y - h)); p.xz += d / max(l, .05) * push * .32 * t; p.y -= push * tall * .6 * t;
  float n2 = textureLod(tNoise, xz * .021, 0.).r; vec3 g = mix(lin(vec3(.19, .48, .13)), lin(vec3(.47, .70, .19)), clamp(n2 * 1.5 - .3 + (r0 - .5) * .4, 0., 1.));
  vC = flower ? (r1 < .33 ? lin(vec3(1., .42, .6)) : r1 < .66 ? lin(vec3(1., .85, .25)) : lin(vec3(.86, .88, .98))) : g * mix(.42, 1.18, t);
  vN = normalize(vec3(nn.x, .9, nn.y) + vec3(a.x, 0., a.y) * side2 * .3); vP = p; vT = t; gl_Position = uVP * vec4(p, 1.);
}`,
  fs: HEAD + LIGHT + OUT + `
in vec3 vP; in vec3 vC; in float vT; in vec3 vN;
void main() {
  vec3 v = normalize(uEye.xyz - vP), n = normalize(vN); float sky = texture(tShape, mapUV(vP.xz)).b, shade = shadowAt(vP, n) * cloudShade(vP);
  vec3 o = toon(vC, n, v, vP, mix(.55, 1., vT), sky, shade, .25); o += vC * vec3(1.3, 1.5, .4) * pow(max(dot(-v, uSun.xyz), 0.), 4.) * vT * shade; solid(fog(o, vP));
}`,
}

// ---- sky and water -------------------------------------------------------------------------------------------------
const SKYCOL = `
vec3 skyColor(vec3 d, float clouds) {
  float y = max(d.y, 0.); vec3 c = mix(vec3(.60, .82, .90), vec3(.13, .42, .82), pow(clamp(y * 1.35, 0., 1.), .62));
  float s = max(dot(d, uSun.xyz), 0.); c += vec3(1., .72, .38) * (pow(s, 7.) * .28 + pow(s, 60.) * .5);
  if (clouds > 0. && d.y > .015) {
    vec2 u = d.xz / (d.y + .16) * .085; float a = texture(tNoise, u * .55 + T * .0009).r, b = texture(tNoise, u * 2.1 + T * .0016).g, e = a + (b - .5) * .3;
    float m = smoothstep(.505, .545, e); float lit = smoothstep(.0, .13, e - (texture(tNoise, (u + uSun.xz * .035) * .55 + T * .0009).r + (b - .5) * .3) + .055);
    vec3 cl = mix(vec3(.66, .76, .90), vec3(1.25, 1.2, 1.1), lit); cl = mix(cl, vec3(1.1, 1.05, 1.), smoothstep(.75, .6, e) * .4);
    c = mix(c, cl, m * smoothstep(.015, .14, d.y) * .94);
  }
  return c;
}`
export const sky = {
  vs: HEAD + `out vec2 vQ; void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(vQ, .999999, 1.); }`,
  fs: HEAD + LIGHT + SKYCOL + `
layout(location = 0) out vec4 oC; in vec2 vQ; uniform vec2 uTan;
void main() {
  vec3 f = cross(uUp.xyz, uRight.xyz), d = normalize(f + uRight.xyz * vQ.x * uTan.x + uUp.xyz * vQ.y * uTan.y);
  vec3 c = skyColor(d, 1.); float s = dot(d, uSun.xyz); c += vec3(2.6, 2.1, 1.3) * smoothstep(.9986, .9991, s) + vec3(.9, .65, .3) * smoothstep(.985, 1., s) * .5;
  c = mix(c, HAZE, smoothstep(.05, -.02, d.y)); oC = uSet.y > .5 ? vec4(grade(c), 1.) : vec4(c, 1.);
}`,
}
export const water = {
  vs: HEAD + `
layout(location = 0) in vec4 aW;   // x, y, z, metres along the stream (or -1 on still water)
out vec3 vP; out float vA; uniform float uSea;
void main() { vec3 p = aW.xyz; if (uSea > .5) { p.xz += floor(uEye.xz / 4.) * 4.; p.y += (sin(T * .8 + p.x * .22) + sin(T * .63 + p.z * .27)) * .05; } vP = p; vA = aW.w; gl_Position = uVP * vec4(p, 1.); }`,
  fs: HEAD + LIGHT + SKYCOL + OUT + `
in vec3 vP; in float vA; uniform float uSea;
void main() {
  vec2 uv = mapUV(vP.xz); bool on = all(greaterThan(uv, vec2(.002))) && all(lessThan(uv, vec2(.998)));
  float pond = smoothstep(14.6, 16.9, length((vP.xz - vec2(-72., -46.)) * vec2(.86, 1.))); bool byPond = uSea < .5 && vP.y > 4.7 && vP.y < 5.2;
  float deep = on ? vP.y - texture(tHeight, uv).r : 9.; if (deep < 0.) discard;
  vec3 d = uEye.xyz - vP; float dist = length(d); vec3 v = d / dist;
  vec2 flow = vA >= 0. ? vec2(0., -T * .32) : vec2(T * .03, T * .021), w = vP.xz * .085;
  if (vA >= 0.) w = vec2((vP.x + vP.z) * .05, vA * .07);
  float a = texture(tNoise, w + flow).g, b = texture(tNoise, w * 1.7 - flow * .6 + .4).g;
  vec3 n = normalize(vec3((a - .5) * .34, 1., (b - .5) * .34));
  float k = 1. - exp(-deep * .55); vec3 c = mix(lin(vec3(.45, .92, .82)), lin(vec3(.04, .42, .62)), k); if (uSea < .5) c = mix(lin(vec3(.50, .90, .78)), lin(vec3(.08, .45, .50)), k);
  float shade = shadowAt(vP, vec3(0., 1., 0.)) * cloudShade(vP); c *= mix(.62, 1.12, shade);
  float f = .04 + .7 * pow(1. - max(dot(n, v), 0.), 4.); vec3 r = reflect(-v, n); r.y = abs(r.y); c = mix(c, skyColor(r, 1.), f * .85);
  // Foam where it meets the land, in moving rings, and flakes on the stream.
  float cell = texture(tNoise, vP.xz * .19 + flow * .5).b, ring = sin(deep * 9. - T * 1.5 + a * 5.), foam = smoothstep(.16, .04, deep + (cell - .3) * .22);
  foam = max(foam, smoothstep(.55, .8, ring) * smoothstep(1.1, .2, deep) * smoothstep(.34, .1, cell) * .9);
  if (vA >= 0.) foam = max(foam, smoothstep(.70, .76, a * .62 + b * .5) * .7);
  float fall = distance(vP.xz, vec2(-72., -60.2)); if (vP.y > 4.) foam = max(foam, smoothstep(3.4, 1.2, fall + cell * 3.));
  c = mix(c, vec3(.93, 1., 1.) * mix(.6, 1.2, shade), foam);
  vec3 h = normalize(uSun.xyz + v); c += vec3(1.7, 1.5, 1.1) * smoothstep(.5, .75, pow(max(dot(normalize(vec3((a - .5) * .9, 1., (b - .5) * .9)), h), 0.), 90.)) * shade;
  float al = clamp(max(mix(.35, .95, k), max(foam, f)), 0., 1.) * smoothstep(0., .05, deep); if (byPond) al *= vA >= 0. ? pond : 1. - pond * pond; c = fog(c, vP); put(c, al);
}`,
}
export const fall = {
  vs: HEAD + `layout(location = 0) in vec4 aW; out vec3 vP; out vec2 vU; void main() { vP = aW.xyz; vU = vec2(aW.x + 72., aW.w); vP.z += sin(vU.x * 3. + T * 2.) * .06; gl_Position = uVP * vec4(vP, 1.); }`,
  fs: HEAD + LIGHT + OUT + `
in vec3 vP; in vec2 vU;
void main() {
  float x = vU.x, y = vU.y, o = uHero.w;     // y: metres fallen
  float a = texture(tNoise, vec2(x * .16, y * .035 - T * .55)).g, b = texture(tNoise, vec2(x * .33 + .3, y * .05 - T * .8)).g, c = texture(tNoise, vec2(x * .5, y * .16 - T * 1.1)).b;
  float edge = 3.75 - abs(x) + (a - .5) * 1.1; if (edge < 0.) discard;
  // Fed mouths: the curtain parts from the middle.
  float gap = o * 2.9 * smoothstep(5.5, 10., y) - abs(x) + mix(-.6, (b - .5) * .8, min(o * 5., 1.)); if (gap > 0.) discard;
  float s = a * .6 + b * .5; vec3 col = mix(lin(vec3(.30, .72, .88)), lin(vec3(.80, .97, 1.)), smoothstep(.42, .60, s)); col = mix(col, vec3(1.15), smoothstep(.62, .68, s) + smoothstep(.5, .0, edge) * .7 + smoothstep(-.5, 0., gap) * step(.01, o) + smoothstep(12.2, 14.8, y + c * 1.5));
  float shade = cloudShade(vP); col *= mix(.72, 1.12, shade); put(fog(col, vP), clamp(.78 + smoothstep(.5, .65, s), 0., 1.));
}`,
}

// ---- small things in the air ---------------------------------------------------------------------------------------
export const dots = {
  vs: HEAD + `
layout(location = 0) in vec4 iP; layout(location = 1) in vec4 iC; layout(location = 2) in uint iK; layout(location = 3) in vec2 iA;
out vec2 vQ; out vec4 vC; flat out int vK; out float vA; out vec3 vP;
void main() {
  vec2 q = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2. - 1.; vQ = q; vK = int(iK); vA = iA.x; vC = iC.zyxw; vec3 r = uRight.xyz, u = uUp.xyz; float s = iP.w;
  if (vK == 6) { r = vec3(1., 0., 0.); u = vec3(0., 0., 1.); s *= .3 + iA.x; } else if (vK == 0) s *= .6 + .9 * iA.x; else if (vK == 3) s *= sin(min(iA.x * 1.4 + .15, 1.) * 3.14) + .1;
  if (vK == 9) { u = normalize(vec3(0., 1., 0.) + uUp.xyz * .2); q.y *= 1.35; }
  float a = vK == 8 ? iA.y * .8 : vK == 9 || vK == 6 || vK == 2 ? 0. : iA.y; float c = cos(a), n = sin(a); q = vec2(q.x * c - q.y * n, q.x * n + q.y * c); if (vK == 1 || vK == 7) q.x *= cos(iA.y * 2.3 + T * 4.);
  vP = iP.xyz + (r * q.x + u * q.y) * s * .5; gl_Position = uVP * vec4(vP, 1.);
}`,
  fs: HEAD + LIGHT + OUT + `
in vec2 vQ; in vec4 vC; flat in int vK; in float vA; in vec3 vP;
void main() {
  vec3 c = lin(vC.rgb); float r = length(vQ), a = 1., e = fwidth(r) + .02;
  if (vK == 0) { float n = texture(tNoise, vQ * .12 + vA * .1 + vC.b).g; a = smoothstep(1., .55, r + (n - .5) * .7) * (1. - vA) * .72; c *= mix(.75, 1.35, clamp(vQ.y * .5 + .6, 0., 1.)); }
  else if (vK == 1) { a = smoothstep(e, -e, abs(vQ.x) - .5 * (1. - vQ.y * vQ.y)) * smoothstep(1., .85, vA); c *= .8 + .5 * step(0., vQ.x); }
  else if (vK == 2) { vec2 q = vQ; q.y += .2; q.x *= 1.25 + q.y * .8; a = smoothstep(.8, .7, length(q)); c = mix(c, vec3(1.2), smoothstep(.35, .3, length(q - vec2(-.2, .15)))); }
  else if (vK == 3) { float k = atan(vQ.x, vQ.y), s = .52 + .38 * cos(k * 5.); s = mix(s, .42 + .5 * pow(abs(cos(k * 2.5)), 2.), .7); a = smoothstep(s + e, s - e, r); c = c * 1.5 + .25 * step(r, s * .6); }
  else if (vK == 4) { a = pow(max(1. - r, 0.), 1.6) * (1. - vA * vA); c = c * 3.2 + pow(max(1. - r, 0.), 6.) * 2.; }
  else if (vK == 5) { a = step(max(abs(vQ.x), abs(vQ.y)), .75) * smoothstep(1., .9, vA); c *= .75 + .5 * step(vQ.x, vQ.y); }
  else if (vK == 6) { a = smoothstep(.16, .08, abs(r - .82)) * (1. - vA) * .9; c *= 1.2; }
  else if (vK == 7) { a = step(abs(vQ.y), .6) * smoothstep(1., .85, vA); c *= 1.15; }
  else if (vK == 8) { float k = atan(vQ.x, vQ.y); a = smoothstep(.13, .07, abs(r - .76)) * step(.25, abs(fract(k / 1.5708) - .5)) + smoothstep(.15, .1, r); c = vec3(1.5, 1.35, .7); }
  else { float n = texture(tNoise, vec2(vQ.x * .2, vQ.y * .16 - T * .5) + vC.r).g; float s = r + (n - .5) * .8 + max(vQ.y, 0.) * .15; a = smoothstep(.85, .6, s); c = mix(vec3(2.6, .55, .08), vec3(3.2, 2.1, .55), smoothstep(.62, .25, s + vA * .3)); a *= 1. - vA * vA; }
  a *= vK == 3 ? 1. : 1.; if (a < .01) discard; c = fog(c, vP); if (vK == 4 || vK == 9) { oC = uSet.y > .5 ? vec4(grade(c) * a, a * .35) : vec4(c * a, a * .35); } else put(c, clamp(a, 0., 1.));
}`,
}
// Pollen, fireflies in the shade and falling leaves: the graphics card moves them all by itself.
export const motes = {
  vs: HEAD + `
out vec4 vC; flat out int vK; flat out float vR; uniform float uCount;
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float i = float(gl_VertexID); vec3 r = vec3(h1(i), h1(i + 1000.), h1(i + 2000.)); vK = i < uCount * .3 ? 1 : 0; vR = r.x * 6.28 + T * (1. + r.y);
  vec3 box = vK == 1 ? vec3(34., 16., 34.) : vec3(26., 9., 26.), o = r * box; o += vK == 1 ? vec3(sin(T * .6 + i) * 1.2 + T * .5, -T * (.6 + r.x * .5), cos(T * .5 + i) * 1.2) : vec3(sin(T * .4 + i) * .9, sin(T * .3 + i * 2.) * .6 + T * .05, cos(T * .33 + i) * .9);
  vec3 p = mod(o - uEye.xyz, box) - box * .5 + uEye.xyz; float h = textureLod(tHeight, mapUV(p.xz), 0.).r, sky = textureLod(tShape, mapUV(p.xz), 0.).b;
  float d = distance(p, uEye.xyz); vec4 q = uVP * vec4(p, 1.); gl_Position = p.y < h || h < .6 ? vec4(0., 0., -9., 1.) : q;
  float px = uRight.w / q.w; gl_PointSize = clamp((vK == 1 ? .22 : .05) * px, 1., 40.); float f = smoothstep(box.x * .5, box.x * .3, d) * smoothstep(.8, 2., d);
  float blink = pow(.5 + .5 * sin(T * (1.5 + r.y) + i), 3.); vC = vK == 1 ? vec4(mix(lin(vec3(.45, .70, .15)), lin(vec3(.95, .70, .2)), r.z), f) : mix(vec4(1.4, 1.25, .8, f * .55), vec4(1.8, 2.6, .5, f * blink), step(sky, .62));
}`,
  fs: HEAD + LIGHT + OUT + `
in vec4 vC; flat in int vK; flat in float vR;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float a; if (vK == 1) { float c = cos(vR), s = sin(vR); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); a = smoothstep(.06, -.06, abs(q.x) - .38 * (1. - q.y * q.y) * abs(cos(vR * 1.7))); } else a = pow(max(1. - length(q), 0.), 1.5); a *= vC.a; if (a < .01) discard; put(vC.rgb * (vK == 1 ? 1.3 : 1.), a); }`,
}

// ---- the picture as a whole ----------------------------------------------------------------------------------------
const QUAD = `#version 300 es
precision highp float; out vec2 vU; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; vU = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`
const P = `#version 300 es
precision highp float; in vec2 vU; layout(location = 0) out vec4 oC; uniform sampler2D tA; uniform vec4 uA;
`
export const bright = { vs: QUAD, fs: P + `void main() { vec2 e = uA.xy; vec4 a = texture(tA, vU + e * vec2(-1., -1.)), b = texture(tA, vU + e * vec2(1., -1.)), c = texture(tA, vU + e * vec2(-1., 1.)), d = texture(tA, vU + e); vec3 s = min((a.rgb + b.rgb + c.rgb + d.rgb) * .25, vec3(6.)); float l = max(s.r, max(s.g, s.b)); oC = vec4(s * smoothstep(1.35, 3., l), (a.a + b.a + c.a + d.a) * .25); }` }
export const down = { vs: QUAD, fs: P + `void main() { vec2 e = uA.xy; oC = (texture(tA, vU) * 4. + texture(tA, vU - e) + texture(tA, vU + e) + texture(tA, vU + vec2(e.x, -e.y)) + texture(tA, vU - vec2(e.x, -e.y))) / 8.; }` }
export const upward = { vs: QUAD, fs: P + `void main() { vec2 e = uA.xy; vec4 s = texture(tA, vU + vec2(-e.x * 2., 0.)) + texture(tA, vU + vec2(-e.x, e.y)) * 2. + texture(tA, vU + vec2(0., e.y * 2.)) + texture(tA, vU + e) * 2. + texture(tA, vU + vec2(e.x * 2., 0.)) + texture(tA, vU + vec2(e.x, -e.y)) * 2. + texture(tA, vU + vec2(0., -e.y * 2.)) + texture(tA, vU - e) * 2.; oC = s / 12. * uA.z; }` }
// Beams: the bright sky is smeared away from the sun.
export const rays = { vs: QUAD, fs: P + `void main() { vec2 d = (uA.xy - vU) / 26.; vec2 u = vU + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5); float s = 0., w = 1.; for (int i = 0; i < 24; i++) { s += texture(tA, u).a * w; u += d; w *= .955; } float r = length((uA.xy - vU) * vec2(uA.z, 1.)); oC = vec4(s / 15. * smoothstep(1.15, 0., r) * uA.w); }` }
export const final = { vs: QUAD, fs: HEAD.replace('#version 300 es', '#version 300 es') + LIGHT + `
in vec2 vU; layout(location = 0) out vec4 oC; uniform sampler2D tA; uniform sampler2D tB; uniform sampler2D tR; uniform vec4 uA;   // bloom, rays, hurt, vignette
void main() {
  vec3 c = texture(tA, vU).rgb; c += texture(tB, vU).rgb * uA.x; float r = texture(tR, vU).r * uA.y; c += vec3(1., .82, .5) * r;
  vec2 q = vU - .5; float v = dot(q, q); c *= 1. - v * uA.w; c = grade(c); c = mix(c, vec3(.75, .08, .04), uA.z * smoothstep(.12, .5, v));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; oC = vec4(c, 1.);
}` }
