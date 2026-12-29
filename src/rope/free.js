// Tying by hand. The visitor leads the end about; the rope is laid along the way the end went. Each time that way crosses rope already lying there
// the end goes over, then under, then over, unless the visitor asks for the other one. What comes out is real rope in space, not a drawing.
import { Line } from './line.js';
import { meets, heights } from './diagram.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  STEP = 0.25,
  BEND = 1.75,
  LAG = 2.4, // points of the way are this far apart; tightest turn; how far the rope's end hangs back so it can rise or dip in time
  CLEAR = 2.5; // how far before a crossing the end stops when that crossing is taken back: clear of the rope it lay on
export class Free extends Line {
  constructor(from, { long = 150, ...o } = {}) {
    super(Float64Array.from(from), STEP, { long, ends: [1, 0], ...o });
    this.start = from.length / 3;
    this.way = [...from];
    this.visits = [];
    this.next = true;
    this.seq = 0;
    this.most = long - 12;
    this.jump(1);
    this.heading = Math.atan2(this.dir[1][1], this.dir[1][0]);
  }
  get pen() {
    const w = this.way,
      k = w.length - 3;
    return [w[k], w[k + 1]];
  }
  get count() {
    return this.visits.length / 2;
  }
  // lead the end towards a point; as far as it may turn, and never on the spot
  lead(px, py) {
    if (this.free) return;
    let n = 0;
    const w = this.way,
      cap = (this.most / STEP) * 3;
    // going back the way it came takes the rope up again
    const [ex, ey] = this.pen,
      bx = px - ex,
      by = py - ey,
      d0 = Math.hypot(bx, by);
    if (
      d0 > 0.9 &&
      w.length / 3 > this.start + 4 &&
      (bx * Math.cos(this.heading) + by * Math.sin(this.heading)) / d0 < -0.55
    ) {
      let best = -1,
        bd = 1.5;
      const m = w.length / 3;
      for (let i = m - 1; i >= Math.max(this.start, m - 90); i--) {
        const d = Math.hypot(w[3 * i] - px, w[3 * i + 1] - py);
        if (d < bd) {
          bd = d;
          best = i;
        } else if (best >= 0 && d > bd + 2) break;
      }
      if (best >= 0 && best < m - 2) {
        this.cut(best + 1);
        return;
      }
    }
    while (n++ < 80 && w.length < cap) {
      const [x, y] = this.pen,
        dx = px - x,
        dy = py - y,
        d = Math.hypot(dx, dy);
      if (d < 0.6) break;
      let a = Math.atan2(dy, dx) - this.heading;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (d < 2 * BEND && Math.abs(a) > 1.35) break;
      this.heading += Math.max(-STEP / BEND, Math.min(STEP / BEND, a));
      w.push(x + Math.cos(this.heading) * STEP, y + Math.sin(this.heading) * STEP, 0);
      this.found(w.length / 3 - 2);
    }
    if (n > 1) this.apply(LAG);
  }
  // one press of an arrow key: turn that way as tightly as rope turns and go on a little; straight back takes rope up again. `ok(x, y, m)` says whether a place is allowed
  go(dx, dy, ok) {
    if (this.free) return;
    const w = this.way,
      cap = (this.most / STEP) * 3,
      want = Math.atan2(dy, dx),
      off = () => {
        const a = want - this.heading;
        return Math.atan2(Math.sin(a), Math.cos(a));
      },
      a0 = Math.abs(off());
    if (a0 > 2.4) {
      const k = Math.max(this.start, w.length / 3 - Math.round(2.6 / STEP));
      if (k < w.length / 3) this.cut(k);
      return;
    }
    const turn = a0 > 0.4;
    for (let n = Math.round((turn ? 3.2 : 2.6) / STEP); n-- > 0 && w.length < cap;) {
      const [x, y] = this.pen,
        h = this.heading + Math.max(-STEP / BEND, Math.min(STEP / BEND, off())),
        px = x + Math.cos(h) * STEP,
        py = y + Math.sin(h) * STEP;
      if (!ok(px, py, Math.abs(off()) > 0.1 ? 0 : BEND + 0.1)) break;
      this.heading = h;
      w.push(px, py, 0);
      this.found(w.length / 3 - 2);
    }
    this.apply(LAG);
  }
  found(j) {
    for (const m of meets(this.way, j)) {
      if (m.b < j) continue;
      const id = this.seq++,
        up = this.next;
      this.visits.push({ at: m.a, up: !up, id }, { at: m.b, up, id });
      this.next = !up;
      this.crossed?.(m, up);
    }
  }
  cut(k) {
    const w = this.way;
    w.length = 3 * k;
    const gone = new Set(this.visits.filter((v) => v.at > k - 1.01).map((v) => v.id));
    if (gone.size) {
      const last = this.visits
        .filter((v) => gone.has(v.id))
        .sort((a, b) => a.id - b.id)
        .find((v) => v.at > k - 1.01);
      this.next = last.up;
      this.visits = this.visits.filter((v) => !gone.has(v.id));
    }
    const i = w.length - 6;
    this.heading = Math.atan2(w[i + 4] - w[i + 1], w[i + 3] - w[i]);
    this.apply(LAG);
  }
  // take back the last crossing: the end goes to a little before it, and the next crossing is again what that one was going to be
  takeBack() {
    if (this.free || !this.visits.length) return false;
    const id = Math.max(...this.visits.map((v) => v.id)),
      at = Math.max(...this.visits.filter((v) => v.id === id).map((v) => v.at)),
      kept = this.visits.filter((v) => v.id !== id).map((v) => v.at);
    this.cut(Math.max(this.start, Math.ceil(Math.max(0, ...kept) + 1.01), Math.floor(at) - Math.round(CLEAR / STEP)));
    this.rest();
    return true;
  }
  apply(lag) {
    this.visits.sort((a, b) => a.at - b.at);
    const x = Float64Array.from(this.way);
    heights(x, this.visits, STEP, 3.6);
    this.lay(x, STEP);
    this.dir[0] = this.dir0 ??= this.dir[0];
    this.to = Math.max((this.start - 1) * STEP, this.len - lag);
    this.at = Math.min(this.at, this.len);
    this.aim(this.at);
    this.awake = 9;
  }
  rest() {
    this.apply(0);
  }
  // First the page takes hold of the end and walks off with it, until the knot will not close up any further. Then the whole rope, packed and locked,
  // is carried to where it is wanted: every point moves by the same amount, so nothing about the knot can change on the way.
  tighten() {
    this.free = true;
    this.to = this.at;
    const n = this.n,
      x = this.x[3 * n - 3],
      y = this.x[3 * n - 2];
    this.walk = this.grab(n - 1.001, x, y, 0);
    this.walk.k = 40;
    this.walk.max = this.force;
    this.y1 = this.goal[1];
    this.least = 1e9;
    this.still = this.gone = this.beat = 0;
  }
  force = 0.18;
  trip = null;
  // true once the knot is packed
  work(dt) {
    const w = this.walk,
      n = this.n,
      x = this.x[3 * n - 3],
      y = this.x[3 * n - 2];
    if (!w || this.hand !== w) return false;
    this.gone += dt;
    this.still += dt;
    w.x = x + 6;
    w.y = y + (this.y1 - y) * Math.min(1, dt * 2);
    if (this.beat++ % 6 === 0) {
      const c = meets(this.x);
      let a = 1e9,
        b = 0;
      for (const m of c) {
        a = Math.min(a, m.a);
        b = Math.max(b, m.b);
      }
      const g = c.length ? (b - a) * this.L : 0;
      if (g < this.least - 0.7) {
        this.least = g;
        this.still = 0;
      }
    }
    if (this.gone < 1.3 || (this.still < 0.45 && this.gone < 4.5)) return false;
    this.walk = null;
    this.drop();
    this.idle = this.rests[0] + 0.8 * this.rests[1];
    return true;
  }
  // the way another rope was led, a little further on
  follow(F, dx, dy) {
    const by = this.start - F.start;
    for (let i = 3 * F.start; i < F.way.length && this.way.length < (this.most / STEP) * 3; i += 3)
      this.way.push(F.way[i] + dx, F.way[i + 1] + dy, 0);
    this.visits = F.visits.map((v) => ({ ...v, at: v.at + by }));
    this.next = F.next;
    this.seq = F.seq;
    this.heading = F.heading;
    this.apply(0);
    this.jump(1);
  }
  // all of it at once, so nothing about the knot changes
  move(dx, dy) {
    const { x, p } = this.R;
    for (const a of [x, p, this.x, this.was])
      for (let c = 0; c < a.length; c += 3) {
        a[c] += dx;
        a[c + 1] += dy;
      }
    this.slide += dx;
    this.sag -= dy;
    this.trip = null;
    this.awake = 1;
  }
  // where the knot is
  get centre() {
    const c = meets(this.x);
    return c.length ? [c.reduce((a, m) => a + m.x, 0) / c.length, c.reduce((a, m) => a + m.y, 0) / c.length] : null;
  }
  // l, r: the knot should end up between these; tip: how far to the right the end must stay. The rope still gives a little as it locks, so the aim is taken again all the way down.
  carry({ l, r, tip, dy }, sec) {
    this.trip = { l, r, tip, dy, sec, t: 0, f: 0, k: 0 };
    this.awake = 9;
  }
  tick() {
    const q = this.trip;
    if (q) {
      q.t += 1 / 120 / q.sec;
      const t = Math.min(1, q.t),
        f = t * t * (3 - 2 * t),
        { x, p } = this.R;
      if (q.k++ % 10 === 0) {
        const c = this.centre;
        q.go = Math.max(q.tip - x[x.length - 3], c && q.l < q.r ? clamp(c[0], q.l, q.r) - c[0] : 0) / (1 - q.f);
      }
      const a = (f - q.f) * q.go,
        b = (f - q.f) * q.dy;
      q.f = f;
      for (let c = 0; c < x.length; c += 3) {
        x[c] += a;
        x[c + 1] += b;
        p[c] += a;
        p[c + 1] += b;
      }
      this.slide += a;
      this.sag -= b;
      if (t === 1) this.trip = null;
    }
    super.tick();
  }
  again() {
    this.free = false;
    this.walk = this.trip = null;
    this.sag = this.slide = 0;
    this.way.length = 3 * this.start;
    this.visits = [];
    this.next = true;
    this.drop();
    this.haul = this.out = 0;
    this.apply(0);
    this.jump(1);
    this.heading = Math.atan2(this.dir[1][1], this.dir[1][0]);
  }
}
export { STEP };
