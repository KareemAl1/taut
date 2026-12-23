// The big words. Every letter is an outline that can slide between the narrowest and the widest cut of the typeface, and can be pushed out of shape:
// its left and right edge, four places along its top and four along its foot are all springs, so a rope can stretch, squash and shake it.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  ShapeUtils,
  Vector2,
  Vector4,
} from 'three';
import { FACE, ORDER, letterInk, shadowOnWall } from './rope/flat.js';
const shift = /* glsl */ `
attribute vec4 cut; uniform vec2 uEdge, uWide; uniform vec4 uTop, uFoot, uWaist; uniform float uMix;
float along(vec4 s, float t) { float a = t, b = t - 1. / 3., c = t - 2. / 3., d = t - 1.; return s.x * b * c * d * -4.5 + s.y * a * c * d * 13.5 - s.z * a * b * d * 13.5 + s.w * a * b * c * 4.5; }
vec3 place() { vec2 p = mix(cut.xy, cut.zw, uMix); p.x /= mix(uWide.x, uWide.y, uMix); float x = mix(uEdge.x, uEdge.y, p.x), y = mix(along(uFoot, clamp(p.x, 0., 1.)), along(uTop, clamp(p.x, 0., 1.)), p.y), q = (y - uWaist.x) / uWaist.z, mid = (uEdge.x + uEdge.y) * .5; x = mid + (x - mid) * (1. - uWaist.y * exp(-q * q)); return vec3(x, y, ${FACE}); }`;
let font = null;
const cache = {},
  BINS = 14;
export const loadType = async (url) => (font = await (await fetch(url)).json());

