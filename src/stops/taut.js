// TAUT. The word stands on the rope. Haul the rope down and straight, and the letters stretch after it.
import { clamp, mix, ease } from '../maths.js';
import { Line } from '../rope/line.js';
import { core, route } from '../rope/route.js';
import { share } from '../type.js';
import { Stop, EDGE, AIR, thirds } from './base.js';

export class Taut extends Stop {
  constructor(el, say) {
    super(el, say);
    this.rope.onLetters.visible = false; // the letters stand on the rope, so all it could shade are slivers at their feet
  }
  build() {
    const { V, hw, hh, C } = this,
      wide = V.wide;
    this.xk = wide ? clamp(C.r + 10.8, 0, Math.max(0, hw - 10)) : 0;
    const low = (wide ? -hh : C.t) + 0.9;
    this.ya = low + 12.9;
    if (!wide) this.ya += Math.max(0, (this.lid - this.ya - 1 - AIR - (2 * (hw - EDGE)) / 4 / 0.68) * 0.5);
    const yb = wide ? -hh + 4.3 : C.t + Math.max(2.5, V.ring / V.unit + 1.5);
    this.fall = this.ya - yb;
    this.rest = this.ya + 1 + AIR;
    this.low = wide && C.t > this.rest - 3.4;
    this.left = this.low ? C.r + 0.9 : -hw + EDGE;
    this.W = hw - EDGE - this.left;
    this.ceil = Math.min(this.lid, this.rest + this.W / 4 / (wide ? 0.98 : 0.68));
    const y = this.ya,
      x = this.xk;
    this.line = new Line(
      route(
        core('overhand', { x, y: y - 6.4 }),
        [
          [-hw - 16, y],
          [-hw - 6, y],
        ],
        [
          [hw + 6, y],
          [hw + 16, y],
        ],
      ),
      0.2,
      { slack: 31, share: [0.3, 0.7], fall: this.fall, give: 1.09 },
    );
    this.enter = 12;
  }
  shape() {
    // wide screens: the tall word stands to the right of the caption, so its left edge moves before its feet come down
    const t = this.line.tight,
      down = ease(t),
      wide = this.V.wide,
      l0 = this.left + ease(t * 1.7) * (wide ? this.C.r + 0.9 - this.left : this.W * 0.08),
      r0 = this.hw - EDGE - (wide ? 0 : ease(t) * this.W * 0.08),
      floor = this.rest - this.fall * down,
      // tall letters, but the U stays a U
      ceil = mix(this.ceil, Math.min(this.lid, floor + (wide ? (r0 - l0) / 4 / 0.37 : this.W * 0.86)), down);
    this.row(share(this.word.text, r0 - l0, ceil - floor), l0, (l, a, b) =>
      l.goal(
        a,
        b,
        ceil,
        thirds.map((k) => {
          const y = this.over(mix(a, b, k));
          return Math.min(ceil - 1.2, y < -90 ? floor : Math.max(y + AIR, floor - 3.2));
        }),
      ),
    );
  }
  // once, on arrival: the rope gives one small tug by itself, so it is clear what the letters do
  update(dt) {
    if (!this.V.calm && !this.used && !this.tugged && this.line.tied) {
      this.rest0 = (this.rest0 || 0) + dt;
      this.stir = true;
      if (this.rest0 > 1 && this.rest0 < 1.55) this.line.pull(0.42);
      else if (this.rest0 >= 1.55) {
        this.line.pull(0);
        this.tugged = true;
      }
    }
    return super.update(dt);
  }
  knob() {
    const x = Math.min(this.xk + 11.4, this.hw - this.V.ring / this.V.unit - 0.15);
    return this.near((a, b) => Math.abs(a - x) * 3 - b * 0.4);
  }
}
