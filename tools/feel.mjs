// The browser half of the rope gate, on the bare prototype: real mouse, violent drags, a frozen tab, frame times with the processor slowed 4 times. node tools/feel.mjs [knots] [cpu]
import { chromium } from 'playwright-core';
const ks = (process.argv[2] || 'overhand,eight,clove,bowline,slip,free').split(','),
  cpu = +(process.argv[3] || 4),
  pct = (a, f) => [...a].sort((x, y) => x - y)[Math.floor(a.length * f)];
let seed = 5;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
});
for (const k of ks) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }),
    c = await p.context().newCDPSession(p),
    errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:4331/proto.html?knot=${k}`);
  await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const reset = () =>
      p.evaluate(() => {
        stat.frames.length = stat.work.length = stat.drawn = stat.big = 0;
        P.R.R.min = 9;
      }),
    read = () =>
      p.evaluate(() => ({
        f: stat.frames.slice(2),
        w: stat.work.slice(2),
        drawn: stat.drawn,
        big: stat.big,
        min: P.R.R.min,
        rev: P.R.R.reverts,
        name: P.name(),
        moved: P.R.moved * 120,
        awake: P.R.awake > 0,
        off: P.R.off,
        tight: P.R.tight,
      }));
  const row = (n, r) =>
    console.log(
      k.padEnd(9),
      n.padEnd(9),
      `fps ${(1000 / (r.f.reduce((a, v) => a + v, 0) / r.f.length)).toFixed(1)}`,
      `frame p95 ${pct(r.f, 0.95).toFixed(1)} worst ${Math.max(...r.f).toFixed(1)}`,
      `work mean ${(r.w.reduce((a, v) => a + v, 0) / r.w.length).toFixed(1)} p95 ${pct(r.w, 0.95).toFixed(1)} ms`,
      `closest ${r.min.toFixed(3)}`,
      `undone ${r.rev}`,
      r.name,
      `tight ${r.tight.toFixed(2)}`,
      `biggest move in a frame ${r.big.toFixed(2)}`,
    );
  await p.waitForTimeout(700);
  await reset();
  await p.waitForTimeout(k === 'free' ? 300 : 2500);
  row('tying', await read());
  const spot = () =>
    p.evaluate(() => {
      const { R, S } = P,
        i = R instanceof Object && R.way ? R.n - 2 : Math.floor(R.n * 0.5),
        x = R.x;
      let j = i;
      for (let q = 0; q < R.n; q++) {
        const u = (i + q * 7) % R.n,
          px = (x[3 * u] - S.x) * S.unit + innerWidth / 2,
          py = innerHeight / 2 - (x[3 * u + 1] - S.y) * S.unit;
        if (px > 40 && px < innerWidth - 40 && py > 40 && py < innerHeight - 40) {
          j = u;
          break;
        }
      }
      return [(x[3 * j] - S.x) * S.unit + innerWidth / 2, innerHeight / 2 - (x[3 * j + 1] - S.y) * S.unit];
    });
  let [x, y] = await spot();
  await reset();
  await p.mouse.move(x, y);
  await p.mouse.down();
  for (let i = 0; i < 30; i++) {
    await p.mouse.move(x + i * 6, y + i * 9);
    await p.waitForTimeout(16);
  }
  await p.waitForTimeout(500);
  row('pulling', await read());
  await p.screenshot({ path: `shots/g_${k}.png` });
  await p.mouse.up();
  await p.waitForTimeout(1600);
  let r = await read();
  console.log(k.padEnd(9), 'let go   ', 'off by', r.off.toFixed(2), 'moving', r.moved.toFixed(2), r.name);
  await reset();
  for (let g = 0; g < 4; g++) {
    [x, y] = await spot();
    await p.mouse.move(x, y);
    await p.mouse.down();
    for (let i = 0; i < 14; i++) {
      await p.mouse.move(rnd() * 1440, rnd() * 900);
      await p.waitForTimeout(50);
    }
    await p.mouse.up();
    await p.waitForTimeout(60);
  }
  row('violent', await read());
  // a tab in the background: frozen for a second and a half with the rope still flying
  await c.send('Page.setWebLifecycleState', { state: 'frozen' }).catch(() => {});
  await new Promise((f) => setTimeout(f, 1500));
  await c.send('Page.setWebLifecycleState', { state: 'active' });
  await p.waitForTimeout(3500);
  r = await read();
  row('back', r);
  await reset();
  await p.waitForTimeout(1000);
  r = await read();
  console.log(
    k.padEnd(9),
    'at rest  ',
    'frames drawn in the last second',
    r.drawn,
    'off by',
    r.off.toFixed(2),
    r.name,
    errs.join(' ') || 'no errors',
  );
  await p.close();
}
await b.close();
