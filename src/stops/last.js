// THE END. What is left of the rope lies slack on a slack word, with every knot that is still in it: the visitor's own first. One pull, and the page
// ends on the word it began with.
import { clamp, mix, ease } from '../maths.js';
import { Line } from '../rope/line.js';
import { smooth } from '../rope/curves.js';
import { meets } from '../rope/diagram.js';
import { share } from '../type.js';
import { Stop, EDGE, AIR, thirds } from './base.js';
import * as tight from '../rope/tight.js';

const trimmed = (P, lead = 1.5) => {
  const X = meets(P).flatMap((m) => [m.a, m.b]),
    n = P.length / 3,
    from = Math.floor(Math.min(...X)),
    to = Math.ceil(Math.max(...X));
  let l = 99,
    r = -99;
  for (let i = from; i <= to; i++) {
    l = Math.min(l, P[3 * i]);
    r = Math.max(r, P[3 * i]);
  }
  let a = from,
    b = to;
  while (a > 0 && P[3 * a] > l - lead) a--;
  while (b < n - 1 && P[3 * b] < r + lead) b++;
  const o = [];
  for (let i = a; i <= b; i++) o.push([P[3 * i] - P[3 * a], P[3 * i + 1], P[3 * i + 2]]);
  return o;
};
// half a turn about the rope: seen from behind, still the same knot
const over = (P) => P.map(([x, y, z]) => [x, -y, -z]);
const KEPT = [trimmed(tight.overhand), trimmed(tight.eight), over(trimmed(tight.bowline))];
export class Last extends Stop {
  constructor(el, say, yours) {
    super(el, say);
    this.yours = yours;
    this.flow = true;
    this.strip = el.querySelector('.strip');
    this.big = el.querySelector('.end__big');
    this.links = [...el.querySelectorAll('.strip a')];
    this.had = null;
    this.looks = 0;
    this.ten = this.vt = 0; // how taut: 0 lies there, 1 is straight
  }
  // the visitor's knot as it was pulled tight, turned so it lies along the rope
  mine() {
    const F = this.yours.line;
    if (!F?.free || !NAMES_OK(this.yours.is)) return null;
    const X = meets(F.x);
    if (X.length < 3) return null;
    const all = X.flatMap((m) => [m.a, m.b]),
      a = Math.max(0, Math.floor(Math.min(...all)) - 5),
      b = Math.min(F.n - 1, Math.ceil(Math.max(...all)) + 5),
      P = [],
      x0 = F.x[3 * a],
      y0 = F.x[3 * a + 1],
      dx = F.x[3 * b] - x0,
      dy = F.x[3 * b + 1] - y0,
      d = Math.hypot(dx, dy);
    if (d < 5 || b - a > 150) return null;
    const c = dx / d,
      s = dy / d;
    for (let i = a; i <= b; i++) {
      const x = F.x[3 * i] - x0,
        y = F.x[3 * i + 1] - y0;
      P.push([x * c + y * s, y * c - x * s, F.x[3 * i + 2]]);
    }
    return P;
  }
  fit(V) {
    const own = (this.had = this.mine()),
      list = (this.list = [...(own ? [own] : []), ...KEPT]);
    const text =
      list.length > 3 ? 'Four knots are still in the rope, and one is yours.' : 'Three knots are still in the rope.';
    if (this.big.textContent !== text) this.big.textContent = text;
    this.strip.classList.toggle('is-full', list.length > 3);
    this.size = list.map((P) => ({
      w: Math.max(...P.map((p) => p[0])),
      top: Math.max(...P.map((p) => p[1])) + 1,
      low: Math.min(...P.map((p) => p[1])) - 1,
    }));
    this.gap = V.wide ? 4 : 2.2;
    const total = this.size.reduce((a, q) => a + q.w, 0) + this.gap * list.length;
    // small enough for all the knots in a row, and in a low window for the word to keep a third of the height
    const room = 0.68 * this.strip.offsetHeight - V.band - 6 - Math.max(...this.links.map((l) => l.offsetHeight)),
      high = Math.max(...this.size.map((q) => q.top)) - Math.min(...this.size.map((q) => q.low));
    this.z = Math.min(0.9, V.w / V.unit / (total + (V.wide ? 3 : 1)), Math.max(0.45, room / V.unit / high));
    this.lead = Math.max(this.gap, V.w / V.unit / this.z - total + this.gap - 1.4);
    super.fit(V);
  }
  build() {
    const { V, hw, hh, list, size, gap } = this,
      u = V.unit * this.z,
      name = Math.max(...this.links.map((l) => l.offsetHeight)) / u;
    this.floor = hh - (this.strip.offsetTop + this.strip.offsetHeight) / u;
    // the rope lies as high as the names above it allow, but no higher than the letters can reach without looking stretched
    const mean = (2 * (hw - EDGE)) / 5,
      y = Math.min(
        hh - (V.band + 6) / u - name - Math.max(...size.map((q) => q.top)) + 0.4,
        this.floor + (V.wide ? 2.1 : 3) * mean + 2.5,
      ),
      ox = -hw;
    this.D = 0.4 * (y - 1 - this.floor); // how far the heavy end sinks when the rope is slack
    let at = this.lead;
    const pts = [
      [ox - 14, y, 0],
      [ox - 6, y, 0],
    ];
    list.forEach((P, i) => {
      pts.push(...P.map((p) => [ox + at + p[0], y + p[1], p[2]]));
      at += size[i].w + gap;
    });
    this.y0 = y;
    this.line = new Line(smooth(pts, 0.2), 0.2, { ends: [1, 0], mu: 1.2, pose: (g) => this.hang(g) });
    this.string(ox, y);
    this.enter = 0;
    this.seamTop = 999;
    this.seamFoot = -999;
    const n = this.links.length - list.length;
    this.links.forEach((l, i) => {
      l.hidden = i < n;
    });
    this.half = this.links.map((l) => l.offsetWidth / 2);
    this.high = this.links.map((l) => l.offsetHeight);
    this.ten = this.vt = 0;
    this.want = 0;
    this.calmed();
    if (this.word.text !== 'SLACK') this.word.say('SLACK');
  }
  where() {
    return 1;
  }
  tie(t, now) {
    if (!this.V) return;
    // the knot of the stop above can still change while this one is already in sight
    if (now || (!this.held && this.yours.pg.on && ++this.looks % 20 === 0)) {
      const mine = JSON.stringify(this.mine());
      if (mine !== JSON.stringify(this.had) && (now || mine === this.last)) this.fit(this.V);
      this.last = mine;
    }
    if (!now) return;
    // it drops on to the word as the page gets there
    if (!this.V.calm && !this.locked)
      this.beads.forEach((b, j) => {
        b.y = 1.6 + 0.5 * j;
      });
  }
  get done() {
    return true;
  }
  amount() {}
  // The knots hang on the rope like beads. Each one moves and turns in one piece, so nothing anyone does here can pull it apart, and drags its neighbours along.
  string(ox, oy) {
    const { size, gap } = this;
    let at = this.lead;
    const B = (this.beads = size.map((q, j) => {
        const b = { j, a: at - 0.8, b: at + q.w + 0.8, c: at + q.w / 2, x: 0, y: 0, vx: 0, vy: 0, r: 0, X: 0, Y: 0 };
        b.px = ox + b.c;
        b.py = oy;
        at += q.w + gap;
        return b;
      })),
      R = this.line,
      g = R.goal;
    R.aim(R.len);
    this.on = Array.from({ length: R.n }, (_, i) => {
      const s = g[3 * i] - ox;
      let j = B.findIndex((b) => s < b.b);
      if (j < 0) j = B.length - 1;
      const b = B[j],
        from = j ? B[j - 1].b : b.a - 5;
      return s >= b.a ? [j, j, 1] : [j - 1, j, ease((s - from) / (b.a - from))];
    });
    this.grip = -1;
    this.settle();
  }
  // where every knot is now: its place on the slack or the straight rope, and what a hand or a swing adds to that
  settle() {
    const B = this.beads,
      k = this.ten,
      first = B[0].c,
      long = B.at(-1).c - first;
    for (const b of B) {
      const t = (b.c - first) / long;
      b.X = b.x + 1.2 * k * t;
      b.Y = b.y - this.D * (1 - k) * (0.1 + 0.3 * t + 0.6 * t * t);
    }
    B.forEach((b, j) => {
      const l = B[j - 1] || { Y: 0, c: b.c - 14 },
        r = B[j + 1] || b;
      b.r = Math.atan((r.Y - l.Y) / (r.c - l.c));
    });
  }
  hang(g) {
    const B = this.beads,
      c = B.map((b) => Math.cos(b.r)),
      s = B.map((b) => Math.sin(b.r));
    for (let i = 0; i < this.on.length; i++) {
      const [p, q, f] = this.on[i],
        x = g[3 * i],
        y = g[3 * i + 1];
      let X = 0,
        Y = 0;
      for (const [j, k] of [
        [p, 1 - f],
        [q, f],
      ]) {
        if (!k) continue;
        if (j < 0) {
          X += x * k;
          Y += y * k;
          continue;
        }
        const b = B[j],
          u = x - b.px,
          v = y - b.py;
        X += (b.px + b.X + u * c[j] - v * s[j]) * k;
        Y += (b.py + b.Y + u * s[j] + v * c[j]) * k;
      }
      g[3 * i] = X;
      g[3 * i + 1] = Y;
    }
  }
  // slack: every letter only as tall as the rope on top of it leaves it. Taut: one straight line.
  shape() {
    const T = this.word.text,
      l0 = -this.hw + EDGE,
      W = 2 * (this.hw - EDGE),
      most = this.y0 - 1 - AIR,
      tops = [];
    let level = most;
    const w = share(T, W, (most - this.floor) * 0.8);
    this.row(w, l0, (l, a, b, i) => {
      tops[i] = thirds.map((q) => Math.min(most, this.under(mix(a, b, q), 1.4) - AIR));
      level = Math.min(level, ...tops[i]);
    });
    const straight = T === 'TAUT' ? clamp(this.ten * 1.2) : 0;
    this.row(w, l0, (l, a, b, i) =>
      l.goal(
        a,
        b,
        tops[i].map((y) => Math.max(this.floor + 2, mix(y, level, straight))),
        this.floor,
      ),
    );
  }
  grab(p, x, y) {
    const s = this.line.x[3 * Math.round(p.u)] + this.hw;
    let best = 0;
    this.beads.forEach((b, j) => {
      if (Math.abs(b.c - s) < Math.abs(this.beads[best].c - s)) best = j;
    });
    this.held = this.used = true;
    this.shaken = false;
    this.grip = best;
    const b = this.beads[best];
    this.from = [x, y];
    this.at0 = [b.x, b.y];
    this.to = [b.x, b.y];
    this.base = this.locked ? 1 : 0;
    this.turn = { x, y, dx: 0, dy: 0, at: [] };
  }
  // a knot gives easily at first, then hardly at all, and what does not give pulls the whole rope straight
  drag(x, y) {
    if (!this.held) return;
    const dx = x - this.from[0] + this.at0[0],
      dy = y - this.from[1] + this.at0[1],
      d = Math.hypot(dx, dy) || 1,
      most = dy < 0 ? 1.7 : 2.4,
      k = (most * (1 - Math.exp(-d / most))) / d;
    this.to = [dx * k, dy * k];
    if (!this.shaken) this.want = clamp(this.base + (Math.hypot(x - this.from[0], y - this.from[1]) - 1) / 4.4);
    this.shake(x, y);
    if (this.shaken) this.want = 0;
  }
  drop() {
    if (!this.held) return;
    this.held = false;
    this.grip = -1;
    if (this.shaken) return;
    const was = this.locked;
    this.locked = this.want > 0.7;
    this.want = +this.locked;
    if (this.locked && !was) this.say('tight');
    this.label();
  }
  press() {
    this.locked = !this.locked;
    this.want = +this.locked;
    this.say(this.locked ? 'tight' : 'loose');
    this.label();
  }
  update(dt) {
    const B = this.beads,
      calm = this.V.calm,
      n = Math.max(1, Math.ceil(dt / 0.004)),
      h = dt / n,
      damp = calm ? 16 : 3.2,
      was = this.ten;
    let live = this.held;
    for (let q = 0; q < n; q++) {
      this.vt += ((this.want - this.ten) * 330 - this.vt * (calm ? 40 : 11)) * h;
      this.ten += this.vt * h;
      B.forEach((b, j) => {
        for (const [k, v, c] of [
          ['x', 'vx', 0],
          ['y', 'vy', 1],
        ]) {
          const l = B[j - 1]?.[k] ?? 0,
            r = B[j + 1]?.[k] ?? b[k];
          let f = -(55 + 60 * clamp(this.ten)) * b[k] + 70 * (l - b[k]) + 70 * (r - b[k]) - damp * b[v];
          if (j === this.grip) f = (this.to[c] - b[k]) * 420 - b[v] * 34;
          b[v] += f * h;
        }
      });
      B.forEach((b) => {
        b.x += b.vx * h;
        b.y += b.vy * h;
      });
    }
    if (Math.abs(this.want - this.ten) + 0.05 * Math.abs(this.vt) > 0.002) live = true;
    else {
      this.ten = this.want;
      this.vt = 0;
    }
    for (const b of B)
      if (Math.abs(b.x) + Math.abs(b.y) + 0.1 * (Math.abs(b.vx) + Math.abs(b.vy)) > 0.004) live = true;
      else b.x = b.y = b.vx = b.vy = 0;
    if (live || this.moving) {
      this.settle();
      this.line.awake = Math.max(this.line.awake, 0.3);
      this.calmed();
    }
    this.moving = live;
    // half way there, the word is another word
    const word = this.ten > 0.55 ? 'TAUT' : this.ten < 0.45 ? 'SLACK' : this.word.text;
    if (word !== this.word.text) {
      const high = this.word.L[0].x[2];
      this.word.say(word);
      this.shape();
      for (const l of this.word.L) {
        l.x.set(l.g);
        if (!calm) for (let k = 2; k < 6; k++) l.x[k] = mix(this.floor, high, 0.8);
        l.v.fill(0);
        l.put();
      }
      this.stir = true;
    }
    if (this.ten !== was) this.stir = true;
    return super.update(dt);
  }
  // the names stay on top of their knots, and out of each other's way
  calmed() {
    const { V, beads, size } = this,
      u = V.unit * this.z,
      n = this.links.length - beads.length,
      half = beads.map((b, j) => this.half[n + j] + 5),
      x = beads.map((b) => (b.px + b.X) * u + V.w / 2);
    let side = V.edge - 5;
    x.forEach((q, j) => {
      x[j] = Math.max(q, side + half[j]);
      side = x[j] + half[j];
    });
    side = V.w - V.edge + 5;
    for (let j = x.length - 1; j >= 0; j--) {
      x[j] = Math.min(x[j], side - half[j]);
      side = x[j] - half[j];
    }
    beads.forEach((b, j) => {
      const l = this.links[n + j],
        y = Math.max(V.band, (this.hh - b.py - b.Y - size[j].top) * u - this.high[n + j]);
      l.style.transform = `translate(-50%, 0) translate(${x[j].toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }
  knob() {
    const u = this.V.unit * this.z,
      x = Math.min(this.beads.at(-1).px + this.size.at(-1).w / 2, this.hw - this.V.ring / u),
      lid = this.hh - (this.V.band + this.V.ring + 5) / u; // clear of the switches
    return this.near((a, b) => Math.abs(a - x) - 0.05 * b + 4 * Math.max(0, b - lid));
  }
}
const NAMES_OK = (is) => !!is && is.name !== '0_1' && is.det !== 1;
