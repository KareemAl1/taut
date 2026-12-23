// Does the knot detector itself tell the truth? Knots with known answers, built from published formulas. node tools/topology.test.mjs
import { identify, crossings, linking, closed, alexander } from '../src/rope/topology.js';
const ring = (f, n = 400) => {
    const a = [];
    for (let i = 0; i < n; i++) a.push(...f((i / n) * 2 * Math.PI + 0.0123));
    return a;
  },
  { sin, cos } = Math;
const torus = (p, q) => ring((t) => [(3 + cos(q * t)) * cos(p * t), (3 + cos(q * t)) * sin(p * t), sin(q * t)]);
const liss = (a, b, c, f, g) => ring((t) => [cos(a * t + f), cos(b * t + g), cos(c * t)], 700);
const cases = {
  '0_1': ring((t) => [cos(t), sin(t), 0.3 * sin(5 * t)]),
  '3_1': torus(2, 3),
  '5_1': torus(2, 5),
  '7_1': torus(2, 7),
  '4_1': ring((t) => [(2 + cos(2 * t)) * cos(3 * t), (2 + cos(2 * t)) * sin(3 * t), sin(4 * t)]),
  '5_2': liss(3, 2, 7, 0.7, 0.2),
  '6_1': liss(3, 2, 5, 1.5, 0.2),
};
let bad = 0;
const say = (ok, ...a) => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', ...a);
};
const spin = (r, a, b) => {
  const o = [];
  for (let i = 0; i < r.length; i += 3) {
    const [x, y, z] = [r[i], r[i + 1], r[i + 2]],
      x1 = x * cos(a) - z * sin(a),
      z1 = x * sin(a) + z * cos(a);
    o.push(x1, y * cos(b) - z1 * sin(b), y * sin(b) + z1 * cos(b));
  }
  return o;
};
for (const [name, r] of Object.entries(cases))
  for (const [a, b] of [
    [0, 0],
    [0.7, 0.4],
    [1.9, 2.3],
  ]) {
    const q = spin(r, a, b),
      k = identify([q]);
    say(k.name === name, name, 'seen as', k.name, 'determinant', k.det, 'from', crossings([q]).length, 'crossings');
  }
const c1 = ring((t) => [cos(t), sin(t), 0]),
  c2 = ring((t) => [1 + cos(t), 0.01 * cos(t), sin(t)]);
say(
  Math.abs(linking(c1, c2)) === 1,
  'two joined rings, linking number',
  linking(c1, c2),
  'determinant',
  alexander([spin(c1, 0.3, 0.4), spin(c2, 0.3, 0.4)], -1),
);
const far = ring((t) => [5 + cos(t), sin(t), 0]);
say(linking(c1, far) === 0, 'two loose rings, linking number 0');
const long = [];
for (let t = -2.3; t <= 2.3; t += 0.02) long.push(t ** 3 - 3 * t, t ** 4 - 4 * t * t, t ** 5 - 10 * t);
say(identify([closed(long)]).name === '3_1', 'open overhand, closed up, is the trefoil');
process.exitCode = bad ? 1 : 0;
console.log(bad ? bad + ' wrong' : 'detector agrees with all known knots');