// Long triangles would stay straight while the outline bends, and fill in part of a hole. So every long edge is halved until the inside can bend as well.
function split(P, T, m, cap) {
  const far = (a, b) => {
    const p = P[a],
      q = P[b],
      x = p[0] - q[0],
      y = p[1] - q[1],
      u = (x + (p[2] - q[2] - x) * m) / cap,
      v = y + (p[3] - q[3] - y) * m;
    return u * u + v * v > 0.0225;
  };
  for (let pass = 0; pass < 5; pass++) {
    const mids = new Map(),
      mid = (a, b) => {
        const q = a < b ? a * 65536 + b : b * 65536 + a;
        let k = mids.get(q);
        if (k === undefined) {
          k = -1;
          if (far(a, b)) {
            const u = P[a],
              v = P[b];
            k = P.push([(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2, (u[3] + v[3]) / 2]) - 1;
          }
          mids.set(q, k);
        }
        return k;
      },
      out = [];
    for (const t of T) {
      const [a, b, c] = t,
        x = mid(a, b),
        y = mid(b, c),
        z = mid(c, a),
        n = (x >= 0) + (y >= 0) + (z >= 0);
      if (!n) out.push(t);
      else if (n === 3) out.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
      else if (n === 1) {
        if (x >= 0) out.push([a, x, c], [x, b, c]);
        else if (y >= 0) out.push([a, b, y], [a, y, c]);
        else out.push([a, b, z], [z, b, c]);
      } else if (x < 0) out.push([a, b, y], [a, y, z], [z, y, c]);
      else if (y < 0) out.push([a, x, z], [x, b, c], [x, c, z]);
      else out.push([x, b, y], [a, x, y], [a, y, c]);
    }
    if (out.length === T.length) break;
    T = out;
  }
  return [P, T];
}

function outline(ch) {
  if (cache[ch]) return cache[ch];
  const G = font.g[ch],
    cap = font.cap,
    cs = G.c.map(([a, , b]) => {
      const P = [],
        n = a.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          A = [a[2 * i], a[2 * i + 1] / cap, b[2 * i], b[2 * i + 1] / cap],
          B = [a[2 * j], a[2 * j + 1] / cap, b[2 * j], b[2 * j + 1] / cap],
          k = Math.max(1, Math.ceil(Math.hypot((B[2] - A[2]) / cap, B[1] - A[1]) / 0.07));
        for (let q = 0; q < k; q++) P.push(A.map((v, c) => v + ((B[c] - v) * q) / k));
      }
      return P.filter((p, i) => {
        const o = P[(i + 1) % P.length];
        return Math.hypot(p[0] - o[0], (p[1] - o[1]) * cap) > 0.5 || Math.abs(p[2] - o[2]) > 0.5;
      });
    });
  const at = (m) => (P) => P.map((p) => new Vector2((p[0] + (p[2] - p[0]) * m) / cap, p[1] + (p[3] - p[1]) * m)),
    size = (P) => ShapeUtils.area(at(0.5)(P));
  cs.sort((a, b) => Math.abs(size(b)) - Math.abs(size(a)));
  // the holes belong to the biggest shape; anything wound the same way as it is a second shape that overlaps it (the leg of the R)
  const way = Math.sign(size(cs[0])),
    more = cs.slice(1).filter((c) => Math.sign(size(c)) === way),
    holes = cs.slice(1).filter((c) => !more.includes(c));
  cs.splice(0, cs.length, cs[0], ...holes, ...more);
  const pts = cs.flat();
  // The way a narrow S is cut into triangles does not fit a wide one: its corners would fill in. So every letter is cut again for each step in width, once.
  const steps = [],
    fit = (m) => {
      const k = Math.min(BINS, Math.max(0, Math.round(m * BINS)));
      if (steps[k]) return steps[k];
      const flat = at(k / BINS),
        tri = ShapeUtils.triangulateShape(flat(cs[0]), holes.map(flat));
      let n = cs[0].length + holes.flat().length;
      for (const c of more) {
        tri.push(...ShapeUtils.triangulateShape(flat(c), []).map((t) => t.map((i) => i + n)));
        n += c.length;
      }
      const [P, T] = split(pts.slice(), tri, k / BINS, cap),
        g = new BufferGeometry();
      g.setAttribute('cut', new BufferAttribute(new Float32Array(P.flat()), 4));
      g.setAttribute('position', new BufferAttribute(new Float32Array(3 * P.length), 3));
      g.setIndex(T.flat());
      return (steps[k] = g);
    };
  return (cache[ch] = fit);
}
const wide = (ch, m) => (font.g[ch].a[0] + (font.g[ch].a[2] - font.g[ch].a[0]) * m) / font.cap; // width over cap height
// how wide a word is at the narrowest cut (m = 0) or any other
export const span = (text, h, m = 0) => [...text].reduce((a, c) => a + wide(c, m) * h, 0);
// Widths for the letters of a word that is w wide and h tall: the same cut for all of them, unless a letter needs at least `least[i]` or has a fixed width.
export function share(text, w, h, { least = {}, fixed = {} } = {}) {
  const out = [];
  let set = { ...fixed };
  for (let pass = 0; pass < 3; pass++) {
    const open = [...text].map((c, i) => i).filter((i) => !(i in set)),
      left = w - Object.values(set).reduce((a, b) => a + b, 0);
    let lo = 0,
      hi = 1;
    const sum = (m) => open.reduce((a, i) => a + wide(text[i], m) * h, 0);
    for (let k = 0; k < 20; k++) {
      const m = (lo + hi) / 2;
      if (sum(m) < left) lo = m;
      else hi = m;
    }
    const k = left / sum(lo);
    [...text].forEach((c, i) => {
      out[i] = i in set ? set[i] : wide(c, lo) * h * k;
    });
    const low = open.filter((i) => least[i] && out[i] < least[i]);
    if (!low.length) break;
    low.forEach((i) => {
      set[i] = least[i];
    });
  }
  return out;
}
// how wide the hole of an O is when the letter is w wide and h tall, and where its bar sits
let ring = null;
const measured = () =>
  (ring ??= [0, 2].map((k) => {
    const ys = [],
      xs = [];
    font.g.O.c
      .map((c) => c[k])
      .sort((a, b) => Math.max(...a) - Math.max(...b))[0]
      .forEach((v, i) => (i % 2 ? ys : xs).push(v));
    return { a: font.g.O.a[k], w: Math.max(...xs) - Math.min(...xs), foot: Math.min(...ys), top: Math.max(...ys) };
  }));
export const hole = (w, h) => {
  const [n, b] = measured(),
    m = Math.min(1.1, Math.max(-0.05, ((w / h) * font.cap - n.a) / (b.a - n.a))),
    mix = (q) => n[q] + (b[q] - n[q]) * m,
    k = w / mix('a');
  return { w: mix('w') * k, foot: mix('foot') / font.cap, top: mix('top') / font.cap };
};

