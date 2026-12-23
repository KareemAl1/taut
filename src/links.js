// The rope between two stops: a bend that leaves one stage and comes in at the top of the next. It is only looked at, so it is a plain curve.
import { Group } from 'three';
import { ropeMesh } from './rope/mesh.js';
import { smooth, supple, lengths } from './rope/curves.js';
import { clamp, mix } from './maths.js';
import { TIP } from './stops/base.js';

const TWIST = 0.72, // how fast the strands turn, as in mesh.js
  TURN = (2 * Math.PI) / TWIST,
  LEAD = 0.8; // at a joint the rope runs on straight for this long
const step = (p, d, l) => p.map((v, c) => v + d[c] * l),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// A turn, drawn with a few points: round (x, y), from one angle to another in degrees, while the depth runs from z0 to z1.
const R = 2.2, // no bend is tighter than this, or the inside of the rope folds
  arc = (x, y, from, to, z0, z1, n = 3) =>
    Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1),
        q = (mix(from, to, t) * Math.PI) / 180;
      return [x + R * Math.cos(q), y + R * Math.sin(q), mix(z0, z1, t)];
    }),
  // the middle of the turn that a rope at p, running along d, is in; side: 1 turns to its right, -1 to its left. And the angle at which p lies on it.
  middle = (p, d, side) => {
    const l = Math.hypot(d[0], d[1]),
      x = p[0] + (side * R * d[1]) / l,
      y = p[1] - (side * R * d[0]) / l;
    return [x, y, ((Math.atan2(p[1] - y, p[0] - x) * 180) / Math.PI + (side < 0 ? 360 : 0)) % 360];
  },
  // from a to b, leaving and arriving in the given directions
  bend = (a, da, b, db, k, n = 11) => {
    const p = step(a, da, k),
      q = step(b, db, -k);
    return Array.from({ length: n }, (_, i) => {
      const t = (i + 1) / (n + 1),
        u = 1 - t;
      return a.map((v, c) => u ** 3 * v + 3 * u * u * t * p[c] + 3 * u * t * t * q[c] + t ** 3 * b[c]);
    });
  };
