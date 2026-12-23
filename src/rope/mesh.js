// Draws a rope: three strands of seven yarns laid round a centre line. The centre line lives in a small texture, everything else happens on the
// graphics card, so moving the rope costs one tiny upload per frame.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  FloatType,
  Mesh,
  NearestFilter,
  RGBAFormat,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
} from 'three';
import { ORDER, SUN, shadowOnLetters, shadowOnWall } from './flat.js';

const line = /* glsl */ `
uniform highp sampler2D tLine; uniform float uCount, uRad, uTwist; uniform vec2 uSpan, uGoesOn;
attribute vec3 at;
varying vec3 vN; varying vec4 vRope; varying vec3 vBeside; varying vec2 vDeep;
vec4 row(int i, int r) { return texelFetch(tLine, ivec2(clamp(i, 0, int(uCount) - 1), r), 0); }
void rope(out vec3 pos, out vec3 nor) {
  float u = mix(uSpan.x, uSpan.y, at.x); int i = int(floor(min(u, uCount - 1.001))); float f = u - float(i);
  vec4 a = row(i - 1, 0), b = row(i, 0), c = row(i + 1, 0), d = row(i + 2, 0);
  vec3 m0 = (c.xyz - a.xyz) * .5, m1 = (d.xyz - b.xyz) * .5; float f2 = f * f, f3 = f2 * f;
  vec3 p = b.xyz * (2. * f3 - 3. * f2 + 1.) + m0 * (f3 - 2. * f2 + f) + c.xyz * (3. * f2 - 2. * f3) + m1 * (f3 - f2);
  vec3 T = b.xyz * (6. * f2 - 6. * f) + m0 * (3. * f2 - 4. * f + 1.) + c.xyz * (6. * f - 6. * f2) + m1 * (3. * f2 - 2. * f); T = normalize(T);
  vec3 N = mix(row(i, 1).xyz, row(i + 1, 1).xyz, f); N = normalize(N - T * dot(N, T)); vec3 B = cross(T, N);
  float s = mix(b.w, c.w, f), lay = row(i, 1).w, R = uRad * mix(lay, row(i + 1, 1).w, f);
  // An end closes over: the last bit is pulled in to a round nose. Unless another piece of rope goes on from there.
  float nose = min(at.x * (uSpan.y - uSpan.x) + 99. * uGoesOn.x, (1. - at.x) * (uSpan.y - uSpan.x) + 99. * uGoesOn.y) * length(c.xyz - b.xyz) / R, cap = nose < .9 ? sqrt(max(0., 1. - pow(1. - nose / .9, 2.))) : 1.;
  float th = s * uTwist + at.y * 2.0943951, off = R * .52 * cap; vec3 U = N * cos(th) + B * sin(th), W0 = B * cos(th) - N * sin(th);
  vec3 Ts = normalize(T + W0 * off * uTwist), W = normalize(cross(Ts, U));
  float ph = at.z * 6.2831853, r = R * .5 * cap; vec3 n = U * cos(ph) + W * sin(ph);
  pos = p + U * off + n * r; nor = n; vDeep = p.yz; vBeside = -U * sin(ph) + W * cos(ph); vRope = vec4(s, at.y, ph, cos(ph));
}`;
const vert = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
${line}
void main() { vec3 transformed, objectNormal; rope(transformed, objectNormal); vN = objectNormal; vec3 transformedNormal = normalMatrix * objectNormal; vec4 worldPosition = modelMatrix * vec4(transformed, 1.);
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix * viewMatrix * worldPosition; }`;
const frag = /* glsl */ `
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uA, uB, uAdark, uBdark, uTape, uSun; uniform float uTipAt, uBound; uniform vec3 uSink; varying vec2 vDeep; varying vec3 vN; varying vec4 vRope; varying vec3 vBeside;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float fibre(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
#ifdef PLAIN
// While things move on a slow machine: one look at the shadow map instead of five, and none of the single fibres.
float sunlit() { vec4 q = vDirectionalShadowCoord[0]; return texture(directionalShadowMap[0], vec3(q.xy, q.z + directionalLightShadows[0].shadowBias)); }
#else
float sunlit() { return getShadowMask(); }
#endif
void main() {
  float s = vRope.x, yarn = 7. * (vRope.z - s * .62), groove = cos(yarn); bool chalk = vRope.y > 1.5;
  // near enough to see it: a thin dark line where two yarns meet, and the single fibres they are spun from
  float wide = fwidth(yarn), near = 1. - smoothstep(.2, .46, wide), close = 0., hair = 0., thread = 0.;
  #ifndef PLAIN
  close = 1. - smoothstep(.17, .3, wide); hair = fibre(vec2(yarn * 2.4 + vRope.y * 40., s * 1.1)) - .5; thread = fibre(vec2(yarn * 3.9 + vRope.y * 17. + s * 1.7, s * 1.3)) - .5;
  #endif
  vec3 n = normalize(vN + vBeside * (-sin(yarn) * .5 + hair * .55 + close * thread * .5));
  vec3 base = chalk ? uB : uA, dark = chalk ? uBdark : uAdark;
  float tip = uTipAt - s, bound = uBound * step(.8, tip) * step(tip, 2.5);
  if (bound > .5) { float coil = cos(tip * 11.); n = normalize(vN + vec3(0., 0., .2) * coil); base = uTape; dark = uBdark; groove = coil; }
  float sun = dot(n, uSun), lit = smoothstep(-.12, .55, sun) * sunlit();
  float inside = smoothstep(-1., .25, vRope.w), crease = mix(.72, 1., smoothstep(-1., -.1, groove)) * mix(.45, 1., inside) * (1. - near * .34 * (1. - smoothstep(-.99, -.84, groove)));
  float sky = .5 + .5 * n.z; vec3 c = mix(dark * (.62 + .55 * sky), base, lit) * crease * (1. + hair * .13 + close * thread * .3);
  c *= mix(vec3(1.), chalk ? vec3(.1, .125, .4) : vec3(.42), uSink.x * (1. - smoothstep(-1.35, -.8, vDeep.y)) * step(vDeep.x, uSink.y) * smoothstep(uSink.z - 1., uSink.z, vDeep.x)); // the part that runs behind a letter (between two heights) is in its shade, so the letter stays readable
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
const shade = /* glsl */ `${line}
void main() { vec3 p, n; rope(p, n); vN = n; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); }`;
const place = `${line}\nvec3 place() { vec3 p, n; rope(p, n); return p; }`;

const none = new BufferGeometry(),
  shapes = {};
function shape(rings, round) {
  const key = rings + '/' + round;
  if (shapes[key]) return shapes[key];
  const pos = new Float32Array((rings + 1) * 3 * (round + 1) * 3),
    idx = new Uint32Array(rings * 3 * round * 6);
  let v = 0,
    k = 0;
  for (let s = 0; s < 3; s++)
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j <= round; j++) {
        pos[v++] = i / rings;
        pos[v++] = s;
        pos[v++] = j / round;
      }
  for (let s = 0; s < 3; s++)
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < round; j++) {
        const a = (s * (rings + 1) + i) * (round + 1) + j,
          b = a + round + 1;
        idx[k++] = a;
        idx[k++] = a + 1;
        idx[k++] = b;
        idx[k++] = b;
        idx[k++] = a + 1;
        idx[k++] = b + 1;
      }
  const g = new BufferGeometry();
  g.setAttribute('at', new BufferAttribute(pos, 3));
  g.setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.drawRange.count = Infinity;
  return (shapes[key] = g);
}
// Every rope can be drawn in two ways: `fine`, or `plain` for a slow machine while things move, with fewer corners and without the single fibres.
const PLAIN = { rings: 0.36, round: 10 },
  ropes = [];
