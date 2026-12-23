// Does the rope ever jump? A real mouse throws every stop's rope about, lets go, and the furthest any point moves between two drawn frames is logged (1 = half the rope's thickness).
// node tools/jump.mjs [ids] [url]      needs `npm run preview`
import { as, LESS } from './version.mjs';
import { chromium } from 'playwright-core';
const [, , ids = 'taut,stop,grip,slip,hold', url = 'http://127.0.0.1:4332/#debug'] = process.argv;
let bad = 0;
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
await Promise.all(
  ids.split(',').map(async (id) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...LESS }),
      p = await c.newPage();
    await p.goto(url);
    await p.waitForFunction(() => window.__taut);
    await p.evaluate((id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      window.__taut.lenis.scrollTo(r.top + scrollY + 0.75 * Math.max(0, r.height - innerHeight), {
        immediate: true,
        force: true,
      });
    }, id);
    await p.waitForTimeout(2500);
    await p.evaluate((id) => {
      const s = window.__taut.stops.find((q) => q.id === id);
      window.__far = { drag: 0, after: 0, on: 'drag' };
      let was = null,
        t0 = performance.now();
      (function look() {
        const x = s.line.x,
          n = s.line.n,
          t = performance.now();
        if (was && was.length === x.length) {
          let m = 0;
          for (let i = 0; i < 3 * n; i += 3)
            m = Math.max(m, Math.hypot(x[i] - was[i], x[i + 1] - was[i + 1], x[i + 2] - was[i + 2]));
          const v = m / Math.max(1, (t - t0) / (1000 / 60));
          if (v > window.__far[window.__far.on]) window.__far[window.__far.on] = v;
        }
        was = Float64Array.from(x);
        t0 = t;
        requestAnimationFrame(look);
      })();
    }, id);
    const at = await p.evaluate((id) => {
      const r = document.querySelector(`#${id} .ring`).getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, id);
    let q = 7;
    const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 2; k++) {
      await p.evaluate(() => {
        window.__far.on = 'drag';
      });
      await p.mouse.move(...at);
      await p.mouse.down();
      for (let i = 0; i < 40; i++) {
        await p.mouse.move(60 + rnd() * 1320, 60 + rnd() * 780, { steps: 3 });
        await p.waitForTimeout(16);
      }
      await p.mouse.up();
      await p.evaluate(() => {
        window.__far.on = 'after';
      });
      await p.waitForTimeout(4500);
    }
    const r = await p.evaluate((id) => {
      const s = window.__taut.stops.find((q) => q.id === id);
      return {
        drag: +window.__far.drag.toFixed(2),
        after: +window.__far.after.toFixed(2),
        closest: +s.line.R.min.toFixed(3),
        out: s.out,
      };
    }, id);
    if (r.after > 4 || r.drag > 6) bad++;
    console.log(id.padEnd(6), JSON.stringify(r));
    await c.close();
  }),
);
await b.close();
console.log(bad ? `${bad} jump` : 'no jumps');
