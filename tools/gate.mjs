// The rope gate, without a screen: every knot ties, unties, is hauled tight, shaken loose, yanked about for 20 seconds, and must come home as itself.
// The closest approach is measured at every small step (480 a second). 2 is touching; under 1.3 a step is thrown away. node tools/gate.mjs <knot>
import { Line } from '../src/rope/line.js';
import * as T from '../src/rope/topology.js';
import { make } from './knotlines.mjs';
const hz = 1 / 60,
  name = (x) => T.identify([T.closed([...x])]).name,
  want = { overhand: '3_1', eight: '4_1', clove: '0_1', bowline: '6_3', slip: '0_1' },
  k = process.argv[2];
let seed = +(process.argv[3] || 7);
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const m = make[k](),
  R = new Line(m.path, 0.2, { slack: { overhand: 20, eight: 16, clove: 6 }[k] || 0, ...m }),
  row = {},
  all = [];
const run = (sec, f) => {
    for (let i = 0; i < sec * 60; i++) {
      f?.(i * hz);
      R.update(hz);
    }
  },
  take = (n) => {
    row[n] = +R.R.min.toFixed(3);
    all.push(R.R.min);
    R.R.min = 9;
  };
R.R.min = 9;
R.tie = 1;
run(4);
take('tying');
row.tied = name(R.x);
R.tie = 0.3;
run(2);
R.tie = 1;
run(4);
take('untie, tie again');
row.again = name(R.x);
if (R.slack) {
  R.pull(1);
  run(3);
  take('hauled tight');
  row.tight = +R.tight.toFixed(2);
  row.stays = name(R.x);
  R.pull(0);
  run(3);
  take('let loose');
  row.home = +R.off.toFixed(2);
}
let next = 0,
  h = null;
run(20, (t) => {
  if (t < next) return;
  next = t + 0.05 + rnd() * 0.3;
  if (!h || rnd() < 0.2) {
    if (h) R.drop();
    h = R.grab(4 + rnd() * (R.n - 8), 0, 0);
    if (R.slack) R.pull(rnd());
  }
  h.x = (rnd() - 0.5) * 60;
  h.y = (rnd() - 0.5) * 40;
});
R.drop();
R.pull(0);
take('20 s of violence');
run(7);
take('coming home');
row.rewinds = R.rewound;
row.off = +R.off.toFixed(2);
row.final = name(R.x);
row.undone = R.R.reverts;
const ok = row.tied === want[k] && row.final === want[k] && Math.min(...all) > 1.3 && row.off < 1;
console.log(ok ? 'ok  ' : 'FAIL', k, JSON.stringify(row));
process.exitCode = ok ? 0 : 1;
