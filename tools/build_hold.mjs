// The bowline of the HOLD scene: tied through the hole of the letter O, then loaded with the word's weight. Saves both shapes, lined up on the
// place where the O's top bar hangs. node tools/build_hold.mjs -> src/rope/held.js
import { Rope, plate } from '../src/rope/sim.js';
import { drawn, lift, even } from '../src/rope/curves.js';
import { Line } from '../src/rope/line.js';
import * as T from '../src/rope/topology.js';
import { writeFileSync } from 'node:fs';
const SEC = +(process.argv[2] || 0.9),
  S = 0.72,
  X = 0.8,
  P = drawn.bowline.P.map(([x, y]) => [x, y]);
// narrow the loop so that both legs can go through one letter, and keep the tail short
const near = (x, y, to) => {
  const i = P.findIndex(([a, b]) => Math.hypot(a - x * X, b - y * S) < 0.05);
  if (i < 0) throw Error('no point ' + x + ' ' + y);
  P[i] = to;
};
near(7.4, -9, [5, -5.2]);
near(4.4, -14.4, [3, -8.2]);
near(0, -16.6, [0, -10.4]);
near(-4.4, -14.4, [-3, -8.2]);
near(-6, -10, [-4.4, -5.6]);
near(-0.9, -7, [0.4, -4.6]);
near(-1.2, -10, [0.7, -5.9]);
const x = lift({ ...drawn.bowline, P }, 0.3),
  n0 = x.length / 3;
let low = 0;
for (let i = 0; i < n0; i++) if (x[3 * i + 1] < x[3 * low + 1]) low = i;
const ease = (f) => {
  f = Math.max(0, Math.min(1, f));
  return f * f * (3 - 2 * f);
};
for (let i = low - 40; i < low + 40; i++) {
  const y = x[3 * i + 1],
    side = i < low ? 1 : -1;
  x[3 * i + 2] += side * 1.75 * ease((-3 - y) / 2.6) * ease((Math.abs(i - low) * 0.3) / 1.9);
}
const O = plate({ x: 0, y: -11.4, hx: 1.45, hy: 2.4, w: 4.5, h: 3.6 }),
  L = 0.8,
  y0 = O.set.y,
  a = even(x, L),
  n = a.length / 3,
  R = new Rope(n, L);
console.log('drawn', T.identify([T.closed([...a])]).name, 'nodes', n, 'clear', T.clearance(a).d.toFixed(2));
R.set(a);
R.w[0] = R.w[n - 1] = 0;
R.bend = 0.3;
R.mu = 0;
R.drag = 14;
R.follow = 1;
R.k = 2.5;
R.pull.fill(60);
R.solids = [O];
R.fat = Math.min(1.1, (T.clearance(a).d / 2) * 0.95);
const f0 = R.fat;
for (let f = 0; f < 360; f++) {
  R.fat = Math.min(1.1, f0 + ((1.1 - f0) * f) / 240);
  R.min = 9;
  R.step(1 / 60, 8, 3);
}
const loose = Float64Array.from(R.x),
  name = (q) => T.identify([T.closed([...q])]).name;
console.log(
  'loose',
  name(loose),
  'clear',
  T.clearance(loose).d.toFixed(2),
  'undone',
  R.reverts,
  'gap to O',
  O.gap(R).toFixed(2),
);
// load it: the O sinks until the rope is straight above and the loop has taken the weight
const line = new Line(even(loose, 0.2), 0.2, { ends: [1, 0], mu: 6, solids: [O] });
line.jump(1);
line.free = true;
const Q = line.R;
Q.min = 9;
let sunk = 0,
  over = 0;
const film = [];
for (let f = 0; f < 60 * SEC; f++) {
  over = 0;
  for (let c = 3; c < 3 * line.n; c += 3)
    over = Math.max(over, Math.hypot(Q.x[c] - Q.x[c - 3], Q.x[c + 1] - Q.x[c - 2], Q.x[c + 2] - Q.x[c - 1]) / line.L);
  const room = Math.max(0, Math.min(1, (1.05 - over) / 0.02)) * Math.max(0, Math.min(1, (Q.low - 1.8) / 0.1));
  sunk += (Math.min(f / 60, 2.5) / 60) * room;
  O.set.y = y0 - sunk;
  line.awake = 9;
  line.update(1 / 60);
  if (f % 15 === 14) film.push([...Q.x].map((v) => +v.toFixed(2)));
}
writeFileSync('shots/hold_film.json', JSON.stringify(film));
const held = Float64Array.from(Q.x),
  n2 = line.n;
let bottom = 0;
for (let i = 0; i < n2; i++) if (held[3 * i + 1] < held[3 * bottom + 1]) bottom = i;
console.log(
  'held',
  name(held),
  'closest',
  Q.min.toFixed(3),
  'undone',
  Q.reverts,
  'sunk',
  sunk.toFixed(2),
  'stretch',
  over.toFixed(3),
  'loop bottom',
  held[3 * bottom + 1].toFixed(2),
  'tail',
  [...held.slice(-3)].map((v) => v.toFixed(1)).join(' '),
);
const cut = (q) =>
  Array.from({ length: q.length / 3 }, (_, i) => [q[3 * i], q[3 * i + 1], q[3 * i + 2]].map((v) => +v.toFixed(2)));
writeFileSync(
  'src/rope/held.js',
  `// Made by tools/build_hold.mjs: the bowline tied through the O, loose and with the word hanging from it. Points ${L} apart. bar: the underside of the O's top bar.\nexport const loose = ${JSON.stringify(cut(loose))};\nexport const held = ${JSON.stringify(cut(held))};\nexport const looseBar = ${(y0 + 2.4).toFixed(2)}, heldBar = ${(y0 - sunk + 2.4).toFixed(2)};\n`,
);
writeFileSync('shots/hold.json', JSON.stringify([[...loose], [...held]].map((q) => q.map((v) => +v.toFixed(2)))));
