// The rope gate on the finished page: every stop's own rope, at every screen shape, pulled, thrown about and scrolled back, faster than real time.
// "pose" is the finished knot as it is first drawn when a link or a reload lands straight on it.
// Logs the smallest distance between two parts of the rope (2 = just touching), and checks the knot is still the same knot afterwards.
// "bad" is a changed knot or anything under 1.75, the squash at which the rope itself refuses to be hauled any tighter.
// node tools/stress.mjs [ids] [sizes] [seeds]      needs the dev server (npm run dev)
import { as, LESS } from './version.mjs';
import { chromium } from 'playwright-core';
const [
  ,
  ,
  ids = 'taut,stop,grip,slip,hold',
  sizes = '1440x900,1024x768,768x1024,390x844,320x640,2560x1440,1280x620,844x390,390x664,700x900,1000x1100',
  seeds = 2,
] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11'] }),
  out = [],
  jobs = sizes.split(',').map((q) => q.split('x').map(Number));
let bad = 0;
const work = async () => {
  for (let j; (j = jobs.shift());) {
    const [w, h] = j,
      c = await b.newContext({ viewport: { width: w, height: h }, ...LESS }),
      p = (await as(c, 'calm'), await c.newPage());
    await p.goto('http://127.0.0.1:4331/#debug');
    await p.waitForFunction(() => window.__taut);
    await p.waitForTimeout(500);
    for (const id of ids.split(','))
      for (const kind of ['pose', 'tie', 'early', 'press', 'throw', 'back'])
        for (let seed = 1; seed <= (kind === 'throw' ? +seeds : 1); seed++) {
          const r = await p
            .evaluate(
              async ([id, kind, seed]) => {
                const T = await import('/src/rope/topology.js'),
                  { meets } = await import('/src/rope/diagram.js'),
                  s = window.__taut.stops.find((q) => q.id === id),
                  hx = s.hw,
                  hy = s.hh;
                let q = seed * 7919 + 13;
                const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647,
                  t0 = performance.now();
                const name = () => {
                    try {
                      return T.identify([T.closed([...s.line.x])]).name;
                    } catch (e) {
                      return 'open';
                    }
                  },
                  reset = () => {
                    s.locked = s.held = false;
                    s.out = false;
                    s.fit(window.__taut.V);
                    s.tie(1, true);
                  };
                reset();
                const L = s.line;
                const run = (sec, f) => {
                  for (let i = 0; i < sec * 60; i++) {
                    f?.(i / 60);
                    s.update(1 / 60);
                    let k = 0;
                    for (const v of L.x) if (!Number.isFinite(v)) k++;
                    if (k) throw Error('blown up');
                  }
                };
                run(0.3);
                L.R.min = 9;
                s.force = -1;
                let L2;
                const was = name(),
                  log = {},
                  no = L.R.reverts,
                  re = L.rewound;
                if (kind === 'pose') {
                  s.fit(window.__taut.V);
                  s.tie(1, true);
                  L2 = s.line;
                  L2.R.look(4);
                  const d = L2.R.touch(false);
                  return { was, now: name(), min: +d.toFixed(3) };
                }
                if (kind === 'tie') {
                  s.tie(0, true);
                  L.R.min = 9;
                  let at = 0,
                    low = 9;
                  for (const to of [1, 0.2, 1]) {
                    s.tie(to);
                    run(3, () => {
                      if (L.R.low < low) {
                        low = L.R.low;
                        at = L.at / L.len;
                      }
                    });
                  }
                  log.lowAt = +at.toFixed(2);
                  log.short = +(L.len - L.at).toFixed(1);
                }
                if (kind === 'early') {
                  s.tie(0, true);
                  L.R.min = 9;
                  run(0.35, () => s.tie(0.6));
                  s.press();
                  run(5, () => s.tie(0.6));
                  log.tight = +L.tight.toFixed(2);
                  log.out = !!s.out;
                  if (s.locked) s.press();
                  run(4, () => s.tie(0.6));
                }
                if (kind === 'press') {
                  s.press();
                  run(3);
                  log.tight = +L.tight.toFixed(2);
                  log.minTight = +L.R.min.toFixed(3);
                  log.mid = name();
                  s.press();
                  run(4);
                }
                if (kind === 'throw')
                  for (let k = 0; k < 6; k++) {
                    let i = 0,
                      z = 0;
                    do {
                      i = 2 + Math.floor(rnd() * (L.n - 4));
                      z++;
                    } while (z < 200 && (Math.abs(L.x[3 * i]) > hx || Math.abs(L.x[3 * i + 1]) > hy));
                    s.grab({ u: i, z: L.x[3 * i + 2] }, L.x[3 * i], L.x[3 * i + 1]);
                    let x = L.x[3 * i],
                      y = L.x[3 * i + 1],
                      gx = x,
                      gy = y;
                    const v = 60 + rnd() * 160;
                    run(1.2, () => {
                      if (rnd() < 0.12) {
                        gx = (rnd() * 2 - 1) * hx;
                        gy = (rnd() * 2 - 1) * hy;
                      }
                      const d = Math.hypot(gx - x, gy - y) || 1,
                        m = Math.min(d, v / 60);
                      x += ((gx - x) / d) * m;
                      y += ((gy - y) / d) * m;
                      s.drag(x, y);
                    });
                    s.drop();
                    run(0.4);
                  }
                if (kind === 'throw') {
                  if (s.locked) s.press();
                  run(5);
                }
                if (kind === 'back') {
                  s.press();
                  run(1.4);
                  s.tie(0.35);
                  run(3);
                  s.tie(1);
                  run(4);
                }
                return {
                  was,
                  now: name(),
                  min: +L.R.min.toFixed(3),
                  undone: L.R.reverts - no,
                  rewound: L.rewound - re,
                  off: +L.off.toFixed(2),
                  tied: L.tied,
                  ...log,
                  ms: Math.round(performance.now() - t0),
                };
              },
              [id, kind, seed],
            )
            .catch((e) => ({ min: 0, err: e.message.slice(0, 200) }));
          const poor = r.err || r.min < 1.75 || (r.now !== r.was && !(id === 'slip'));
          if (poor) bad++;
          out.push(
            `${poor ? 'BAD ' : 'ok  '} ${`${w}x${h}`.padEnd(10)} ${id.padEnd(5)} ${(kind + (kind === 'throw' ? seed : '')).padEnd(7)} ${JSON.stringify(r)}`,
          );
        }
    await c.close();
  }
};
await Promise.all([1, 2, 3, 4].map(work));
console.log(out.sort().join('\n'));
console.log(bad ? `${bad} bad` : 'all clear');
await b.close();
