// What a visit sounds like, for someone who cannot hear it: a click, a slow scroll through all stops, each rope pulled and let go. Written to shots/a/visit.wav with its loudness and a picture of its tones.
// node tools/listen.mjs [url]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { LESS } from './version.mjs';
const url = process.argv[2] || 'http://127.0.0.1:4332/#debug';
mkdirSync('shots/a', { recursive: true });
const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=document-user-activation-required'],
  }),
  c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...LESS }),
  p = await c.newPage();
await p.addInitScript(() => {
  const k = AudioNode.prototype.connect;
  window.__pcm = [];
  AudioNode.prototype.connect = function (d, ...a) {
    if (d instanceof AudioDestinationNode && !this.__tap) {
      const s = d.context.createScriptProcessor(4096, 1, 1);
      s.__tap = true;
      s.onaudioprocess = (e) => window.__pcm.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      k.call(this, s);
      k.call(s, d);
      window.__rate = d.context.sampleRate;
    }
    return k.call(this, d, ...a);
  };
});
await p.goto(url);
await p.waitForSelector('.gl');
await p.waitForTimeout(2500);
const marks = [],
  now = () => p.evaluate(() => (window.__pcm.length * 4096) / window.__rate),
  mark = async (n) => marks.push([+(await now()).toFixed(2), n]);
await p.mouse.click(1200, 820);
await mark('first click');
await p.waitForTimeout(3000);
const pull = async (id, dx, dy) => {
    const r = await p.locator(`#${id} .ring`).boundingBox(),
      x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    await mark(`${id}: pull`);
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, Math.min(890, y + dy), { steps: 45 });
    await p.waitForTimeout(900);
    await p.mouse.up();
    await mark(`${id}: let go`);
    await p.waitForTimeout(1500);
  },
  on = async (id) => {
    await mark(`scroll to ${id}`);
    for (let i = 0; i < 80; i++) {
      const at = await p.evaluate((id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return r.top + 0.7 * (r.height - innerHeight);
      }, id);
      if (at < 40) break;
      await p.mouse.wheel(0, 100);
      await p.waitForTimeout(70);
    }
    await p.waitForTimeout(1600);
  };
await pull('taut', 60, 300);
await on('stop');
await pull('stop', 0, 330);
await on('grip');
await pull('grip', 230, 40);
await on('slip');
await pull('slip', -60, -330);
await on('hold');
await mark('hold: push');
await p.locator('#hold [data-act]').click();
await p.waitForTimeout(3500);
await mark('end');
const [rate, pcm] = await p.evaluate(() => {
  const n = window.__pcm.length * 4096,
    f = new Int16Array(n);
  window.__pcm.forEach((q, i) =>
    q.forEach((v, j) => {
      f[i * 4096 + j] = Math.max(-1, Math.min(1, v)) * 32767;
    }),
  );
  const u = new Uint8Array(f.buffer);
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return [window.__rate, btoa(s)];
});
await b.close();
const d = Buffer.from(pcm, 'base64'),
  h = Buffer.alloc(44);
h.write('RIFF', 0);
h.writeUInt32LE(36 + d.length, 4);
h.write('WAVEfmt ', 8);
h.writeUInt32LE(16, 16);
h.writeUInt16LE(1, 20);
h.writeUInt16LE(1, 22);
h.writeUInt32LE(rate, 24);
h.writeUInt32LE(rate * 2, 28);
h.writeUInt16LE(2, 32);
h.writeUInt16LE(16, 34);
h.write('data', 36);
h.writeUInt32LE(d.length, 40);
writeFileSync('shots/a/visit.wav', Buffer.concat([h, d]));
const x = new Int16Array(d.buffer, d.byteOffset, d.length >> 1),
  db = (v) => (20 * Math.log10(v || 1e-5)).toFixed(0);
marks.forEach(([t, n], i) => {
  const a = Math.floor(t * rate),
    z = Math.floor((marks[i + 1]?.[0] ?? t) * rate);
  if (z <= a) return;
  let m = 0,
    q = 0;
  for (let k = a; k < z; k++) {
    const v = Math.abs(x[k] / 32768);
    if (v > m) m = v;
    q += v * v;
  }
  console.log(
    `${t.toFixed(1).padStart(6)}s ${n.padEnd(16)} peak ${db(m)} dB, average ${db(Math.sqrt(q / (z - a)))} dB`,
  );
});
const l = spawnSync(
  'ffmpeg',
  ['-hide_banner', '-i', 'shots/a/visit.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
  { encoding: 'utf8' },
).stderr;
console.log(l.slice(l.lastIndexOf('Summary')).replace(/\s+/g, ' '));
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  'shots/a/visit.wav',
  '-lavfi',
  'showspectrumpic=s=1500x520:scale=log:fscale=log:legend=1:drange=90',
  'shots/a/visit.png',
]);
