// How sharp is the page on a 4K screen at 150%? Pictures at the screen's own pixels, cut out at 100%. node tools/sharp.mjs <tag> [w] [h] [dpr] [url]   -> shots/k/<tag>_*.png
import { as, LESS } from './version.mjs';
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('shots/k', { recursive: true });
const [, , tag = 'now', w = 2560, h = 1300, dpr = 1.5, url = 'http://127.0.0.1:4332/#debug'] = process.argv,
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
  });
const one = async (id) => {
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, ...LESS }),
    p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__taut);
  await p.evaluate((id) => {
    const r = document.getElementById(id).getBoundingClientRect(),
      y = Math.round(r.top + scrollY + (id === 'taut' ? 0 : 0.75) * Math.max(0, r.height - innerHeight)),
      l = window.__taut.lenis;
    l ? l.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
  }, id);
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `shots/k/${tag}_${id}.png` });
  const i = await p.evaluate(() => {
    const { S, V } = window.__taut,
      g = S.gl.getContext(),
      c = S.sun.shadow.camera,
      d = S.gl.getPixelRatio();
    return {
      canvas: [g.drawingBufferWidth, g.drawingBufferHeight],
      ratio: d,
      pxPerUnit: +(V.unit * d).toFixed(1),
      samples: g.getParameter(g.SAMPLES),
      shadow: S.sun.shadow.mapSize.x,
      shadowTexelInPx: [
        +(((c.right - c.left) / S.sun.shadow.mapSize.x) * V.unit * d).toFixed(2),
        +(((c.top - c.bottom) / S.sun.shadow.mapSize.y) * V.unit * d).toFixed(2),
      ],
    };
  });
  await c.close();
  return i;
};
const out = await Promise.all((process.env.IDS || 'taut,stop,hold').split(',').map(one));
console.log(tag, JSON.stringify(out[0]));
await b.close();
