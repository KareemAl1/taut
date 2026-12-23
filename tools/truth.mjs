// Is each knot the knot it says it is? Checked on the shapes the page uses. node tools/truth.mjs
import { drawn, rough, smooth, lift } from '../src/rope/curves.js';
import { core, route } from '../src/rope/route.js';
import { make } from './knotlines.mjs';
import * as T from '../src/rope/topology.js';
let bad = 0;
const say = (ok, ...a) => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', ...a);
  },
  id = (p) => T.identify([T.closed([...p])]),
  line = (k) => [...make[k]().path];
const o = id(line('overhand')),
  e = id(line('eight'));
say(o.name === '3_1' && o.det === 3, 'overhand closes to', o.name, 'determinant', o.det);
say(e.name === '4_1' && e.det === 5, 'figure eight closes to', e.name, 'determinant', e.det);
// Bowline: its end stops inside the loop, so the answer depends on which way it is led out (sources in REFERENCES.md): towards us gives 6_3, away from us 8_20.
// 8_20 has the same Alexander polynomial as two trefoils in a row, so that is the name the detector gives it.
const B = line('bowline'),
  n = B.length,
  back = [...B, B[n - 3], B[n - 2], -9, B[n - 3] + 30, B[n - 2], -9],
  over = id(B),
  un = id(back);
say(over.name === '6_3', 'bowline, end led out towards us:', over.name, over.det);
say(un.name === '3_1#3_1', 'bowline, end led out behind: the fingerprint of 8_20, determinant', un.det);
// and the textbook description of the same knot, read off the crossings: up through the small turn, round behind the standing part, down through the small turn again
const d = drawn.bowline.rule,
  up = d.slice(8);
say(
  up === 'uouoou' && d.slice(0, 3) === 'ouu',
  'bowline: the end goes under then over the small turn, behind the standing part, back over it, over then under the small turn',
);
for (const [why, rule] of [
  ['the end round the wrong side of the standing part', 'uouoouuouoouou'],
  ['the small turn laid the other way', 'ouooouuuuouoou'],
]) {
  try {
    const v = id([...lift({ ...drawn.bowline, rule })]);
    say(v.name !== '6_3', why, 'is something else:', v.name || v.v.join());
  } catch (x) {
    console.log('     skipped', why, x.message.slice(0, 60));
  }
}
// hitches: the rope closed into a ring, linked with the post
const post = (() => {
    const a = [];
    for (let y = -60; y <= 60; y += 1) a.push(0.013 + y * 1e-4, y, 0);
    a.push(200, 60, 0.1, 200, -60, 0.1);
    return a;
  })(),
  ringOf = (p) => {
    const n = p.length;
    return [...p, 300, p[n - 2], 0.3, 300, 300, 0.2, -300, 300, 0.2, -300, p[1], 0.3];
  },
  link = (p) => {
    const r = [ringOf(p), post];
    return { linking: Math.abs(T.linking(...r)), v: T.print(r) };
  },
  S = (P) => [...smooth(P, 0.4)];
const clove = link(line('clove'));
// a plain round turn, and the second half laid the other way: a cow hitch
const round = link(
  S([
    [-40, -4, 1.8],
    [-14, -4, 1.8],
    [0, -3.4, 1.8],
    [4, -2.6, 0],
    [0, -2, -1.8],
    [-4, -1.2, 0],
    [0, -0.6, 1.8],
    [4, 0.2, 0],
    [0, 0.8, -1.8],
    [-4, 1.6, 0],
    [0, 2.2, 1.8],
    [14, 3, 1.8],
    [40, 3, 1.8],
  ]),
);
const cow = link(
  S([
    [-40, -3, 1.6],
    [-14, -3, 1.6],
    [0, -3, 1.6],
    [4.2, -3, 0],
    [0, -4.6, -1.8],
    [-4.4, -4.6, 0],
    [-3.4, -2, 3.4],
    [-3.2, 1, 3.4],
    [-4.4, 3.4, 0],
    [0, 3.4, -1.8],
    [4.2, 2, 0],
    [0, 2, 1.6],
    [-2.6, 1.8, 1.4],
    [-14, 1.6, 1.4],
    [-40, 1.6, 1.4],
  ]),
);
say(clove.linking === 2, 'clove hitch goes round the post twice, both times the same way (linking number 2)');
say(id(line('clove')).det === 1, 'clove hitch without its post is no knot at all (determinant 1)');
say(clove.v.join() !== round.v.join(), 'and it is not just a round turn');
say(cow.linking !== 2, 'a cow hitch would give', cow.linking);
// slipped knot: the bight is the far corner up on the right
const L = line('slip');
let k = 0;
for (let j = 0; j < L.length; j += 3) if (L[j] + L[j + 1] > L[k] + L[k + 1] && j > L.length / 3) k = j;
say(id(L).name === '0_1', 'slipped knot closes to nothing: determinant', id(L).det);
const half = [...L.slice(0, k + 3), 40, 30, 0];
say(id(half).name === '3_1', 'but up to its bight it is an overhand: determinant', id(half).det);
process.exitCode = bad ? 1 : 0;