let isPlain = false;
export function drawPlain(on) {
  if (on === isPlain) return;
  isPlain = on;
  ropes.forEach((r) => r.dress());
}
export function ropeMesh({ max = 512, rings = 900, round = 18, radius = 1 } = {}) {
  const data = new Float32Array(max * 4 * 2),
    tex = new DataTexture(data, max, 2, RGBAFormat, FloatType);
  tex.minFilter = tex.magFilter = NearestFilter;
  const own = {
      tLine: { value: tex },
      uCount: { value: 2 },
      uRad: { value: radius },
      uTwist: { value: 0.72 },
      uSpan: { value: new Vector2(0, 1) },
      uGoesOn: { value: new Vector2() },
    },
    c = (h) => ({ value: new Color(h) });
  const uniforms = {
      ...UniformsUtils.clone(UniformsLib.lights),
      ...own,
      uA: c('#ff4b1f'),
      uB: c('#f7efe0'),
      uAdark: c('#8f1a12'),
      uBdark: c('#7d86b0'),
      uTape: c('#f7efe0'),
      uSun: { value: SUN },
      uTipAt: { value: -99 },
      uBound: { value: 0 },
      uSink: { value: new Vector3(0, 99, -99) }, // how much, and between which heights: top, foot
    },
    look = (defines) =>
      new ShaderMaterial({ lights: true, vertexShader: vert, fragmentShader: frag, uniforms, defines }),
    fine = look({}),
    simple = look({ PLAIN: 1 });
  const mesh = new Mesh(none, fine),
    onWall = new Mesh(none, shadowOnWall(place, own)),
    onLetters = new Mesh(none, shadowOnLetters(place, own));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.renderOrder = ORDER.rope;
  onWall.renderOrder = ORDER.onWall;
  onLetters.renderOrder = ORDER.onLetters;
  mesh.add(onWall, onLetters);
  Object.assign(mesh, { uniforms, onWall, onLetters, looks: [fine, simple] });
  mesh.dress = () => {
    const g = isPlain ? shape(Math.round(rings * PLAIN.rings), PLAIN.round) : shape(rings, round);
    mesh.material = isPlain ? simple : fine;
    for (const m of [mesh, onWall, onLetters]) {
      m.geometry = g;
      m.frustumCulled = false;
    }
  };
  mesh.dress();
  ropes.push(mesh);
  mesh.customDepthMaterial = new ShaderMaterial({
    uniforms: own,
    vertexShader: shade,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.); }',
  });
  // x: points; s: how far along the rope each point is; from, to: which part to draw; on: whether another rope goes on from the start, from the end; first: a direction to hold the twist steady at the start; fat: thickness per point
  mesh.lay = (x, n, s, { from = 0, to = n - 1, on = [0, 0], first = [0, 0, 1], fat = 1 } = {}) => {
    let [nx, ny, nz] = first;
    for (let i = 0; i < n; i++) {
      const a = 3 * Math.max(0, i - 1),
        b = 3 * Math.min(n - 1, i + 1);
      let tx = x[b] - x[a],
        ty = x[b + 1] - x[a + 1],
        tz = x[b + 2] - x[a + 2];
      const l = Math.hypot(tx, ty, tz) || 1;
      tx /= l;
      ty /= l;
      tz /= l;
      const d = nx * tx + ny * ty + nz * tz;
      nx -= d * tx;
      ny -= d * ty;
      nz -= d * tz;
      let m = Math.hypot(nx, ny, nz);
      if (m < 1e-4) {
        nx = -ty;
        ny = tx;
        nz = 0;
        m = Math.hypot(nx, ny) || 1;
      }
      nx /= m;
      ny /= m;
      nz /= m;
      const o = 4 * i,
        q = 4 * (max + i);
      data[o] = x[3 * i];
      data[o + 1] = x[3 * i + 1];
      data[o + 2] = x[3 * i + 2];
      data[o + 3] = typeof s === 'function' ? s(i) : s[i];
      data[q] = nx;
      data[q + 1] = ny;
      data[q + 2] = nz;
      data[q + 3] = typeof fat === 'number' ? fat : fat[i];
    }
    own.uCount.value = n;
    own.uSpan.value.set(from, to);
    own.uGoesOn.value.set(...on);
    tex.needsUpdate = true;
  };
  // which way the first strand points, before it is twisted: two ropes that share it at their joint look like one
  mesh.across = (u) => {
    const q = 4 * (max + Math.round(u));
    return [data[q], data[q + 1], data[q + 2]];
  };
  return mesh;
}
