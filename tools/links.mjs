// Between the stops the rope is only a drawing, so nothing stops it from being drawn through itself. This looks for that: at every place on the page, how near do two
// parts of the rope come (2 is touching), and how tight is the tightest bend (under 1.6 the inside of the bend folds). node tools/links.mjs [w,h ...]     needs the preview on 4332, or URL_
import { chromium } from 'playwright-core';
import { LESS } from './version.mjs';
const sizes = process.argv.slice(2);
if (!sizes.length)
  sizes.push(
    '1920,1080',
    '1920,911',
    '1440,900',
    '2560,1300',
    '1280,720',
    '1024,768',
    '834,1112',
    '768,1024',
    '390,844',
    '360,640',
  );
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'],
});
let bad = 0;
for (const size of sizes) {
  const [w, h] = size.split(',').map(Number),
    p = await (await b.newContext({ viewport: { width: w, height: h }, ...LESS })).newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(process.env.URL_ || 'http://127.0.0.1:4332/#debug');
  await p.waitForFunction(() => window.__taut?.stops.every((s) => !s.stale));
  const rows = await p.evaluate(async () => {
    const { stops, links, V, lenis } = window.__taut,
      frame = () => new Promise((f) => requestAnimationFrame(f)),
      out = links.map((l) => ({ link: `${l.prev.id} to ${l.next.id}`, near: 9, at: 0, by: '', bend: 9, bendAt: 0 }));
    for (const [k, l] of links.entries())
      for (let q = -0.1; q < 1.35; q += 0.05) {
        const y = Math.round(l.next.pg.T - V.h * (1 - q));
        lenis.scrollTo(y, { immediate: true, force: true });
        for (let i = 0; i < 4; i++) await frame();
        for (const s of [l.prev, l.next]) if (s.pg.on) s.line.jump(s.line.tie);
        for (let i = 0; i < 3; i++) await frame();
        if (!l.group.visible) continue;
        const parts = [],
          add = (x, n, s, from, to, dy, step, o) => {
            for (let i = Math.ceil(from); i <= Math.floor(to); i += step)
              parts.push([x[3 * i] * s, x[3 * i + 1] * s + dy, x[3 * i + 2] * s, o, i, s]);
          },
          own = (s, o) =>
            s.pg.on &&
            s.span &&
            s.rope.visible &&
            add(s.line.x, s.line.n, s.z, s.span[0], s.span[1], -s.pg.top / V.unit, 2, o);
        own(l.prev, 0);
        const dy = l.group.position.y,
          u = l.rope.uniforms,
          m = Math.round(l.P.length / 3 - 1);
        const to = Math.round(m * Math.min(1, Math.max(0, (V.h - (l.next.pg.T - scrollY)) / (0.7 * V.h))));
        add(l.P, 0, 1, 0, to, dy, 1, 1);
        own(l.next, 2);
        void u;
        // along the whole rope, so neighbours can be left out; a rope that is not joined there is another rope
        let d = 0;
        parts.forEach((a, i) => {
          const c = parts[i - 1];
          if (c)
            d +=
              a[3] !== c[3] && !(a[3] === 1 ? l.joined.from : l.joined.to)
                ? 99
                : Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
          a.d = d;
        });
        const see = (a) => Math.abs(a[0]) < V.w / V.unit / 2 + 1 && Math.abs(a[1]) < V.h / V.unit / 2 + 1;
        for (const a of parts)
          if (a[3] === 1 && see(a))
            for (const c of parts) {
              if (Math.abs(a.d - c.d) < 4.5) continue;
              const e = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
              if (e < out[k].near)
                Object.assign(out[k], { near: +e.toFixed(2), at: y, by: ['stop above', 'itself', 'stop below'][c[3]] });
            }
        const L = parts.filter((a) => a[3] === 1 || (a[3] === 0 && l.joined.from) || (a[3] === 2 && l.joined.to));
        for (let i = 2; i < L.length - 2; i++) {
          if (L[i][3] !== 1 && L[i - 2][3] !== 1 && L[i + 2][3] !== 1) continue;
          if (!see(L[i])) continue;
          const [a, q0, c] = [L[i - 2], L[i], L[i + 2]],
            A = [0, 1, 2].map((v) => q0[v] - a[v]),
            C = [0, 1, 2].map((v) => c[v] - q0[v]),
            la = Math.hypot(...A),
            lc = Math.hypot(...C);
          if (la < 0.3 || lc < 0.3 || la > 3 || lc > 3) continue;
          const t = Math.acos(Math.min(1, A.reduce((s, v, n) => s + v * C[n], 0) / la / lc)),
            r = (la + lc) / 2 / (t || 1e-6);
          if (r < out[k].bend)
            Object.assign(out[k], {
              bend: +r.toFixed(2),
              bendAt: y,
              bendIn: q0[3],
              where: q0
                .slice(0, 3)
                .map((v) => v.toFixed(1))
                .join(' '),
              dy: dy.toFixed(1),
            });
        }
      }
    return out;
  });
  for (const r of rows) {
    const no = r.near < 1.95 || r.bend < 1.6;
    if (no) bad++;
    console.log(
      no ? 'FAIL' : 'ok  ',
      `${w}x${h}`,
      r.link.padEnd(13),
      `nearest ${r.near} (${r.by}, scroll ${r.at}), tightest bend ${r.bend} (scroll ${r.bendAt}, part ${r.bendIn}, ${r.where}, seam ${r.dy})`,
    );
  }
  await p.context().close();
}
await b.close();
process.exitCode = bad ? 1 : 0;
