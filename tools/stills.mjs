// Stills for browsers without WebGL and the picture a pasted link shows, taken from the page itself. node tools/stills.mjs [url]   -> public/still/*.webp, public/share.jpg
import { as, LESS } from './version.mjs';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const url = process.argv[2] || 'http://127.0.0.1:4332/#debug';
mkdirSync('public/still', { recursive: true });
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
const jobs = [];
for (const [shape, w, h, dpr] of [
  ['wide', 1600, 1000, 1.5],
  ['tall', 390, 844, 2],
])
  for (const id of ['taut', 'stop', 'grip', 'slip', 'hold', 'yours', 'end']) jobs.push([shape, w, h, dpr, id]);
const one = async ([shape, w, h, dpr, id]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, ...LESS }),
    p = (await as(c, 'calm'), await c.newPage());
  await p.goto(url);
  await p.waitForFunction(() => window.__taut);
  await p.evaluate((id) => {
    const e = document.getElementById(id);
    scrollTo(0, e.getBoundingClientRect().top + scrollY);
  }, id);
  await p.waitForTimeout(900);
  if (['grip', 'stop'].includes(id)) {
    await p.evaluate((id) => document.querySelector(`#${id} [data-act]`).click(), id);
    await p.waitForTimeout(3000);
  }
  if (id === 'yours') {
    const P = await p.evaluate(() => {
      const { stops, V } = window.__taut,
        s = stops[5],
        o = [];
      for (let i = 0; i < s.trace.length; i += 9)
        o.push([s.trace[i] * V.unit + V.w / 2, V.h / 2 - s.trace[i + 1] * V.unit]);
      return o;
    });
    await p.mouse.move(...P[0]);
    await p.mouse.down();
    for (const q of P) await p.mouse.move(...q);
    await p.mouse.up();
    await p.waitForTimeout(4000);
  }
  await p.addStyleTag({ content: '.note, .switches, .ring, .strip a, .end__text { visibility: hidden !important; }' });
  const box = await p.evaluate((id) => {
    const n = document.querySelector(`#${id} .note`),
      r = document.querySelector('#end .strip').getBoundingClientRect();
    return id === 'end'
      ? [r.top, r.height]
      : innerWidth > innerHeight
        ? [0, innerHeight]
        : [0, n.getBoundingClientRect().top];
  }, id);
  const f = `shots/still-${id}-${shape}.png`;
  await p.screenshot({ path: f, clip: { x: 0, y: Math.max(0, box[0]), width: w, height: Math.min(box[1], h) } });
  await c.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-quality', '78', `public/still/${id}-${shape}.webp`]);
  rmSync(f);
  return [id, shape, Math.round(Math.min(box[1], h) * dpr)];
};
const out = [];
const run = async () => {
  while (jobs.length) out.push(await one(jobs.shift()));
};
await Promise.all([1, 2, 3, 4].map(run));
{
  const c = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, ...LESS }),
    p = (await as(c, 'calm'), await c.newPage());
  await p.goto(url);
  await p.waitForFunction(() => window.__taut);
  await p.waitForTimeout(3000);
  await p.addStyleTag({ content: '.note, .switches, .ring { visibility: hidden !important; }' });
  await p.screenshot({ path: 'shots/share.png' });
  execFileSync(
    'ffmpeg',
    '-y -loglevel error -i shots/share.png -vf scale=1200:630:flags=lanczos -q:v 3 public/share.jpg'.split(' '),
  );
}
await b.close();
writeFileSync('src/stills.json', JSON.stringify(Object.fromEntries(out.map(([i, s, h]) => [`${i}-${s}`, h]))));
console.log(out.map((o) => o.join(' ')).join(', '));
