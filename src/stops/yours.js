// YOURS. The other end of the rope, and nobody has decided what happens to it.
import { clamp, mix, ease } from '../maths.js';
import { Free, STEP } from '../rope/free.js';
import { core } from '../rope/route.js';
import { smooth } from '../rope/curves.js';
import { meets } from '../rope/diagram.js';
import { share, span } from '../type.js';
import { chalkLine } from '../chalk.js';
import { Stop, EDGE, AIR, thirds } from './base.js';
import * as topo from '../rope/topology.js';
import { named } from '../rope/names.js';

export class Yours extends Stop {
  constructor(el, say) {
    super(el, say);
    this.tip = el.querySelector('.tip');
    this.news = el.querySelector('.news');
    this.turnBtn = el.querySelector('[data-turn]');
    this.newBtn = el.querySelector('[data-new]');
    this.turnBtn.addEventListener('click', () => this.flip());
    this.undoBtn = el.querySelector('[data-undo]');
    this.newBtn.addEventListener('click', () => this.again());
    this.undoBtn.addEventListener('click', () => this.undo());
    this.tip.addEventListener('keydown', (e) => this.key(e));
    this.pulled = 0;
    this.guide = chalkLine();
    this.group.add(this.guide);
    this.hint = 1;
  }
  // Another size of window, or the other version of the page: what the visitor tied comes along, as long as there is room for it.
  fit(V) {
    const was = this.line && this.line.count ? { F: this.line, pulling: this.pulling || this.wait } : null;
    this.wait = this.moved = false;
    super.fit(V);
    if (was) this.keep(was);
    this.tell(true);
  }
  keep({ F, pulling }) {
    const N = this.line,
      X = this.hw - 1.2;
    if (F.free && !pulling) {
      const c = F.centre,
        n = 3 * F.n - 3;
      if (!c) return;
      const dy = this.height - F.x[n + 1],
        dx = Math.max(this.hw + 3 - F.x[n], clamp(c[0], this.l0 + 5, this.hw - 6) - c[0]);
      if (F.x[0] + dx > -this.hw - 1.5) return;
      F.move(dx, dy);
      this.line = F;
      this.moved = true;
      this.pulled = 1;
      this.level = this.height;
      this.shape();
      return;
    }
    const dx = N.pen[0] - F.way[3 * F.start - 3],
      dy = N.pen[1] - F.way[3 * F.start - 2];
    for (let i = 3 * F.start; i < F.way.length; i += 3) {
      const y = F.way[i + 1] + dy;
      if (Math.abs(F.way[i] + dx) > X + 0.1 || y < this.lower + 0.7 || y > this.lid - 0.3) return;
    }
    N.follow(F, dx, dy);
    this.wait = pulling;
  }
  build() {
    const { V, hw, hh, C } = this;
    this.base = V.wide ? -hh + EDGE : C.t + EDGE;
    this.l0 = V.wide ? C.r + 1.2 : -hw + EDGE;
    this.H = V.wide ? Math.min(6.4, C.t - C.b) : 4.6;
    this.lower = this.base + this.H + 1.2;
    const y = (this.y0 = V.wide ? this.lid - 3.2 : mix(this.lower, this.lid, 0.72)),
      k = clamp((y - this.lower - 1.6) / 12.6, 0.62, V.wide ? 1 : 0.8),
      beside = V.wide && C.t > y - 3.4,
      x0 = (this.x0 = beside ? C.r + 3 : -hw + 5.2),
      gx = beside ? x0 + 10.4 * k + 0.6 : V.wide ? 1 : clamp(-hw + 5.2 + 10.4 * k, 1, 3);
    this.trace = smooth(
      [
        [x0, y - 0.2, 0],
        ...(V.wide && !beside ? [[x0 + 2.3, y - 0.1, 0]] : []),
        ...core('overhand', { y: -6.4 })
          .filter((p) => Math.abs(p[0]) < 13)
          .map(([a, b]) => [gx + a * k, y + b * k, 0]),
        [Math.max(hw - 2.4, gx + 14 * k), y, 0],
      ].filter((p, i) => i < 1 || p[0] < hw - 2),
      0.25,
    );
    {
      let up = false;
      const m = meets(this.trace)
        .sort((p, q) => p.b - q.b)
        .flatMap((c) => {
          up = !up;
          return [
            { at: c.a, up: !up },
            { at: c.b, up },
          ];
        });
      this.guide.set(this.trace, m);
    }
    this.line = new Free(
      smooth(
        [
          [-hw - 14, y + 0.4, 0],
          [-hw - 4, y + 0.4, 0],
          [x0, y - 0.2, 0],
        ],
        STEP,
      ),
      { long: Math.min(190, 60 + hw * 5) },
    );
    this.line.crossed = (m, up) => {
      this.say(up ? 'over' : 'under');
      this.label();
    };
    this.pulling = false;
    this.pulled = 0;
    this.enter = 0;
    this.name = null;
  }
  where() {
    return 1;
  }
  tie() {
    /* only the visitor ties here */
  }
  get done() {
    return true;
  }
  pick(x, y, within) {
    const F = this.line,
      near = F.free ? 1e9 : Math.min(...[F.pen, this.end()].map(([a, b]) => Math.hypot(x - a, y - b)));
    if (near < within + 1.2) return { u: F.n - 1, z: 0, d: 0, tip: true };
    return F.pick(x, y, within);
  }
  grab(p, x, y) {
    this.held = this.used = true;
    this.leading = !!p.tip;
    if (this.leading) return;
    this.hand = this.line.grab(p.u, x, y, Math.max(0, p.z));
    this.turn = { x, y, dx: 0, dy: 0, at: [] };
  }
  drag(x, y) {
    if (!this.held) return;
    const X = this.hw - 1.2;
    if (this.leading) {
      const n = this.line.count;
      this.line.lead(clamp(x, -X, X), clamp(y, this.lower + 1, this.lid - 0.6));
      this.stir = true;
      if (n !== this.line.count) this.tell();
    } else {
      this.hand.x = x;
      this.hand.y = y;
    }
  }
  drop() {
    if (!this.held) return;
    this.held = false;
    if (this.leading) {
      this.line.rest();
      this.tell();
    } else {
      this.line.drop();
      if (this.pulling) this.line.tighten();
    }
    this.leading = false;
    this.hand = null;
  }
  key(e) {
    this.el.classList.add('is-used');
    const F = this.line,
      d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (d) {
      e.preventDefault();
      if (F.free) return;
      this.used = true;
      const X = this.hw - 1.2;
      F.go(
        d[0],
        d[1],
        (x, y, m) =>
          d[0] * x < X - m &&
          (d[1] > 0
            ? y < this.lid - 0.6 - m
            : d[1] < 0
              ? y > this.lower + 1 + m
              : y < this.lid - 0.4 && y > this.lower + 0.8),
      );
      F.rest();
      this.stir = true;
      this.tell();
    } else if (e.key === ' ') {
      e.preventDefault();
      this.flip();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.press();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      this.undo();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.again();
    }
  }
  flip() {
    if (this.line.free) return;
    this.line.next = !this.line.next;
    this.label();
  }
  // one wrong turn should not cost the whole knot
  undo() {
    if (this.held || !this.line.takeBack()) return;
    this.wait = false;
    this.stir = true;
    this.tell();
    if (!this.line.count) {
      this.news.textContent = 'No crossings left. Lead the end across the rope.';
      if (document.activeElement !== this.tip) this.tip.focus({ preventScroll: true });
    }
  }
  // The page takes hold of the end and walks off with it. The rope comes down on to the word, and the word, now narrow, stands up to meet it.
  press() {
    const F = this.line;
    if (F.free) return this.again();
    if (!F.count) {
      this.news.textContent = 'Nothing to pull yet. Lead the end across the rope first.';
      return;
    }
    F.rest();
    if (!this.laid) {
      this.wait = true;
      this.jam = { at: F.at, t: 0 };
      return;
    }
    this.wait = false;
    if (F.off >= 0.8 && !this.asLed) return this.crowded();
    this.pulling = true;
    this.pulled = 0;
    this.level = this.height;
    F.tighten();
    this.say('tight');
    if (document.activeElement === this.tip) this.act.focus({ preventScroll: true });
    this.label();
  }
  // how high the rope lies once it is tight
  get height() {
    return Math.min(this.y0, Math.max(this.base + this.stand + 1 + AIR, this.V.wide ? this.C.t + 1.8 : -99));
  }
  // as tall as the letters can be stretched before they look stretched
  get stand() {
    return Math.min(12, ((this.hw - EDGE - this.l0) * 0.92) / span(this.word.text.replace(/ /g, ''), 1) / 0.85);
  }
  update(dt) {
    const F = this.line;
    if (this.pulling && this.pulled < 0.35) this.pulled = Math.min(0.35, this.pulled + dt * 0.3);
    else if (!this.pulling && F.free && this.pulled < 1) this.pulled = clamp(this.pulled + dt * 0.7);
    // packed and locked: the rope comes down on to the word, with the knot over it and both ends still out of sight
    if (this.pulling && F.work(dt)) {
      this.pulling = false;
      F.carry({ l: this.l0 + 5, r: this.hw - 6, tip: this.hw + 3, dy: this.level - F.goal[1] }, 0.95);
      this.tell();
    }
    if (this.wait && this.laid) this.press();
    else if (this.wait) {
      const q = (this.jam ??= { at: F.at, t: 0 });
      if (Math.abs(F.at - q.at) > 0.1) this.jam = { at: F.at, t: 0 };
      else if ((q.t += dt) > 1.5) this.crowded();
    }
    const want = F.free || F.count > 2 ? 0 : 1,
      was = this.hint;
    this.hint = this.V.calm ? want : clamp(was + (Math.sign(want - was) * dt) / 0.35);
    if (this.hint !== was || this.stir) {
      this.guide.show(this.hint);
      this.stir = true;
    }
    return super.update(dt);
  }
  // The way was led through a gap this rope does not fit. Better to say so than to pull another knot tight, or to wait for ever.
  crowded() {
    this.wait = false;
    this.news.textContent = 'The rope is too thick to lie that close. Undo a crossing and give it more room.';
  }
  // is the knot in the rope the one that was led?
  get asLed() {
    const [a, b] = [this.line.x, this.line.path].map((x) => topo.identify([topo.closed([...x])]).v.join());
    return a === b;
  }
  // The rope has caught up with the way it was led. Where the way is crowded rope cannot lie exactly on it: then it is laid once it has come to rest.
  get laid() {
    const F = this.line;
    return Math.abs(F.at - F.to) < 0.01 && (F.off < 0.8 || F.idle > 1);
  }
  again() {
    this.line.drop();
    this.wait = this.pulling = false;
    this.pulled = 0;
    this.line.again();
    if (this.moved) this.fit(this.V); // it was tied in a window of another size
    this.stir = true;
    this.tell();
    this.label();
  }
  label() {
    const F = this.line;
    if (!F || !this.act) return;
    this.act.firstElementChild.textContent = F.free ? 'Tie another' : 'Pull tight';
    this.act.classList.toggle('do--quiet', !F.free && !F.count);
    this.turnBtn.firstElementChild.textContent = F.next ? 'Next crossing: over' : 'Next crossing: under';
    this.turnBtn.hidden = F.free;
    for (const q of [this.undoBtn, this.newBtn]) q.classList.toggle('is-off', F.free || !F.count);
    this.tip.hidden = F.free;
  }
  // What is it, really? Worked out from the rope's centre line, not from what the visitor meant. While the end is still inside the knot that is not
  // settled yet: it depends on whether the end comes out over the rope or under it.
  tell(quiet) {
    const F = this.line,
      c = F.count,
      x = Float64Array.from(F.free ? F.x : F.path),
      is = topo.identify([topo.closed([...x])]),
      open = !F.free && topo.identify([topo.closed(Array.from(x, (v, i) => (i % 3 === 2 ? -v : v)))]).name !== is.name,
      left = F.free ? meets(x).length : c,
      name = named(is.name, Math.min(c, left)); // pulling cannot change the knot, so the fewest crossings it was seen with count
    let word, line;
    const s = left === 1 ? '1 crossing' : left + ' crossings';
    if (!c) {
      word = 'YOURS';
      line = '';
    } else if (open) {
      word = 'ALMOST';
      line = `${s}. ${c < 3 ? 'One more and it can hold.' : 'The end is still inside. Lead it clear.'}`;
    } else if (F.free && !left) {
      word = 'NO KNOT';
      line = 'It pulled straight out. There was no knot in it.';
    } else if (name) {
      word = name[0];
      line = F.free ? `Pulled tight, and it is ${name[1]}.` : `${s}. That is ${name[1]}.`;
    } else if (is.det === 1 && is.name === '0_1') {
      word = 'NO KNOT';
      line = `${s} and still no knot. ${c < 3 ? 'It takes three.' : 'Pull and it falls apart.'}`;
    } else {
      word = 'TANGLE';
      line = `${s}. A real knot, and not one with a name we know.`;
    }
    this.is = is;
    if (this.news.textContent !== line) this.news.textContent = line;
    if (word !== this.word.text) {
      this.word.say(word);
      this.shape();
      for (const l of this.word.L) {
        if (!quiet && !this.V.calm) {
          l.x.set(l.g);
          for (let k = 2; k < 6; k++) l.x[k] = this.base + 0.4;
        } else l.x.set(l.g);
        l.put();
      }
      this.stir = true;
    }
    this.label();
  }
  shape() {
    const t = this.line.free ? ease(this.pulled) : 0,
      text = this.word.text.replace(/ /g, ''),
      gap = this.word.text.includes(' ') ? 1.4 : 0,
      full = this.hw - EDGE - this.l0 - gap,
      H0 = Math.min(this.H * 0.84, full / span(text, 1, 0.12)),
      H = t ? mix(H0, Math.max(H0, this.level - 1 - AIR - this.base), t) : H0,
      W = full * mix(1, 0.92, t),
      w = share(text, W, H),
      top = this.base + H;
    let x = this.l0;
    w.forEach((a, i) => {
      if (gap && i === 2) x += gap;
      this.word.L[i].goal(
        x,
        x + a,
        t
          ? thirds.map((q) => {
              const y = this.under(x + a * q, 1.6);
              return Math.min(top, Math.max(y - AIR, mix(top, this.base + H * 0.5, t)));
            })
          : top,
        this.base,
      );
      x += a;
    });
  }
  knob() {
    return null;
  }
  end() {
    const F = this.line,
      i = 3 * F.n - 3;
    return F.free ? null : [F.x[i], F.x[i + 1]];
  }
}
