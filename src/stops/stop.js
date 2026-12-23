// STOP. The rope runs down through the hole of the O. Pull its tail and the figure eight slides down until it jams.
import { clamp, mix, ease } from '../maths.js';
import { Line } from '../rope/line.js';
import { core, route } from '../rope/route.js';
import { plate } from '../rope/sim.js';
import { meets } from '../rope/diagram.js';
import { share, hole } from '../type.js';
import { Stop, EDGE } from './base.js';

export class Halt extends Stop {
  // The knot needs 9.7 rope radii of clear rope above the O. A short, upright window has less, so there the whole scene gets a little smaller.
  fit(V) {
    const room = (this.note.offsetTop - V.band) / V.unit;
    this.z = V.wide ? 1 : Math.min(1, room / 24.5, (room - (2 * V.ring) / V.unit) / 21.4);
    super.fit(V);
  }
  build() {
    const { V, hw, hh } = this,
      foot = (this.foot = V.wide ? -hh + 2.6 : this.C.t + Math.max(3.2, (2 * V.ring) / V.unit / this.z + 0.1)),
      H = (this.H = V.wide ? Math.min(8.6, hh * 0.72) : 7.6),
      W = (this.W = 2 * (hw - EDGE));
    this.tall = V.wide ? clamp((this.C.b - 0.5 - foot) / H, 1, 1.22) : 1.22; // pulled tight the letters grow, but not under the caption
    const w = share('STOP', W, H, { least: { 2: this.need(H) } });
    this.w0 = w;
    this.xo = -W / 2 + w[0] + w[1] + w[2] / 2;
    const h = hole(w[2], H),
      c = foot + (H * (h.foot + h.top)) / 2;
    this.O = plate({ x: this.xo, y: c, hx: h.w / 2, hy: (H * (h.top - h.foot)) / 2, w: w[2] / 2, h: H / 2 });
    this.yk = Math.min(this.lid - 7.4, c + 12.5);
    if (V.wide) this.yk = hh - 8.2;
    const x = this.xo;
    this.drop1 = Math.max(0.3, (this.yk - c + 1.2) / 11);
    const mid = core('eight', { x, y: this.yk })
      .map(([a, b, z]) => [a, b, z + 1.8])
      .filter((p) => p[1] > c + 3);
    this.line = new Line(
      route(
        mid,
        [
          [x, hh + 24],
          [x, hh + 14, 0.4],
        ],
        [
          [x, c + 2.4, 1.7],
          [x, c + 0.8, 1.2],
          [x, c - 0.8, -1.2],
          [x, c - 2.6, -1.7],
          [x, c - 5, -1.7],
          [x, -hh - 5, -1.7],
          [x, -hh - 14, -1.7],
        ],
      ),
      0.2,
      { solids: [this.O], slack: 11, share: [-this.drop1, 1 + this.drop1], give: 1.2, gravity: 150 },
    );
    this.enter = 22;
    this.rope.uniforms.uSink.value.set(1, 99, foot);
  }
  // which part of the rope is the lump right now: rope drawn out of the knot may go through the hole, the knot itself may not
  lump() {
    const R = this.line,
      X = R.tied ? meets(R.x).flatMap((m) => [m.a, m.b]) : [],
      O = this.O.set;
    if (X.length < 5) {
      O.from = O.to = -1;
      return;
    }
    const from = Math.floor(Math.min(...X)) + 3;
    let to = Math.ceil(Math.max(...X)) - 3;
    for (let i = from; i <= to; i++) if (R.R.x[3 * i + 2] < 1.3) to = i - 1;
    O.from = from;
    O.to = to;
  }
  update(dt) {
    if (this.line.awake > 0) this.lump();
    return super.update(dt);
  }
  need(H) {
    let a = H * 0.5,
      b = H * 1.8;
    for (let k = 0; k < 18; k++) {
      const m = (a + b) / 2;
      if (hole(m, H).w < 2.7) a = m;
      else b = m;
    }
    return b;
  }
  shape() {
    const t = ease(this.line.tight * 1.15),
      H = this.H * mix(1, this.tall, t),
      w0 = this.w0,
      wo = Math.max(this.need(H), w0[2] * mix(1, 0.86, t)),
      k = mix(1, 0.72, t),
      w = [w0[0] * k, w0[1] * k, wo, w0[3] * k];
    this.row(w, this.xo - wo / 2 - w[0] - w[1], (l, a, b) => l.goal(a, b, this.foot + H, this.foot));
    const b = this.word.box(2),
      h = hole(b.r - b.l, b.t - b.b);
    if (h.w > 2.2)
      Object.assign(this.O.set, {
        hx: h.w / 2,
        y: b.b + ((b.t - b.b) * (h.foot + h.top)) / 2,
        hy: ((b.t - b.b) * (h.top - h.foot)) / 2,
        w: (b.r - b.l) / 2,
        h: (b.t - b.b) / 2,
      });
    if (this.line.tight > 0.9 && !this.hit) {
      this.hit = true;
      if (!this.V.calm)
        for (const l of this.word.L) {
          const far = Math.abs((l.x[0] + l.x[1]) / 2 - this.xo) / this.hw;
          for (let i = 2; i < 10; i++) l.v[i] -= 26 * (1 - far * 0.5);
        }
      this.say('jam');
    } else if (this.line.tight < 0.5) this.hit = false;
  }
  knob() {
    const y = (this.V.wide ? -this.hh : this.C.t) + this.V.ring / this.V.unit / this.z + 0.1;
    return this.near((a, b) => Math.abs(b - y));
  }
}
