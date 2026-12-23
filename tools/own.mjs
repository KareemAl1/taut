// The visitor's own knot, pulled tight by the page: how long it takes, how small it gets, whether it is still the same knot and whether the rope ever touches through.
// node tools/own.mjs [name,...] [force] [seed]
import { Free, STEP } from '../src/rope/free.js';
import { drawn, smooth } from '../src/rope/curves.js';
import * as T from '../src/rope/topology.js';
const [, , names = 'overhand,eight,scribble,coil', force = '', sd = '3'] = process.argv;
for (const name of names.split(',')) {
  let seed = +sd;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    from = smooth(
      [
        [-34, 8, 0],
        [-24, 8, 0],
        [-15, 7.6, 0],
      ],
      STEP,
    );
  const path = {
    overhand: () => drawn.overhand.P.filter((p) => p[0] > -9 && p[0] < 20),
    eight: () => drawn.eight.P.map(([x, y]) => [-y * 0.95, x * 1.1 + 2]).filter((p) => p[0] > -9 && p[0] < 18),
    scribble: () => Array.from({ length: 26 }, () => [(rnd() - 0.5) * 24, (rnd() - 0.5) * 16]),
    coil: () => Array.from({ length: 40 }, (_, i) => [-6 + i * 0.35 + 4 * Math.sin(i * 0.8), 4 * Math.cos(i * 0.8)]),
  }[name]();
  const P = smooth(
      path.map(([x, y]) => [x, y, 0]),
      0.1,
    ),
    F = new Free(from, { long: 160 }),
    id = () => T.identify([T.closed([...F.x])]).name;
  if (force) F.force = +force;
  for (let s = 0; s * 3 < P.length; s += 4) {
    F.lead(P[3 * s], P[3 * s + 1]);
    F.update(1 / 60);
  }
  F.rest();
  for (let i = 0; i < 900 && (i < 60 || Math.abs(F.at - F.to) > 0.01 || F.off > 0.8); i++) F.update(1 / 60);
  const a = id();
  F.R.min = 9;
  const back = F.R.reverts;
  F.tighten();
  let t = 0,
    top = 0;
  while (!F.work(1 / 60) && t < 10) {
    F.update(1 / 60);
    t += 1 / 60;
    if (t > 2) top = Math.max(top, F.R.speed);
  }
  let q = 0;
  while (F.update(1 / 60) && q < 8) q += 1 / 60;
  // the length of rope caught up in the knot: from the first strong bend to the last
  let lo = 1e9,
    hi = -1;
  const x = F.x;
  for (let i = 2; i < F.n - 2; i++) {
    const u = [0, 1, 2].map((c) => x[3 * i + c] - x[3 * i - 6 + c]),
      v = [0, 1, 2].map((c) => x[3 * i + 6 + c] - x[3 * i + c]),
      d = Math.acos(Math.min(1, u.reduce((s, e, c) => s + e * v[c], 0) / Math.hypot(...u) / Math.hypot(...v)));
    if (d > 0.45) {
      lo = Math.min(lo, i);
      hi = i;
    }
  }
  console.log(
    name.padEnd(9),
    'force',
    F.force,
    '|',
    a,
    '->',
    id(),
    '| pulled for',
    t.toFixed(1),
    's, still after',
    q.toFixed(1),
    's | rope in the knot',
    hi < 0 ? 0 : ((hi - lo) * F.L).toFixed(1),
    '| fastest',
    top.toFixed(0),
    '| closest',
    F.R.min.toFixed(3),
    'taken back',
    F.R.reverts - back,
  );
}
