// HOLD. The word hangs from the bowline by its O. Its H is as wide as the L and the D together, so it balances.
import { clamp, mix, ease } from '../maths.js';
import { Line } from '../rope/line.js';
import { even } from '../rope/curves.js';
import { loose, held, looseBar, heldBar } from '../rope/held.js';
import { hole } from '../type.js';
import { Stop, EDGE } from './base.js';

const flat = (P) => Float64Array.from(P.flat());
// the short end is left long enough to be seen: it hangs into the loop, bent a little to the middle so it clears the rope beside it
const tail = (P, k = 16, bend = [0.08, 0, 0.02]) => {
  const n = P.length,
    o = new Float64Array(n + 3 * k);
  o.set(P);
  let d = [0, 1, 2].map((c) => (P[n - 3 + c] - P[n - 9 + c]) / 0.4);
  for (let i = n; i < o.length; i += 3) {
    d = d.map((v, c) => v + bend[c]);
    const l = Math.hypot(...d);
    d = d.map((v) => v / l);
    for (let c = 0; c < 3; c++) o[i + c] = o[i - 3 + c] + d[c] * 0.2;
  }
  return o;
};
export class Hold extends Stop {
  constructor(el, say) {
    super(el, say);
    this.a = this.va = this.b = this.vb = 0;
    this.sink = this.vs = 0;
    this.turned = this.sunk = 0; // as it was last drawn
    this.load = 0;
  }
  fit(V) {
    this.z = V.wide ? Math.min(1, V.h / V.unit / 26.4) : 1;
    super.fit(V);
  }
  build() {
    const { V, hw, hh } = this;
    this.W = V.wide ? Math.min(2 * (hw - EDGE), 33) : 2 * (hw - EDGE) - 3;
    this.x0 = !V.wide ? -2 : this.C.l > 0 ? clamp(this.C.l - 5.8, -3, 0) : 0;
    this.H = V.wide ? 6 : 5.4;
    this.far = V.wide ? clamp((0.27 * (hw - 11)) / 9, 0.08, 0.27) : 0.05;
    this.D = V.wide ? 1.7 : 3.4;
    const low = V.wide ? -hh + EDGE : this.C.t + 0.9;
    this.low = low + (V.wide ? 0.5 : 0);
    this.top = hh + 9;
    const H1 = this.H * (V.wide ? 1.16 : 1.08);
    this.y0 = this.low + H1 * hole(this.wide(1)[1], H1).top + this.D + 0.14 - looseBar;
    this.P0 = tail(even(flat(loose), 0.2));
    this.P1 = tail(even(flat(held), 0.2));
    const m = Math.min(this.P0.length, this.P1.length);
    this.P0 = this.P0.slice(-m);
    this.P1 = this.P1.slice(-m);
    const cut = this.cut(this.P0, this.y0);
    this.P0 = cut;
    this.P1 = this.P1.slice(-cut.length);
    for (const P of [this.P0, this.P1])
      for (let i = 1; i < P.length; i += 3) {
        P[i] += this.y0;
        P[i - 1] += this.x0;
      }
    this.lean = Math.atan2(2.3, this.top - this.y0 - looseBar);
    this.line = new Line(this.P0, 0.2, { ends: [1, 0], mu: 3, pose: (g) => this.hang(g) });
    this.enter = Math.max(0, this.top - hh - 1);
    this.a = this.va = this.b = this.vb = this.sink = this.vs = this.load = 0;
    this.loaded = false;
    this.diff = this.P1.map((v, i) => v - this.P0[i]);
  }
  // keep only the rope below a point well above the screen
  cut(P, y) {
    let i = 0;
    while (i < P.length - 6 && P[i + 1] + y > this.hh + 9) i += 3;
    return P.slice(i);
  }
  wide(t) {
    const W = this.W * mix(1, this.V.wide ? 0.8 : 0.94, t),
      o = W * 0.27,
      r = (W - o) / 2,
      d = r * 0.55;
    return [r, o, r - d, d];
  }
  // the finished shape, loaded, and turned about the place where the rope comes in
  hang(g) {
    const R = this.line,
      n = R.n,
      k = ease(this.load),
      A = this.a + this.lean * k,
      c = Math.cos(A),
      s = Math.sin(A),
      px = this.P0[0],
      py = this.top,
      D = this.diff,
      m = D.length / 3;
    for (let i = 0; i < n; i++) {
      const q = Math.min(m - 1.001, Math.max(0, (R.len - (n - 1 - i) * R.L) / 0.2)),
        j = Math.floor(q),
        f = q - j;
      const x = g[3 * i] + k * mix(D[3 * j], D[3 * j + 3], f) - px,
        y = g[3 * i + 1] + k * mix(D[3 * j + 1], D[3 * j + 4], f) - this.sink - py;
      g[3 * i] = px + x * c - y * s;
      g[3 * i + 1] = py + x * s + y * c;
      g[3 * i + 2] += k * mix(D[3 * j + 2], D[3 * j + 5], f);
    }
  }
  // the underside of the O's bar rests on the loop: where that place is now
  get hook() {
    const k = ease(this.load),
      A = this.a + this.lean * k,
      c = Math.cos(A),
      s = Math.sin(A),
      x = this.x0 - this.P0[0],
      y = this.y0 + mix(looseBar, heldBar, k) - this.sink - this.top;
    return [this.P0[0] + x * c - y * s, this.top + x * s + y * c];
  }
  update(dt) {
    const R = this.line,
      calm = this.V.calm;
    if (R.tied && !this.loaded) {
      this.loaded = true;
      if (!calm) this.vb = 0.5;
      this.say('drop');
    }
    if (!R.tied && this.loaded && this.tieTo < 1) this.loaded = false;
    const want = this.loaded ? 1 : 0;
    let live = Math.abs(want - this.load) > 1e-3;
    this.load = calm && !this.first ? want : clamp(this.load + (Math.sign(want - this.load) * dt) / 0.5);
    this.first = true;
    const n = Math.max(1, Math.ceil(dt / 0.004)),
      h = dt / n,
      l = Math.max(8, this.top - this.hook[1]);
    for (let i = 0; i < n; i++) {
      if (!want && !this.held) {
        this.a *= 0.98;
        this.b *= 0.98;
        this.sink *= 0.98;
        this.va = this.vb = this.vs = 0;
        continue;
      }
      let pull = 0,
        down = 0,
        twist = 0;
      if (this.held) {
        pull = clamp((this.aim - this.a) * 90, -30, 30) - this.va * 9;
        down = (this.deep - this.sink) * 160 - this.vs * 14;
        twist = (this.tilt - this.b) * 60 - this.vb * 7;
      }
      this.va += (-(120 / l) * Math.sin(this.a) - this.va * (calm ? 6 : 0.42) + pull) * h;
      this.a = clamp(this.a + this.va * h, -this.far - 0.02, this.far + 0.02);
      this.vs += ((this.D - this.sink) * (calm ? 60 : 210) - this.vs * (calm ? 16 : 5.4) + down) * h;
      this.sink += this.vs * h;
      this.vb += (-this.b * 46 - this.vb * (calm ? 14 : 1.5) - this.va * 1.6 + twist) * h;
      this.b = clamp(this.b + this.vb * h, -0.9, 0.9);
    }
    live ||=
      Math.abs(this.va) + Math.abs(this.vb) + Math.abs(this.vs) > 0.004 ||
      this.held ||
      (want && Math.abs(this.D - this.sink) + Math.abs(this.a) + Math.abs(this.b) > 0.01);
    if (live) R.awake = Math.max(R.awake, 0.3);
    // the end of a letter is some fourteen rope radii from the hook, so the smallest swing shows there first
    const turn = 14 * (this.a + this.b),
      seen = Math.abs(turn - this.turned) + Math.abs(this.sink - this.sunk) > Line.least;
    if (!super.update(dt) && !seen) return false;
    this.turned = turn;
    this.sunk = this.sink;
    return true;
  }
  shape() {
    const t = ease(this.load),
      H = this.H * mix(1, this.V.wide ? 1.16 : 1.08, t),
      w = this.wide(t),
      top = hole(w[1], H).top * H,
      [x, y] = this.hook,
      W = this.word;
    this.rope.uniforms.uSink.value.set(1, y + 1.4, -99);
    W.position.set(x, y, 0);
    W.rotation.z = this.a + this.b;
    const lag = this.V.calm ? 0 : clamp(this.va * 0.55, -0.8, 0.8);
    let l = -w[0] - w[1] / 2;
    w.forEach((a, i) => {
      const q = i === 1 ? 0 : (l + a / 2) * 0.05 * lag;
      W.L[i].goal(l, l + a, H - top + q, -top + q);
      l += a;
    });
  }
  pick(x, y, within) {
    const [hx, hy] = this.hook,
      A = -(this.a + this.b),
      dx = x - hx,
      dy = y - hy,
      u = dx * Math.cos(A) - dy * Math.sin(A),
      v = dx * Math.sin(A) + dy * Math.cos(A),
      p = this.line.pick(x, y, within);
    if (p) return p;
    const a = this.word.box(0),
      b = this.word.box(3);
    return u > a.l && u < b.r && v > a.b - 0.5 && v < a.t + 0.5 ? { u: 0, z: 0, d: 0, word: true } : null;
  }
  grab(p, x, y) {
    if (!this.line.tied) return;
    this.held = this.used = true;
    const [hx, hy] = this.hook;
    this.from = [x, y, this.a, this.b, this.sink];
    this.arm = [x - hx, y - hy];
    this.deep = this.sink;
    this.aim = this.a;
    this.tilt = this.b;
  }
  drag(x, y) {
    if (!this.held) return;
    const l = Math.max(8, this.top - this.from[1]);
    this.aim = clamp(this.from[2] + (x - this.from[0]) / l, -this.far, this.far);
    this.deep = clamp(this.from[4] + (this.from[1] - y) * 0.45, -0.6, this.D + 2.2);
    this.tilt = clamp(this.from[3] + (y - this.from[1]) * clamp(this.arm[0] / 14, -1, 1) * 0.06, -0.5, 0.5);
  }
  drop() {
    this.held = false;
  }
  press() {
    if (!this.line.tied) return this.finish();
    this.used = true;
    const d = this.V.wide ? (this.a > 0.02 ? -1 : 1) : this.a < -0.02 ? 1 : -1;
    /* upright, there is more room on the left */ if (this.V.calm) {
      this.held = true;
      this.from = [0, 0, 0, 0, this.sink];
      this.aim = 0.12 * d;
      this.deep = this.sink;
      this.tilt = 0;
      clearTimeout(this.nudge);
      this.nudge = setTimeout(() => {
        this.held = false;
      }, 700);
    } else {
      this.va += (this.V.wide ? 1.48 * this.far : 0.2) * d;
      this.vb -= (this.V.wide ? 4 * this.far : 1.2) * d;
    }
    this.say('push');
  }
  knob() {
    const [x, y] = this.hook;
    return this.near((a, b) => Math.abs(a - x - 4) + Math.abs(b - y - 4));
  }
}
