// One stretch of the page's rope. It ties itself along a known line, can be grabbed anywhere and dragged, hauled tight from its ends and shaken loose.
import { Rope, beyond } from './sim.js';
export const TICK = 1 / 120;
const SUB = 4,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Line {
  rests = [0.5, 1.1]; // once the hauling is over: how long the knot may still work itself in, and how long it takes to lock
  // path: the finished, loose knot as an evenly spaced centre line that starts (and usually ends) out of sight.
  // ends: which ends are held. slack: how much rope can be drawn out of the knot before it jams, share: how much of that each end takes.
  constructor(
    path,
    step,
    {
      L = 0.8,
      solids = [],
      ends = [1, 1],
      slack = 0,
      share = [0.5, 0.5],
      mu = 0.25,
      gravity = 0,
      long = 0,
      give = 1.06,
      fall = 0,
      pose = null,
      grip = 3,
    } = {},
  ) {
    // grip: a packed knot holds on to itself, so it stays where it was pulled tight instead of creeping along the rope
    Object.assign(this, { solids, ends, slack, share, mu, gravity, give, fall, pose, grip });
    this.lay(path, step);
    this.n = Math.ceil((long || this.len) / L) + 1;
    this.L = (long || this.len) / (this.n - 1);
    const n = this.n,
      R = (this.R = new Rope(n, this.L));
    R.solids = solids;
    R.k = 20;
    R.gravity = gravity;
    this.past = [beyond(0), beyond(1)];
    this.past[0].dir = this.dir[0];
    this.past[1].dir = this.dir[1];
    this.was = new Float64Array(3 * n);
    this.x = new Float64Array(3 * n);
    this.shown = new Float64Array(3 * n); // as it was last drawn
    this.goal = new Float64Array(3 * n);
    this.at = 0;
    this.to = 0;
    this.memory = 1;
    this.t = 0;
    this.hand = null;
    this.awake = 9;
    this.off = 0;
    this.speed = 90;
    this.idle = 0;
    this.moved = 0;
    this.trail = [];
    this.back = -1;
    this.long = 0;
    this.stuck = 0;
    this.offWas = 0;
    this.rewound = 0;
    this.loose = false;
    this.free = false;
    this.haul = 0;
    this.out = 0;
    this.strain = 0;
    this.pace = 34;
    this.sag = this.slide = 0; // how far below, and to the right of, its place the held far end is
    this.jump(0);
  }
  lay(path, step) {
    this.path = path;
    this.step = step;
    this.m = path.length / 3;
    this.len = (this.m - 1) * step;
    const z = path.length,
      unit = (a, b) => {
        const d = [0, 1, 2].map((c) => path[a + c] - path[b + c]),
          l = Math.hypot(...d) || 1;
        return d.map((v) => v / l);
      };
    this.dir = [unit(0, 3), unit(z - 3, z - 6)];
  }
  get tie() {
    return this.to / this.len;
  }
  set tie(v) {
    this.to = clamp(v, 0, 1) * this.len;
  }
  get tied() {
    return this.at >= this.len - 1e-3;
  }
  get tight() {
    return this.slack ? clamp(this.out / this.slack, 0, 1) : 0;
  }
  // where the rope should be, s along the path; before the path begins it runs straight back
  point(s, o, i) {
    const { path, step, m } = this;
    if (s <= 0) {
      const d = this.dir[0];
      for (let c = 0; c < 3; c++) o[i + c] = path[c] - d[c] * s;
      return;
    }
    const f = Math.min(s / step, m - 1.0001),
      k = Math.floor(f),
      q = f - k;
    for (let c = 0; c < 3; c++) o[i + c] = path[3 * k + c] * (1 - q) + path[3 * k + 3 + c] * q;
  }
  aim(tip) {
    for (let i = 0; i < this.n; i++) this.point(tip - (this.n - 1 - i) * this.L, this.goal, 3 * i);
  }
  jump(tie) {
    this.tie = tie;
    this.at = this.to;
    this.memory = 1;
    this.haul = this.out = 0;
    this.free = this.loose = false;
    this.aim(this.at);
    this.R.set(this.goal);
    this.trail.length = 0;
    this.back = -1;
    this.was.set(this.R.x);
    this.x.set(this.R.x);
    this.awake = 2;
  }
  grab(u, x, y, z = 0) {
    this.back = -1;
    this.away();
    this.hand = { u, x, y, z, k: 26 };
    this.R.hands = [this.hand];
    this.awake = 9;
    return this.hand;
  }
  away() {
    if (!this.loose) {
      this.loose = true;
      this.trail.length = 0;
      this.trail.push(Float32Array.from(this.R.x));
    }
  }
  drop() {
    this.hand = null;
    this.R.hands = [];
    this.awake = 9;
  }
  // Another way for a rope without a knot in it to lie: it slides over from wherever it is now. `at` is where its last point belongs on the new line.
  relay(path, step, at) {
    this.lay(path, step);
    this.at = this.to = at ?? this.len;
    this.free = this.loose = false;
    this.trail.length = 0;
    this.haul = this.out = 0;
    this.back = -1;
    this.memory = 0;
    this.aim(this.at);
    this.awake = 9;
  }
  // haul this much rope out of the knot (0 lets it go home)
  pull(amount) {
    const h = clamp(amount, 0, 1.15) * this.slack;
    if (h === this.haul) return;
    if (h > this.haul) this.away();
    this.haul = h;
    this.awake = 9;
  }
  // nearest place on the rope to a point on the screen (front parts win when the rope crosses itself)
  pick(px, py, within = 1.6) {
    const { x, n } = this;
    let best = null;
    for (let i = 0; i < n - 1; i++) {
      const a = 3 * i,
        ux = x[a + 3] - x[a],
        uy = x[a + 4] - x[a + 1],
        f = clamp(((px - x[a]) * ux + (py - x[a + 1]) * uy) / (ux * ux + uy * uy || 1), 0, 1),
        d = Math.hypot(x[a] + ux * f - px, x[a + 1] + uy * f - py),
        z = x[a + 2] + (x[a + 5] - x[a + 2]) * f;
      if (d > within) continue;
      const score = Math.max(0, d - 1) * 4 - z * 0.3 + d * 0.2;
      if (!best || score < best.score) best = { u: i + f, d, z, score };
    }
    return best;
  }
  // Remember every pose since the rope was last where it belongs. If it cannot find its way home, it goes back the way it came: each pose was
  // reached without touching through, so the way back is as clean as the way out.
  note() {
    if (!this.loose) return;
    const x = this.R.x,
      T = this.trail,
      l = T[T.length - 1];
    if (this.home && this.memory === 1 && this.off < 0.6) {
      this.loose = false;
      T.length = 0;
      this.stuck = 0;
      return;
    }
    if (T.length >= 6000) return;
    if (l) {
      let d = 0;
      for (let c = 0; c < x.length; c++) d = Math.max(d, Math.abs(x[c] - l[c]));
      if (d < 0.4) return;
    }
    T.push(Float32Array.from(x));
  }
  rewind() {
    const R = this.R,
      T = this.trail;
    this.back = Math.max(0, this.back - Math.max(1.5, this.long / (1.3 / TICK)));
    R.x.set(T[Math.min(T.length - 1, Math.floor(this.back))]);
    R.v.fill(0);
    R.p.set(R.x);
    this.out = 0;
    R.look(3);
    R.low = R.touch(false);
    R.min = Math.min(R.min, R.low);
    if (this.back === 0) {
      this.back = -1;
      T.length = 0;
      this.stuck = 0;
      this.loose = false;
    }
    this.awake = 0.4;
    this.moved = 1;
  }
  // nobody is holding it and nobody wants it tight
  get home() {
    return !this.hand && !this.haul && !this.free;
  }
  tick() {
    if (this.back >= 0) return this.rewind();
    const R = this.R,
      n = this.n,
      l = 3 * (n - 1),
      moving = Math.abs(this.to - this.at) > 1e-4,
      home = this.home;
    this.memory = clamp(this.memory + (home ? TICK / 0.5 : -TICK / 0.12), 0, 1);
    // The path only runs on while the rope is keeping up with it, so the rope can never be asked to jump past itself.
    if (this.pose && this.tied) {
      R.tv.set(this.goal);
      this.aim(this.at);
      this.pose(this.goal);
      for (let c = 0; c < 3 * n; c++) R.tv[c] = (this.goal[c] - R.tv[c]) / TICK;
    } else if (moving && !this.loose) {
      const go = this.speed * TICK * clamp(1.6 - this.off / 1.6, 0, 1),
        d = clamp(this.to - this.at, -go, go);
      R.tv.set(this.goal);
      this.at += d;
      this.aim(this.at);
      for (let c = 0; c < 3 * n; c++) R.tv[c] = (this.goal[c] - R.tv[c]) / TICK;
    } else R.tv.fill(0);
    R.t.set(this.goal);
    R.t[1] -= this.sag;
    R.t[0] += this.slide;
    // hauling: the ends are drawn away until the knot is packed or the rope starts to stretch
    if (this.out !== this.haul || this.haul) {
      let over = 0;
      const x = R.x;
      for (let c = 3; c < 3 * n; c += 3)
        over = Math.max(over, Math.hypot(x[c] - x[c - 3], x[c + 1] - x[c - 2], x[c + 2] - x[c - 1]));
      this.strain = over / this.L;
      const room = Math.min(clamp((R.low - 1.75) / 0.15, 0, 1), clamp((this.give - this.strain) / 0.04, 0, 1)),
        d = this.haul - this.out;
      this.out += d > 0 ? Math.min(d, this.pace * TICK * room) : Math.max(d, -40 * TICK);
      for (let c = 0; c < 3; c++) {
        R.t[c] += this.dir[0][c] * this.out * this.share[0];
        if (this.ends[1]) R.t[l + c] += this.dir[1][c] * this.out * this.share[1];
      }
      if (this.fall) {
        const d = this.fall * this.tight;
        R.t[1] -= d;
        R.t[l + 1] -= d;
      }
    }
    R.follow = this.memory;
    R.pull.fill(1);
    R.flat = 5 * (1 - this.memory);
    this.idle = this.hand || moving || this.out !== this.haul ? 0 : this.idle + TICK;
    const m = 1 - this.memory;
    R.mu = (this.mu + (this.haul && this.out >= this.haul && this.tight > 0.79 ? this.grip : 0)) * m;
    R.inner = 0.3 * m;
    R.drag = 2.2 + Math.min(10, this.idle * 6);
    R.bend = 0.01 + 0.3 * m * m;
    R.stick =
      (this.haul || this.free) && !this.hand ? clamp((this.idle - this.rests[0]) / this.rests[1], 0, 1) ** 2 : 0;
    R.w[0] = this.ends[0] ? 0 : 1;
    R.w[n - 1] = this.ends[1] && this.tied ? 0 : 1;
    R.gravity = this.gravity * m;
    R.solids =
      this.tied && this.memory < 1 ? [...this.solids, ...this.past.filter((_, i) => this.ends[i])] : this.solids;
    R.step(TICK, SUB, 2);
    let far = 0;
    for (let c = 0; c < 3 * n; c++) {
      const d = Math.abs(R.x[c] - this.was[c]);
      if (d > far) far = d;
    }
    this.moved = far;
    let off = 0;
    if (this.memory > 0.2)
      for (let c = 0; c < 3 * n; c += 3) {
        const d = Math.hypot(R.x[c] - this.goal[c], R.x[c + 1] - this.goal[c + 1], R.x[c + 2] - this.goal[c + 2]);
        if (d > off) off = d;
      }
    this.off = off;
    this.note();
    if (this.loose && this.memory === 1 && home) {
      this.stuck = off < this.offWas - 0.02 ? 0 : this.stuck + TICK;
      this.offWas = this.stuck ? Math.min(this.offWas, off) : off;
      if (this.stuck > 0.5) {
        this.long = this.back = this.trail.length - 1;
        this.rewound++;
      }
    } else {
      this.stuck = 0;
      this.offWas = off;
    }
    if (this.hand || moving || far > 0.0025 || (home && off > 0.06 && this.idle < 4)) this.awake = 0.4;
    else this.awake -= TICK;
  }
  // how far a rope must have moved to be worth a new picture: a tenth of a dot on most screens
  static least = 0.002;
  // returns true while there is something to draw
  update(dt) {
    if (this.hand || this.to !== this.at) this.awake = Math.max(this.awake, 0.1);
    if (this.awake <= 0) return false;
    this.t += Math.min(dt, 0.05);
    while (this.t >= TICK) {
      this.was.set(this.R.x);
      this.tick();
      this.t -= TICK;
    }
    const f = this.t / TICK;
    let far = 0;
    for (let c = 0; c < 3 * this.n; c++) {
      const v = (this.x[c] = this.was[c] + (this.R.x[c] - this.was[c]) * f),
        d = Math.abs(v - this.shown[c]);
      if (d > far) far = d;
    }
    if (far < Line.least && this.to === this.at) return false;
    this.shown.set(this.x);
    return true;
  }
}
