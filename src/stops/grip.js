// GRIP. The I is a post, and the clove hitch bites it.
import { clamp, mix, ease } from '../maths.js';
import { Line } from '../rope/line.js';
import { core, route } from '../rope/route.js';
import { bar } from '../rope/sim.js';
import { share } from '../type.js';
import { Stop, EDGE, thirds } from './base.js';

export class Grip extends Stop {
  build() {
    const { V, hw, hh } = this,
      W = (this.W = 2 * (hw - EDGE));
    this.half = 2.3;
    this.post = (2 * this.half) / 0.936;
    this.foot = V.wide ? -hh + EDGE + 0.2 : this.C.t + EDGE;
    this.yr = V.wide ? this.lid - 6.9 : Math.min(this.lid - 7.4, this.foot + 17);
    this.H = this.yr - 7.3 - this.foot;
    const w = share('GRIP', W, this.H, { fixed: { 2: this.post } });
    this.w0 = w;
    this.xi = -W / 2 + w[0] + w[1] + w[2] / 2;
    const x = this.xi,
      y = this.yr;
    this.bar = bar(this.half, 0.35, x);
    this.line = new Line(
      route(
        core('clove', { x, y }),
        [
          [-hw - 14, y - 2.4, 1.6],
          [Math.min(-hw - 4, x - 14), y - 2.4, 1.6],
        ],
        [
          [Math.max(hw + 4, x + 14), y + 0.8, 1.6],
          [hw + 14, y + 0.8, 1.6],
        ],
      ),
      0.2,
      { solids: [this.bar], slack: 20, give: 1.15, mu: 0.12 },
    );
    this.enter = 9;
    this.rope.uniforms.uSink.value.set(1, 99, -99);
  }
  reach = 6;
  shape() {
    const t = ease(this.line.tight),
      half = this.half * mix(1, 0.66, t),
      H = this.H,
      k = mix(1, 0.8, t),
      w = this.w0.map((a, i) => (i === 2 ? a : a * k));
    this.bar.set.half = half;
    const I = this.word.L[2].u.uWaist.value;
    I.set(this.yr - 0.2, 1 - half / this.half, 2.9, 0);
    const up = 1.1 * t;
    this.row(w, this.xi - w[2] / 2 - w[0] - w[1], (l, a, b, i) =>
      i === 2
        ? l.goal(a, b, this.yr + 6.4 + up * 0.4, this.foot)
        : l.goal(
            a,
            b,
            thirds.map((q) => {
              const x = mix(a, b, q),
                y = this.under(x, 2.4);
              return clamp((y > 90 ? 99 : y) - 0.7, this.foot + H * 0.86, this.foot + H + up * 2.6);
            }),
            this.foot,
          ),
    );
  }
  knob() {
    const x = Math.min(this.xi + 9.5, this.hw - this.V.ring / this.V.unit - 0.15);
    return this.near((a, b) => Math.abs(a - x) * 3 + Math.abs(b - this.yr));
  }
}
