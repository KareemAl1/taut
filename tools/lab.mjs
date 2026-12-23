// Lets a rough curve settle into real rope, then pulls it tight. Shared by the bake and the checks.
import { Rope } from '../src/rope/sim.js';
import { rough, smooth, even, lengths } from '../src/rope/curves.js';
import * as topo from '../src/rope/topology.js';
export const L = 0.8;
// Start as a thin thread along the rough curve and grow to full thickness in place. The knot cannot change while it grows (see sim.js).
export function settle(P, { frames = 500, solids = [], bend = 0.35, hold = 0.25 } = {}) {
  const x0 = even(Array.isArray(P) ? smooth(P, 0.3) : P, L),
    n = x0.length / 3,
    R = new Rope(n, L),
    c0 = topo.clearance(x0).d;
  R.set(x0);
  R.w[0] = R.w[n - 1] = 0;
  R.solids = solids;
  R.bend = bend;
  R.mu = 0;
  R.drag = 14;
  R.follow = 1;
  R.k = 2.5;
  R.pull.fill(hold);
  R.fat = Math.min(1.12, (c0 / 2) * 0.95);
  const from = R.fat;
  for (let f = 0; f < frames; f++) {
    R.fat = Math.min(1.12, from + ((1.12 - from) * f) / (frames * 0.7));
    R.min = 9;
    R.step(1 / 60, 8, 3);
  }
  return { x: Float64Array.from(R.x), n, from, c0, reverts: R.reverts, low: R.low };
}
export const worst = (x) => {
  let m = 0;
  for (let k = 3; k < x.length; k += 3)
    m = Math.max(m, Math.hypot(x[k] - x[k - 3], x[k + 1] - x[k - 2], x[k + 2] - x[k - 1]));
  return m / L;
};
export function pullTight(x0, { frames = 900, speed = 3.2, axis = 0, solids = [], keep = 30, setup } = {}) {
  const n = x0.length / 3,
    R = new Rope(n, L);
  R.set(x0);
  R.solids = solids;
  R.w[0] = R.w[n - 1] = 0;
  setup?.(R);
  const A = [...x0.slice(0, 3)],
    B = [...x0.slice(-3)],
    out = [Float64Array.from(R.x)];
  let gone = 0;
  for (let f = 0; f < frames; f++) {
    const sgn = Math.sign(B[axis] - A[axis]) || 1,
      last = 3 * (n - 1);
    // two hands draw the ends apart and ease off once the knot is packed
    const near = Math.min(
      R.low < 9 ? Math.max(0, Math.min(1, (R.low - 1.8) / 0.14)) : 1,
      Math.max(0, (1.07 - worst(R.x)) / 0.05),
    );
    gone += (speed / 60) * near;
    R.t[axis] = A[axis] - sgn * gone;
    R.t[last + axis] = B[axis] + sgn * gone;
    R.step(1 / 60, 8, 2);
    if (f % keep === keep - 1) out.push(Float64Array.from(R.x));
  }
  return { R, out, gone };
}
