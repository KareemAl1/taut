// The portfolio loop and the hero still, filmed from the page itself. The page's clock is stepped one 60th of a second at a time and a real mouse does the pulling,
// so nothing is faked and nothing stutters. The pointer is drawn on top for the film, because a screen capture does not include it.
// node tools/record.mjs [loop|still|all] [url]   -> portfolio/
import { as, LESS } from './version.mjs';
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const [, , what = 'all', url = 'http://127.0.0.1:4332/#debug'] = process.argv;
mkdirSync('portfolio', { recursive: true });
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
});
const open = async (w, h, dpr) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, ...LESS }),
    p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript(() => {
    let now = 0,
      live = true,
      q = [];
    const raf = window.requestAnimationFrame.bind(window),
      real = performance.now.bind(performance);
    let gap = 0;
    performance.now = () => (live ? real() - gap : now);
    Date.now = ((d) => () => (live ? d() : Math.round(now + 1.7e12)))(Date.now.bind(Date));
    window.requestAnimationFrame = (f) => (live ? raf((t) => (live ? f(performance.now()) : q.push(f))) : q.push(f));
    window.__hold = () => {
      now = performance.now();
      live = false;
    };
    window.__step = (ms = 1000 / 60) => {
      now += ms;
      const a = q;
      q = [];
      a.forEach((f) => f(now));
    };
  });
  await p.goto(url);
  await p.waitForFunction(() => window.__taut);
  return p;
};
if (what !== 'loop') {
  const p = await open(1600, 1000, 1.5);
  await p.waitForTimeout(3600);
  await p.evaluate(() => document.querySelector('#taut [data-act]').click());
  await p.waitForTimeout(3500);
  await p.screenshot({ path: 'portfolio/taut-tight.png' });
  await p.evaluate(() => document.querySelector('#taut [data-act]').click());
  await p.waitForTimeout(6500);
  await p.screenshot({ path: 'portfolio/taut-hero.png' });
  await p.context().close();
  console.log('stills done');
}
if (what !== 'still') {
  const p = await open(1440, 900, 1);
  await p.waitForTimeout(9000);
  await p.evaluate(() => {
    const s = document.createElement('div');
    s.id = 'cursor';
    s.innerHTML =
      '<svg width="34" height="34" viewBox="0 0 34 34"><path d="M6 3v24l6.6-6 4 9.4 5-2.1-4-9.2h9z" fill="#F4EFE4" stroke="#0A1330" stroke-width="2.4" stroke-linejoin="round"/></svg>';
    s.style.cssText = 'position:fixed;left:-6px;top:-3px;z-index:99;pointer-events:none';
    document.body.append(s);
    addEventListener(
      'pointermove',
      (e) => {
        s.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
      },
      true,
    );
  });
  const ring = () =>
    p.evaluate(() => {
      const r = document.querySelector('#taut .ring').getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    });
  const F = 60,
    [rx, ry] = await ring(),
    home = [rx + 95, ry + 215],
    ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t)),
    mix = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t],
    far = [rx + 200, Math.min(872, ry + 410)];
  // where the hand is, second by second: over to the ring, take hold, haul, keep hold, let go
  const haul = [
    [0.35, home, home],
    [0.75, home, [rx, ry]],
    [0.15, [rx, ry], [rx, ry], 'down'],
    [1.35, [rx, ry], far],
    [0.9, far, far],
    [0.5, far, far, 'up'],
    [1.9, far, home],
  ];
  // back to wherever the ring is by then, take hold, shake it loose with quick turns, let go, home again
  const shake = (at) => {
    const l = [at[0] - 120, at[1] + 10],
      r = [at[0] + 120, at[1] + 10];
    return [
      [0.45, home, at],
      [0.12, at, at, 'down'],
      [0.1, at, r],
      ...[0, 1, 2, 3, 4, 5].map((i) => (i % 2 ? [0.17, l, r] : [0.17, r, l])),
      [0.1, r, at],
      [0.1, at, at, 'up'],
      [0.8, at, home],
      [3.6, home, home],
    ];
  };
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(F),
      '-c:v',
      'mjpeg',
      '-i',
      '-',
      '-an',
      '-vf',
      'scale=1280:800:flags=lanczos',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '19',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      'portfolio/taut-loop.mp4',
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  await p.mouse.move(...home);
  await p.waitForTimeout(200);
  await p.evaluate(() => window.__hold());
  let n = 0;
  const film = async (beats) => {
      for (const [sec, a, c, press] of beats) {
        if (press) await p.mouse[press]();
        const k = Math.round(sec * F);
        for (let i = 1; i <= k; i++) {
          await p.mouse.move(...mix(a, c, ease(i / k)));
          await p.evaluate(() => window.__step());
          const f = await p.screenshot({ type: 'jpeg', quality: 95 });
          if (!ff.stdin.write(f)) await new Promise((r) => ff.stdin.once('drain', r));
          n++;
        }
      }
    },
    state = () =>
      p.evaluate(() => {
        const L = window.__taut.stops[0].line;
        return `tight ${L.tight.toFixed(2)}`;
      });
  await film(haul);
  console.log('hauled:', await state());
  await film(shake(await ring()));
  console.log('shaken:', await state());
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(n, 'frames,', (n / F).toFixed(1), 's');
  await p.context().close();
}
await b.close();