// The ways the rope takes from one stop to the next. hw: half the width of the screen; a and b: where the rope is at the stops above and below, da and db:
// which way it runs there. y = 0 is where the lower stop begins, and the wall is at -4.6. `tools/links.mjs` checks that no way touches itself or a stop.
export const ways = {
  fromTheRight: ({ hw, b, db }) => {
    const end = step(b, db, -LEAD),
      z = end[2],
      [x, y, last] = middle(end, db, -1);
    return [
      [hw + 6, 0.6, -3],
      [hw + 1, 0.5, -3],
      [b[0] + 6.4, 0, Math.max(-3, z - 2.6)],
      ...arc(x, y, 90, last - 25, z - 1, z - 0.1),
    ];
  },
  outToTheLeft: ({ hw, a }) => [
    [a[0] - 0.6, -2.4, -2.4],
    [a[0] - 2.6, -4.3, -3],
    [a[0] - 6, -4.9, -3],
    [-hw - 1, -5, -3],
    [-hw - 6, -5, -3],
  ],
  // out on the right, behind the P, and back to the left, where SLIP starts
  acrossTheBack: ({ hw }) => [
    [hw + 6, 3.6, -3],
    [hw + 1, 3.2, -3],
    [hw * 0.66, 1.2, -3],
    [hw * 0.24, -2.2, -3],
    [-hw * 0.28, -3.5, -3],
    [-hw * 0.7, -2.9, -3],
    [-hw - 1, -3.6, -3],
    [-hw - 6, -4, -3],
  ],
  // all the way to the left, and back to the middle under itself; on a phone the two ends are nearly in line
  longWayRound: ({ hw, a, b, da, db }) => {
    if (hw < 14)
      return bend(
        step(a, da, LEAD),
        da,
        step(b, db, -LEAD),
        db,
        clamp(0.45 * Math.hypot(a[0] - b[0], a[1] - b[1]), 2, 4.4),
      ).map(([x, y, z], i) => [x, y, z - 0.5 * Math.sin((Math.PI * (i + 1)) / 12) ** 2]);
    const far = -hw * 0.74,
      start = step(a, da, LEAD),
      end = step(b, db, -LEAD),
      [x0, y0, first] = middle(start, da, 1),
      [x1, y1, last] = middle(end, db, 1);
    return [
      ...arc(x0, y0, first - 25, -90, start[2] - 0.5, -3),
      [mix(a[0], far, 0.4), -2.5, -3.5],
      [mix(a[0], far, 0.7), -2.1, -3.3],
      ...arc(far + R, -2.2 - R, 90, 270, -3, -3, 5),
      [mix(far, b[0], 0.45), -6.3, -2.9],
      ...arc(x1, y1, 90, last + 25, end[2] - 0.5, end[2] - 0.1),
    ];
  },
};
export class Link {
  // joined: at which end the rope of a stop goes on in this one, { from, to }; an end that is not joined is out of sight.
  // way: the points in between, from the list above
  constructor(prev, next, joined, way) {
    Object.assign(this, { prev, next, joined, way });
    this.group = new Group();
    this.rope = ropeMesh({ max: 256, rings: 420 });
    this.group.add(this.rope);
  }
  // seam: how far down the screen the lower stop begins; p: how much of the link has run in
  draw(V, seam, p) {
    this.group.position.y = (V.h / 2 - seam) / V.unit;
    const { prev, next, joined } = this,
      k = next.z,
      j = prev.z,
      // where a rope of a stop is, measured from the seam; a stop that is out of sight is no longer moved along, but it still has its place
      place = (s, p) => [p[0] * s.z, p[1] * s.z - s.pg.top / V.unit - this.group.position.y, p[2] * s.z],
      meet = (s, end) => {
        const u = s.span?.[end];
        return u === undefined
          ? s.passes(end ? s.seamFoot : s.seamTop, end)
          : { at: s.at(u), dir: s.along(u), s: s.s0 + u * s.line.L, across: s.rope.across(u) };
      },
      A = joined.from ? meet(prev, 1) : null,
      B = joined.to ? meet(next, 0) : null,
      a = A && place(prev, A.at),
      b = B && place(next, B.at),
      points = this.way({ hw: V.w / V.unit / 2, a, b, da: A?.dir, db: B?.dir });
    if (A) points.unshift(a, step(a, A.dir, LEAD));
    // Until the rope of the next stop has come through, this one ends in the loose end: at the joint, or a little past it.
    const past = B && p === 1 ? next.past : 0,
      open = p === 1 && !(B && past <= TIP),
      extra = open ? 0 : past;
    if (B) points.push(step(b, B.dir, -LEAD), b);
    if (extra > 0.05) points.push(step(b, B.dir, extra));
    const P = (this.P = supple(smooth(points, 0.5), 0.5, R - 0.1)),
      n = P.length / 3,
      l = lengths(P),
      len = l[n - 1],
      to = p * (n - 1);
    if (to < 1) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    const s1 = B ? B.s + extra : 0,
      from = A ? A.s : s1 - len / k,
      on = [Number(!!A), Number(!!B && open)],
      fat = Array.from({ length: n }, (_, i) => j + (k - j) * clamp(l[i] / len));
    let d = s1 - from - len;
    const s = (i) => from + (l[i] * (len + d)) / len,
      lay = () => this.rope.lay(P, n, s, { from: 0, to, on, first: A?.across, fat });
    lay();
    // the strands have to come out right at the far end as well, so the twist is spread a little tighter or looser over the whole length
    if (B) {
      const N = this.rope.across(n - 1);
      d += Math.atan2(dot(cross(N, B.across), B.dir), dot(N, B.across)) / TWIST;
    }
    d -= TURN * Math.round(d / TURN);
    lay();
    const u = this.rope.uniforms,
      i = Math.floor(to);
    u.uTipAt.value = s(Math.min(n - 1, i)) + (to - i) * 0.5 + (open ? past || 99 : 0);
    u.uBound.value = 1;
  }
}
