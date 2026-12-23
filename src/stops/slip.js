// SLIP. A narrow word squeezed under the rope. Pull the end and there is no knot left: the rope comes down and the word springs wide.
import { clamp, mix } from '../maths.js';
import { Line } from '../rope/line.js';
import { core, route } from '../rope/route.js';
import { smooth } from '../rope/curves.js';
import { meets } from '../rope/diagram.js';
import { loose } from '../rope/held.js';
import { share } from '../type.js';
import { Stop, EDGE, AIR, thirds } from './base.js';

export class Slip extends Stop {
  build() {
    const { V, hw, hh, C } = this;
    this.out = false;
    this.floor = C.t + EDGE;
    if (V.wide) {
      this.yr = this.lid - 5;
      this.xk = hw - 14.5;
    } else {
      this.yr = this.lid - 6;
      this.xk = -2.2;
    }
    const x = this.xk,
      y = this.yr - 6.4;
    this.xt = x + 5;
    this.left = -hw + EDGE;
    this.line = new Line(
      route(
        core('slip', { x, y }),
        [
          [-hw - 26, y + 6.4],
          [Math.min(-hw - 4, x - 16), y + 6.4],
        ],
        [
          [this.xt, y - 11],
          [this.xt, -hh - 6],
          [this.xt, -hh - 26],
        ],
      ),
      0.2,
      { slack: 40, share: [0, 1], give: 1.2, gravity: 40 },
    );
    this.enter = 20;
    this.W = V.wide ? x - 9.6 - this.left - 1 : 0;
  }
  reach = 9;
  // how tall the word stands once the rope has let go of it; an upright window has more room above it
  lie(W) {
    return this.V.wide
      ? clamp(W / 4 / 1.25, 2.6, 7.2)
      : clamp(W / 4 / 0.5, 2.6, Math.min(9, this.lid - this.floor - 3));
  }
  tie(t, now) {
    if (this.out && !now) {
      if (t <= 0.02) this.again(true);
      return;
    }
    super.tie(t, now);
  }
  get done() {
    return this.out || this.line.tied;
  }
  shape() {
    const R = this.line,
      full = 2 * (this.hw - EDGE),
      wide = this.V.wide;
    if (!this.out && R.tied && R.out > 20 && meets(R.x).length < 2) this.fallOut();
    if (this.out) {
      const W = full - 3.1,
        H = this.lie(W);
      this.row(share('SLIP', W, H), this.left, (l, a, b) =>
        l.goal(
          a,
          b,
          thirds.map((q) => {
            const y = this.under(mix(a, b, q));
            return clamp(y - AIR, this.floor + 1.6, this.floor + H);
          }),
          this.floor,
        ),
      );
      return;
    }
    const t = R.tied ? R.tight : 0,
      right = wide ? this.left + this.W : this.xt - 2;
    const W = right - this.left,
      w = share('SLIP', W, 12);
    this.row(w, this.left, (l, a, b) =>
      l.goal(
        a,
        b,
        thirds.map((q) => {
          const y = this.under(mix(a, b, q), 1.6);
          return clamp((y > 90 ? this.yr - 1 : y) - AIR - t * 0.4, this.floor + 3, this.yr - 1 - AIR);
        }),
        this.floor,
      ),
    );
  }
  // one crossing cannot be a knot, so the rope may lie anywhere: over the word and down the right-hand side
  fallOut() {
    this.out = true;
    this.locked = false;
    const { hw, hh } = this,
      W = 2 * (hw - EDGE) - 3.1,
      H = this.lie(W),
      y = this.floor + H + 1 + AIR,
      xr = this.left + W + 1.5,
      R = this.line;
    if (this.held) {
      this.held = false;
      this.hand = null;
      R.drop();
    }
    const was = R.at;
    R.relay(
      smooth(
        [
          [-hw - 30, y, 0],
          [-hw - 8, y + 0.8, 0],
          [-hw * 0.62, y - 0.7, 0],
          [-hw * 0.12, y + 0.8, 0],
          [hw * 0.36, y - 0.6, 0],
          [xr - 3.4, y + 0.3, 0],
          [xr - 0.9, y - 0.8, 0],
          [xr, y - 3.2, 0],
          [xr, -hh - 8, 0],
          [xr, -hh - 34, 0],
        ],
        0.2,
      ),
      0.2,
    );
    this.phase = (this.phase || 0) + was - R.at;
    this.say('snap');
    this.label();
    if (!this.V.calm)
      for (const l of this.word.L) {
        l.v[0] -= 20;
        l.v[1] += 30;
      }
  }
  again(quiet) {
    this.out = false;
    this.phase = 0;
    const e = this.enter / this.line.len;
    this.build();
    this.line.jump(this.where(0));
    this.tieTo = quiet ? 0 : 1;
    this.line.tie = this.where(this.tieTo);
    this.label();
    void e;
  }
  press() {
    if (this.out) return this.again();
    this.finish();
    this.say('tight');
    this.wait = true;
  }
  update(dt) {
    if (this.wait && this.out) this.wait = false;
    else if (this.wait && this.line.tied) this.line.pull(1);
    return super.update(dt);
  }
  label() {
    this.locked = this.out;
    super.label();
  }
  drop() {
    if (!this.held) return;
    this.held = false;
    this.hand = null;
    this.line.drop();
    if (!this.out) {
      if (this.line.haul > 0.7 * this.line.slack) this.wait = true;
      else this.line.pull(0);
    }
  }
  amount(a) {
    if (!this.out && this.done) this.line.pull(a);
  }
  shake() {
    /* there is nothing to shake loose here */
  }
  knob() {
    return this.out
      ? null
      : this.near(
          (a, b) =>
            Math.abs(a - this.xt) * 2 +
            Math.abs(b - Math.max(this.yr - 18, (this.V.wide ? -this.hh : this.C.t) + this.V.ring / this.V.unit + 0.1)),
        );
  }
}
