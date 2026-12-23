// What every stop along the rope has in common: a stretch of rope that ties itself as the page scrolls, a word it works on, and what a hand can do to
// both. Everything is in rope radii: x to the right and y up from the middle of the stage.
import { Group } from 'three';
import { clamp } from '../maths.js';
import { ropeMesh } from '../rope/mesh.js';
import { Word } from '../type.js';

export const EDGE = 0.55, // between a letter and the side of the screen
  AIR = 0.32, // between the rope and a letter
  GAP = 0.09,
  TIP = 1.3, // the end of a rope: rounded off, so it cannot be split over two pieces
  thirds = [0, 1 / 3, 2 / 3, 1];

export class Stop {
  constructor(el, say) {
    this.el = el;
    this.id = el.id;
    this.stage = el.querySelector('.stage') || el;
    this.note = el.querySelector('.note, .end__text');
    this.act = el.querySelector('[data-act]');
    this.ring = el.querySelector('.ring');
    this.say = say;
    this.group = new Group();
    this.rope = ropeMesh();
    this.word = new Word(el.dataset.word);
    this.group.add(this.rope, this.word);
    this.z = 1;
    this.tieTo = 0;
    this.seamTop = this.seamFoot = null;
    this.locked = false;
    this.held = false;
    this.used = false;
    this.seen = false;
    this.stir = true;
    this.act?.addEventListener('click', () => {
      this.used = true;
      el.classList.add('is-used');
      this.press();
    });
  }
  // V: the view (w, h in pixels, unit = pixels per rope radius, calm, wide)
  fit(V) {
    this.V = V;
    this.hw = V.w / V.unit / 2 / this.z;
    this.hh = V.h / V.unit / 2 / this.z;
    const u = V.unit * this.z,
      n = this.note,
      on = n.offsetParent;
    void on;
    this.C = {
      l: n.offsetLeft / u - this.hw,
      r: (n.offsetLeft + n.offsetWidth) / u - this.hw,
      t: this.hh - n.offsetTop / u,
      b: this.hh - (n.offsetTop + n.offsetHeight) / u,
    };
    this.lid = this.hh - V.band / u - 0.25;
    this.floor = V.wide ? -this.hh + EDGE : this.C.t + EDGE;
    this.group.scale.setScalar(this.z);
    this.locked = this.held = false;
    this.build();
    this.span = null; // which part of the rope was drawn last
    this.past = 99; // how far the loose end is past the place where the rope came in
    this.enter ??= 0;
    this.line.tie = this.where(this.tieTo);
    this.line.jump(this.line.tie);
    this.shape();
    this.word.snap();
    this.label();
    this.stir = true;
  }
  // how far the end has run, from "just out of sight" to the finished knot
  where(t) {
    const e = this.enter / this.line.len;
    return e + (1 - e) * t;
  }
  // `force`: a button pressed before the knot is finished finishes it first, and it stays finished until the page is scrolled back
  tie(t, now) {
    if (this.force >= 0) {
      if (now || t < this.force - 0.12) this.force = -1;
      else t = 1;
    }
    this.tieTo = t;
    const R = this.line;
    if (t < 1 && this.locked && !this.held) {
      this.locked = this.due = false;
      R.pull(0);
      this.label();
    }
    R.tie = this.where(t);
    if (now) {
      R.jump(R.tie);
      this.due = this.locked;
      this.shape();
      this.word.snap();
    }
  }
  force = -1;
  due = false;
  finish() {
    if (!this.done) {
      this.force = this.tieTo;
      this.tie(1);
    }
  }
  get done() {
    return this.line.tied;
  }
  // hands
  pick(x, y, within) {
    return this.line.pick(x, y, within);
  }
  grab(p, x, y) {
    this.held = this.used = true;
    this.shaken = false;
    this.from = [x, y];
    this.base = this.line.slack ? this.line.haul / this.line.slack : 0;
    this.turn = { x, y, dx: 0, dy: 0, at: [] };
    this.hand = this.line.grab(p.u, x, y, Math.max(0, p.z));
  }
  drag(x, y) {
    if (!this.held) return;
    const h = this.hand;
    if (h) {
      h.x = x;
      h.y = y;
    }
    this.amount(clamp(this.base + Math.hypot(x - this.from[0], y - this.from[1]) / this.reach));
    this.shake(x, y);
  }
  reach = 8;
  amount(a) {
    if (!this.shaken && this.done) this.line.pull(a);
  }
  // three quick turns back and forth shake a tight knot loose
  shake(x, y) {
    const t = this.turn,
      dx = x - t.x,
      dy = y - t.y;
    if (Math.hypot(dx, dy) < 1) return;
    if (dx * t.dx + dy * t.dy < 0) {
      t.at.push(performance.now());
      t.at = t.at.filter((q) => performance.now() - q < 1300);
      if (t.at.length >= 3 && this.locked) {
        this.shaken = true;
        this.locked = false;
        this.line.drop();
        this.line.pull(0);
        this.hand = null;
        this.say('loose');
        this.label();
      }
    }
    t.dx = dx;
    t.dy = dy;
    t.x = x;
    t.y = y;
  }
  drop() {
    if (!this.held) return;
    this.held = false;
    this.hand = null;
    const R = this.line;
    R.drop();
    if (this.shaken) return;
    const was = this.locked;
    this.locked = this.done && R.slack > 0 && R.haul >= 0.8 * R.slack;
    R.pull(this.locked ? 1 : 0);
    if (this.locked && !was) this.say('tight');
    this.label();
  }
  press() {
    this.finish();
    this.locked = !this.locked;
    this.due = this.locked;
    if (!this.locked) {
      this.line.pull(0);
      this.say('loose');
    }
    this.label();
  }
  label() {
    if (this.act) {
      const t = this.act.dataset[this.locked ? 'off' : 'on'];
      if (this.act.firstElementChild.textContent !== t) {
        this.act.firstElementChild.textContent = t;
        this.act.setAttribute('aria-pressed', this.locked);
      }
    }
  }
  // the highest and the lowest rope over a place
  over(x, wide = 1.3) {
    const p = this.line.x,
      n = this.line.n;
    let top = -99;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(p[3 * i] - x);
      if (d < wide && p[3 * i + 1] < this.hh + 2) {
        const y = p[3 * i + 1] + Math.sqrt(1 - (d / wide) ** 2 * 0.8);
        if (y > top) top = y;
      }
    }
    return top;
  }
  under(x, wide = 1.3) {
    const p = this.line.x,
      n = this.line.n;
    let low = 99;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(p[3 * i] - x);
      if (d < wide) {
        const y = p[3 * i + 1] - Math.sqrt(1 - (d / wide) ** 2 * 0.8);
        if (y < low) low = y;
      }
    }
    return low;
  }
  row(w, l, f) {
    let x = l;
    const T = this.word.text,
      b = this.word.L[0]?.g,
      h = b ? Math.max(1, b[2] - b[6]) : 1,
      kern = (i) => (T.slice(i, i + 2) === 'TA' ? clamp((w[i] + w[i + 1]) / 2 / h - 0.46, 0, 1) * 0.17 * h : 0);
    w.forEach((a, i) => {
      f(this.word.L[i], x + GAP - (i ? kern(i - 1) : 0), x + a - GAP + kern(i), i);
      x += a;
    });
  }
  update(dt) {
    if (this.due && this.done) {
      this.due = false;
      this.line.pull(1);
      this.say('tight');
    }
    const moved = this.line.update(dt);
    this.shape();
    const live = this.word.update(dt, this.V.calm),
      s = this.stir;
    this.stir = false;
    return moved || live || s;
  }
  // the part of the rope that shows, cut at the seams with the rope between two stops
  draw() {
    const R = this.line,
      p = R.x,
      n = R.n,
      X = this.hw + 2,
      Y = this.hh + 2,
      top = this.seamTop ?? Y,
      foot = this.seamFoot ?? -Y;
    let a = 0,
      b = n - 1;
    // a shadow falls up to four radii to the right, so on the left the rope goes on for longer than it shows
    // the seam at the top is where the rope comes in, so it says nothing about the loose end, which may well pass higher up
    const seen = (i, lid) => p[3 * i] > -X - 4 && p[3 * i] < X && p[3 * i + 1] < lid && p[3 * i + 1] > foot;
    while (a < n - 1 && !seen(a, top)) a++;
    while (b > a && !seen(b, Math.max(top, Y))) b--;
    if (a >= b) {
      this.rope.visible = false;
      this.span = null;
      this.past = 0;
      return;
    }
    const cut = (i, j, y) => {
      const u = (y - p[3 * i + 1]) / (p[3 * j + 1] - p[3 * i + 1] || 1);
      return i + (j - i) * clamp(u);
    };
    const from = a ? (p[3 * a - 2] > top ? cut(a, a - 1, top) : Math.max(0, a - 1)) : 0,
      to = b < n - 1 ? (p[3 * b + 4] < foot ? cut(b, b + 1, foot) : b + 1) : n - 1;
    this.span = [from, to];
    // only the very tip is past the joint: the rope from the stop above goes on to there (links.js)
    this.past = from ? (n - 1 - from) * R.L : 99;
    this.rope.visible = this.seamTop === null || this.past > TIP;
    const s0 = (this.s0 = R.at + (this.phase || 0) - (n - 1) * R.L);
    this.rope.lay(p, n, (i) => s0 + i * R.L, { from, to, on: [+(a > 0), +(b < n - 1)] });
    const u = this.rope.uniforms;
    u.uTipAt.value = s0 + (n - 1) * R.L;
    u.uBound.value = 1;
  }
  // Where the rope will come in at a height, or go out: read off the line it follows, for when it is not there yet. s: how far along the rope that is;
  // across: which way its first strand points there.
  passes(y, out) {
    const { path: P, m, step } = this.line;
    let i = out ? m - 2 : 1;
    if (out) while (i > 0 && P[3 * i + 1] < y) i--;
    else while (i < m - 2 && P[3 * i + 1] > y) i++;
    let N = [0, 0, 1],
      T;
    for (let k = 0; k <= i; k++) {
      const a = 3 * k,
        d = [P[a + 3] - P[a], P[a + 4] - P[a + 1], P[a + 5] - P[a + 2]],
        l = Math.hypot(...d) || 1;
      T = d.map((v) => v / l);
      const f = N[0] * T[0] + N[1] * T[1] + N[2] * T[2];
      N = N.map((v, c) => v - f * T[c]);
      const q = Math.hypot(...N) || 1;
      N = N.map((v) => v / q);
    }
    return { at: [P[3 * i], y, P[3 * i + 2]], dir: T, s: i * step + (this.phase || 0), across: N };
  }
  // the direction of the rope there
  along(u) {
    const p = this.line.x,
      i = 3 * Math.min(this.line.n - 2, Math.floor(u)),
      d = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]],
      l = Math.hypot(...d) || 1;
    return d.map((v) => v / l);
  }
  at(u, out = []) {
    const p = this.line.x,
      i = Math.min(this.line.n - 2, Math.floor(u)),
      f = u - i;
    for (let c = 0; c < 3; c++) out[c] = p[3 * i + c] + (p[3 * i + 3 + c] - p[3 * i + c]) * f;
    return out;
  }
  near(f) {
    const p = this.line.x;
    let bx = 0,
      by = 0,
      bd = 1e9;
    for (let i = 0; i < 4 * (this.line.n - 1); i++) {
      const k = i >> 2,
        u = (i & 3) / 4,
        x = p[3 * k] + (p[3 * k + 3] - p[3 * k]) * u,
        y = p[3 * k + 1] + (p[3 * k + 4] - p[3 * k + 1]) * u,
        d = f(x, y);
      if (d < bd) {
        bd = d;
        bx = x;
        by = y;
      }
    }
    return [bx, by];
  }
}
