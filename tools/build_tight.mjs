// The knots that stay in the rope, pulled tight and lying along x, for the end of the page. node tools/build_tight.mjs -> src/rope/tight.js
import { Line } from '../src/rope/line.js';
import { core, route } from '../src/rope/route.js';
import { even } from '../src/rope/curves.js';
import { meets } from '../src/rope/diagram.js';
import * as T from '../src/rope/topology.js';
import { held } from '../src/rope/held.js';
import { writeFileSync } from 'node:fs';
const SP = 0.6,
  out = {},
  name = (p) => T.identify([T.closed([...p])]).name,
  gap = (p, L) => {
    let m = 9;
    const n = p.length / 3,
      k = Math.ceil(4.2 / L);
    for (let i = 0; i < n; i++)
      for (let j = i + k; j < n; j++)
        m = Math.min(m, Math.hypot(p[3 * i] - p[3 * j], p[3 * i + 1] - p[3 * j + 1], p[3 * i + 2] - p[3 * j + 2]));
    return m;
  };
function pack(k, slack, turn) {
  const R = new Line(
    route(
      core(k, { turn }),
      [
        [-60, turn ? 0 : 6.4],
        [-24, turn ? 0 : 6.4],
      ],
      [
        [24, turn ? 0 : 6.4],
        [60, turn ? 0 : 6.4],
      ],
    ),
    0.2,
    { slack, give: 1.07, L: 0.6 },
  );
  R.jump(1);
  R.pull(1);
  for (let i = 0; i < 60 * 12; i++) {
    R.update(1 / 60);
    R.awake = 1;
  }
  return R;
}
for (const [k, slack, turn] of [
  ['overhand', 33, 0],
  ['eight', 11.5, Math.PI / 2],
]) {
  const R = pack(k, slack, turn),
    x = R.x,
    X = meets(x).flatMap((m) => [m.a, m.b]),
    a = Math.max(0, Math.floor(Math.min(...X)) - 7),
    b = Math.min(R.n - 1, Math.ceil(Math.max(...X)) + 7),
    y0 = (x[3 * a + 1] + x[3 * b + 1]) / 2,
    P = [];
  for (let i = a; i <= b; i++) P.push(x[3 * i] - x[3 * a], x[3 * i + 1] - y0, x[3 * i + 2]);
  out[k] = P;
  console.log(
    k,
    'out',
    R.out.toFixed(1),
    name(x),
    'width',
    P[P.length - 3].toFixed(1),
    'height',
    Math.min(...P.filter((_, i) => i % 3 === 1)).toFixed(1),
    Math.max(...P.filter((_, i) => i % 3 === 1)).toFixed(1),
    'ends',
    P[1].toFixed(2),
    P[P.length - 2].toFixed(2),
    'closest',
    gap(P, 0.6).toFixed(3),
  );
}
{
  const Q = held.map(([x, y, z]) => [-y, x, z]),
    i0 = Math.floor(Math.min(...meets(Q.flat()).map((m) => Math.min(m.a, m.b)))) - 6,
    X = Q.slice(Math.max(0, i0)),
    P = X.flatMap((p) => [p[0] - X[0][0], p[1] - X[0][1], p[2]]);
  out.bowline = P;
  console.log(
    'bowline',
    'n',
    X.length,
    'from',
    Q[0].map((v) => +v.toFixed(1)),
    'width',
    Math.max(...P.filter((_, i) => i % 3 === 0)).toFixed(1),
    'height',
    Math.min(...P.filter((_, i) => i % 3 === 1)).toFixed(1),
    Math.max(...P.filter((_, i) => i % 3 === 1)).toFixed(1),
    name(P),
    'closest',
    gap(P, 0.8).toFixed(3),
  );
}
writeFileSync(
  'src/rope/tight.js',
  '// Made by tools/build_tight.mjs. Points (x, y, z) along the rope; every knot starts at x = 0 and leaves to the right.\n' +
    Object.entries(out)
      .map(([k, P]) => `export const ${k} = [${P.map((v) => +v.toFixed(2)).join(',')}];`)
      .join('\n') +
    '\n',
);