const none = new BufferGeometry(); // a letter is cut out when it is first drawn, not before
const N = 10; // l, r, top x 4, foot x 4
class Letter {
  constructor(ch) {
    this.ch = ch;
    this.a = [font.g[ch].a[0], font.g[ch].a[2]];
    this.x = new Float64Array(N);
    this.v = new Float64Array(N);
    this.g = new Float64Array(N);
    this.fresh = true;
    this.u = {
      uEdge: { value: new Vector2() },
      uWide: { value: new Vector2(...this.a) },
      uTop: { value: new Vector4() },
      uFoot: { value: new Vector4() },
      uWaist: { value: new Vector4(0, 0, 1, 0) },
      uMix: { value: 0 },
    };
    const m = (this.mesh = new Mesh(none, letterInk(shift, this.u))),
      dark = (this.dark = new Mesh(none, shadowOnWall(shift, this.u)));
    m.frustumCulled = dark.frustumCulled = false;
    m.renderOrder = ORDER.letters;
    dark.renderOrder = ORDER.onWall;
    m.add(dark);
    m.castShadow = true; // on the rope
    m.customDepthMaterial = new ShaderMaterial({
      side: DoubleSide,
      uniforms: this.u,
      vertexShader: `${shift}\nvoid main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(place(), 1.); }`,
      fragmentShader: 'void main() { gl_FragColor = vec4(1.); }',
    });
  }
  fit(m) {
    return outline(this.ch)(m);
  }
  goal(l, r, top, foot) {
    const g = this.g;
    g[0] = l;
    g[1] = r;
    for (let k = 0; k < 4; k++) {
      g[2 + k] = typeof top === 'number' ? top : top[k];
      g[6 + k] = typeof foot === 'number' ? foot : foot[k];
    }
    if (this.fresh) {
      this.fresh = false;
      this.x.set(g);
    }
  }
  put() {
    const { x, u, a } = this,
      w = x[1] - x[0],
      h = Math.max(0.01, (x[2] + x[3] + x[4] + x[5] - x[6] - x[7] - x[8] - x[9]) / 4),
      c = font.cap;
    u.uEdge.value.set(x[0], x[1]);
    u.uTop.value.set(x[2], x[3], x[4], x[5]);
    u.uFoot.value.set(x[6], x[7], x[8], x[9]);
    u.uMix.value = Math.min(1.12, Math.max(-0.04, (w / h - a[0] / c) / ((a[1] - a[0]) / c)));
    this.mesh.geometry = this.dark.geometry = this.fit(u.uMix.value);
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
    this.dark.material.dispose();
    this.mesh.customDepthMaterial.dispose();
  }
}
export class Word extends Group {
  constructor(text) {
    super();
    this.L = [];
    this.beat = 3.4;
    this.soft = 0.36;
    this.say(text);
    this.t = 0;
  }
  say(text) {
    this.L.forEach((l) => l.dispose());
    this.text = text;
    this.L = [...text.replace(/ /g, '')].map((c) => new Letter(c));
    this.L.forEach((l) => this.add(l.mesh));
    return this;
  }
  // straight to where it belongs
  snap() {
    for (const l of this.L) {
      l.x.set(l.g);
      l.v.fill(0);
      l.put();
    }
  }
  update(dt, calm) {
    let live = false;
    const k = (2 * Math.PI * this.beat) ** 2,
      c = 2 * this.soft * Math.sqrt(k),
      n = Math.max(1, Math.ceil(dt / 0.005)),
      h = dt / n;
    for (const l of this.L) {
      let far = 0;
      if (calm) {
        const f = 1 - Math.exp(-dt * 14);
        for (let i = 0; i < N; i++) {
          const d = l.g[i] - l.x[i];
          far = Math.max(far, Math.abs(d));
          l.x[i] += d * f;
          l.v[i] = 0;
        }
      } else
        for (let i = 0; i < N; i++) {
          let x = l.x[i],
            v = l.v[i];
          const g = l.g[i];
          for (let q = 0; q < n; q++) {
            v += ((g - x) * k - v * c) * h;
            x += v * h;
          }
          l.x[i] = x;
          l.v[i] = v;
          far = Math.max(far, Math.abs(g - x), Math.abs(v) * 0.05);
        }
      if (far > 0.004) live = true;
      else (l.x.set(l.g), l.v.fill(0));
      l.put();
    }
    return live;
  }
  // the word as it stands: left, right, top, foot of a letter
  box(i) {
    const x = this.L[i].x;
    return { l: x[0], r: x[1], t: Math.max(x[2], x[3], x[4], x[5]), b: Math.min(x[6], x[7], x[8], x[9]) };
  }
}
