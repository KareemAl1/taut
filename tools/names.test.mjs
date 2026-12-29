// Every knot of up to seven crossings, tied by hand the way a visitor does it, and what the page calls it. tools/ties.json holds where the end was led.
import { readFileSync } from 'node:fs';
import { Free } from '../src/rope/free.js';
import { identify, closed } from '../src/rope/topology.js';
import { named } from '../src/rope/names.js';
const ties = JSON.parse(readFileSync(new URL('./ties.json', import.meta.url))),
  words = {
    '3_1': 'OVERHAND',
    '4_1': 'EIGHT',
    '5_1': 'DOUBLE',
    '6_1': 'STEVEDORE',
    '7_1': 'TRIPLE',
    '3_1#3_1': 'TWICE',
    '3_1#4_1': 'BOTH',
  };
let bad = 0;
const say = (ok, ...a) => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', ...a);
};
say(Object.keys(ties).length === 16, Object.keys(ties).length, 'knots to tie');
for (const [knot, way] of Object.entries(ties)) {
  const from = [];
  for (let x = -40; x <= -14; x += 0.25) from.push(x, 4, 0);
  const F = new Free(from, { long: 190 });
  for (const p of way) for (let i = 0; i < 4; i++) F.lead(...p);
  F.rest();
  const is = identify([closed([...F.path])]).name,
    [word, rest] = named(is, F.count) || [];
  say(
    is === knot && word === (words[knot] || 'LISTED'),
    knot,
    'tied as',
    is,
    'with',
    F.count,
    'crossings:',
    word,
    rest,
  );
}
say(named('5_2', 5)[1].startsWith('the second 5-crossing knot'), 'the table is read the right way round');
// a knot of eight crossings can have the same numbers as two overhands (8_20) or an overhand and an eight (8_21)
say(!named('3_1#3_1', 8) && !named('3_1#4_1', 8) && !named('7_1', 9), 'no guess from eight crossings on');
say(!named(null, 5) && !named('0_1', 5), 'no name for no knot');
process.exitCode = bad ? 1 : 0;
console.log(bad ? bad + ' wrong' : 'every knot gets its name');
