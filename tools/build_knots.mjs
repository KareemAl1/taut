// Turns every drawing into rope that lies easy, checks what it is, and saves its middle part. node tools/build_knots.mjs  -> src/rope/knots.js
import { settle } from './lab.mjs';
import { drawn, rough, lift } from '../src/rope/curves.js';
import { bar } from '../src/rope/sim.js';
import * as T from '../src/rope/topology.js';
import { writeFileSync } from 'node:fs';
// The bowline's end stops inside its loop, so the answer depends on which way it is led out: towards us gives 6_3. truth.mjs checks the other way too.
const want = { overhand: '3_1', eight: '4_1', clove: '0_1', bowline: '6_3', slip: '0_1' },
  out = {},
  all = [];
let bad = 0;
for (const k in want) {
  const d = drawn[k],
    s = settle(d ? lift(d) : rough[k], { solids: k === 'clove' ? [bar(2.3)] : [], hold: d ? d.hold : 1, frames: 360 }),
    x = s.x,
    X = T.crossings([x]).filter((c) => c.over.at < s.n - 1 && c.under.at < s.n - 1),
    at = X.flatMap((c) => [c.over.at, c.under.at]),
    a = Math.max(1, Math.floor(Math.min(...at)) - 5),
    b = Math.min(s.n - 1, Math.ceil(Math.max(...at)) + 5),
    P = [];
  let box = [9, 9, -9, -9, 0];
  for (let i = a; i <= b; i++) {
    const p = [x[3 * i], x[3 * i + 1], x[3 * i + 2]];
    P.push(p.map((v) => +v.toFixed(2)));
    box = [
      Math.min(box[0], p[0]),
      Math.min(box[1], p[1]),
      Math.max(box[2], p[0]),
      Math.max(box[3], p[1]),
      Math.max(box[4], Math.abs(p[2])),
    ];
  }
  const is = T.identify([T.closed([...x])]).name,
    clear = T.clearance(x).d;
  if (is !== want[k] || clear < 1.99) bad++;
  out[k] = P;
  all.push([...x].map((v) => +v.toFixed(2)));
  console.log(
    is === want[k] ? 'ok  ' : 'BAD ',
    k,
    is,
    'points',
    P.length,
    'clear',
    clear.toFixed(2),
    'reverts',
    s.reverts,
    'box',
    box.map((v) => v.toFixed(1)).join(' '),
  );
}
writeFileSync(
  'src/rope/knots.js',
  '// Made by tools/build_knots.mjs. Centre lines of the loose knots, 0.8 apart, in rope radii.\nexport const knots = ' +
    JSON.stringify(out) +
    ';\n',
);
writeFileSync('shots/settled.json', JSON.stringify(all));
process.exitCode = bad;
