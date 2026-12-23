// Lighthouse on the production build. node tools/lh.mjs <calm|full> <mobile|desktop> [runs]     needs the preview on 4332. Says which version it really measured.
// Full is what everyone gets. Calm is a choice from an earlier visit, so it is made first, in a browser that Lighthouse then uses without clearing it.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';
const [, , mode = 'full', form = 'mobile', runs = 2] = process.argv,
  url = 'http://127.0.0.1:4332/',
  gpu = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--force-prefers-reduced-motion'];
mkdirSync('shots/lh', { recursive: true });
// not spawnSync: the browser driven from here has to be answered while Lighthouse works in it
const run = (line) => new Promise((done) => spawn(line, { shell: true, stdio: 'ignore' }).on('close', done));
for (let i = 1; i <= +runs; i++) {
  const out = `shots/lh/${mode}_${form}_${i}.json`;
  rmSync(out, { force: true });
  const base = `npx --offline lighthouse ${url} --quiet --output=json --output-path=${out} ${form === 'desktop' ? '--preset=desktop' : ''}`;
  let seen = 'full';
  if (mode === 'calm') {
    const dir = mkdtempSync(join(tmpdir(), 'taut-lh-')),
      port = 9300 + Math.floor(Math.random() * 500),
      c = await chromium.launchPersistentContext(dir, {
        channel: 'chrome',
        headless: true,
        args: [...gpu, `--remote-debugging-port=${port}`],
      }),
      p = c.pages()[0] || (await c.newPage());
    await p.goto(url);
    await p.evaluate(() => localStorage.setItem('taut-motion', 'calm'));
    await p.reload();
    seen = await p.evaluate(() => document.documentElement.dataset.motion);
    await p.goto('about:blank');
    await run(`${base} --port=${port} --disable-storage-reset`);
    await c.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } else await run(`${base} --chrome-flags="--headless=new ${gpu.join(' ')}"`);
  if (!existsSync(out)) {
    console.log('no report');
    continue;
  }
  const r = JSON.parse(readFileSync(out)),
    c = r.categories,
    a = r.audits,
    n = (k) => a[k]?.displayValue;
  console.log(
    mode,
    `(opened ${seen})`,
    form,
    i,
    'v' + r.lighthouseVersion,
    Object.values(c)
      .map((q) => `${q.id} ${Math.round(q.score * 100)}`)
      .join(', '),
    '| LCP',
    n('largest-contentful-paint'),
    'FCP',
    n('first-contentful-paint'),
    'TBT',
    n('total-blocking-time'),
    'CLS',
    n('cumulative-layout-shift'),
    'SI',
    n('speed-index'),
    r.runWarnings.length ? r.runWarnings : '',
    '| failing:',
    Object.values(a)
      .filter((q) => q.score !== null && q.score < 0.9 && q.scoreDisplayMode !== 'informative')
      .map((q) => q.id + ' ' + (q.displayValue || ''))
      .join('; '),
  );
}
