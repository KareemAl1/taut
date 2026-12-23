// How the page runs when the browser draws without the graphics card (Chrome with "Use graphics acceleration" turned off). The processor then draws everything.
// node tools/nocard.mjs [w,h,dpr] [scroll,drag] [card|nocard] [url]
import { LESS } from './version.mjs';
import { chromium } from 'playwright-core';
const [, , size = '1920,911,1', what = 'scroll,drag', card = 'nocard', url = 'http://127.0.0.1:4332/#debug'] =
    process.argv,
  [w, h, d] = size.split(',').map(Number);
export const NOCARD = [
    '--use-gl=angle',
    '--use-angle=d3d11-warp-webgl',
    '--disable-gpu-compositing',
    '--disable-gpu-rasterization',
    '--mute-audio',
  ],
  CARD = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--mute-audio'];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: card === 'card' ? CARD : NOCARD });
const meter = () => {
  window.__gaps = [];
  let last = 0;
  const f = (t) => {
    if (last) window.__gaps.push(t - last);
    last = t;
    window.__meter = requestAnimationFrame(f);
  };
  window.__meter = requestAnimationFrame(f);
};
const read = (p) =>
  p.evaluate(() => {
    cancelAnimationFrame(window.__meter);
    const g = window.__gaps.slice(2),
      s = [...g].sort((a, b) => a - b),
      q = (f) => +s[Math.min(s.length - 1, Math.floor(f * s.length))].toFixed(1),
      T = window.__taut;
    return {
      fps: +((1000 * g.length) / g.reduce((a, b) => a + b, 0)).toFixed(1),
      typical: q(0.5),
      slow5: q(0.95),
      worst: q(1),
      over25: g.filter((v) => v > 25).length,
      of: g.length,
      level: T.keep.level,
      plain: T.keep.plain,
      ratio: +T.S.ratio.toFixed(3),
    };
  });
for (const job of what.split(',')) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d || 1, ...LESS }),
    p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(url + (process.env.Q || ''));
  await p.waitForFunction(() => window.__taut, null, { timeout: 60000 });
  await p.waitForTimeout(3500);
  if (job === 'scroll') {
    console.log(
      await p.evaluate(() => {
        const g = window.__taut.S.gl.getContext(),
          e = g.getExtension('WEBGL_debug_renderer_info');
        return g.getParameter(e.UNMASKED_RENDERER_WEBGL);
      }),
    );
    await p.mouse.move(w * 0.6, h * 0.5);
    await p.evaluate(meter);
    let last = -1,
      y = 0;
    for (let i = 0; i < 400; i++) {
      await p.mouse.wheel(0, 110);
      await p.waitForTimeout(60);
      if (i % 10 === 9) {
        y = await p.evaluate(() => scrollY);
        if (y === last) break;
        last = y;
      }
    }
    console.log(size, card, 'scroll', JSON.stringify(await read(p)));
  }
  if (job === 'drag')
    for (const id of ['taut', 'stop', 'grip', 'slip', 'hold', 'yours']) {
      await p.evaluate((id) => {
        const r = document.getElementById(id).getBoundingClientRect(),
          y = Math.round(r.top + scrollY + (id === 'taut' ? 0 : 0.75) * (r.height - innerHeight));
        window.__taut.lenis.scrollTo(y, { immediate: true, force: true });
      }, id);
      await p.waitForTimeout(2500);
      const at = await p.evaluate((id) => {
        const { stops, V } = window.__taut,
          s = stops.find((q) => q.id === id),
          k = s.end ? s.end() : s.knob();
        return [k[0] * V.unit * s.z + V.w / 2, s.pg.top + V.h / 2 - k[1] * V.unit * s.z];
      }, id);
      await p.mouse.move(...at);
      await p.mouse.down();
      await p.evaluate(meter);
      for (let i = 0; i < 150; i++) {
        const a = i / 14;
        await p.mouse.move(
          Math.max(5, Math.min(w - 5, at[0] - 160 * Math.sin(a))),
          Math.max(5, Math.min(h - 5, at[1] - 130 + 130 * Math.cos(a * 1.3))),
        );
        await p.waitForTimeout(12);
      }
      const r = await read(p);
      await p.mouse.up();
      console.log(size, card, 'drag', id, JSON.stringify(r));
    }
  await c.close();
}
await b.close();
