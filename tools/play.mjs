// Uses the finished page the way a visitor would: real wheel, touch, mouse and key events. Positions are jumped to only to save time, never to prove that the page scrolls.
// node tools/play.mjs [jobs] [url]    needs `npm run preview` (the production build). The jobs that measure speed run alone, after the others.
// NOCARD=1 in front of it runs the same with Chrome drawing on the processor, as it does on a machine without hardware acceleration.
import { as, LESS } from './version.mjs';
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
mkdirSync('shots/p', { recursive: true });
const [, , only = '', url = 'http://127.0.0.1:4332/'] = process.argv,
  NOCARD = !!process.env.NOCARD,
  flags = [
    ...(NOCARD
      ? ['--use-gl=angle', '--use-angle=d3d11-warp-webgl', '--disable-gpu-compositing', '--disable-gpu-rasterization']
      : ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']),
    '--mute-audio',
    '--autoplay-policy=document-user-activation-required',
  ];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: flags }),
  err = [],
  M = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  // side by side with the card; one after the other without it, because pages drawn by one processor slow each other down
  each = async (list, f) => {
    if (!NOCARD) return Promise.all(list.map(f));
    const out = [];
    for (const [i, q] of list.entries()) out.push(await f(q, i));
    return out;
  },
  both = (f) => each(['full', 'calm'], f);
const open = async (w, h, mode = 'full', o = {}, init, ready = 'gl') => {
  const c = await b.newContext({ viewport: { width: w, height: h }, ...LESS, ...o }),
    p = (await as(c, mode), await c.newPage());
  if (init) await p.addInitScript(init);
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && err.push(`${m.type()}: ${m.text().slice(0, 200)}`));
  p.on('pageerror', (e) => err.push(e.stack.slice(0, 300)));
  await p.goto(url + '#debug');
  await p.waitForFunction((k) => document.documentElement.classList.contains(k), ready, { timeout: 15000 });
  await p.waitForTimeout(250);
  return p;
};
const R = (p, f, a) => p.evaluate(f, a),
  Y = (p) => R(p, () => Math.round(scrollY)),
  must = (ok, why) => {
    if (!ok) throw Error(why);
  },
  wait = (p, t) => p.waitForTimeout(t);
const go = async (p, id, f = 0.75, t = 1500) => {
  await R(
    p,
    ([id, f]) => {
      const r = document.getElementById(id).getBoundingClientRect(),
        y = Math.round(r.top + scrollY + f * Math.max(0, r.height - innerHeight)),
        l = window.__taut.lenis;
      l ? l.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
    },
    [id, id === 'taut' ? 0 : f],
  );
  await wait(p, id === 'taut' && t ? Math.max(t, 2700) : t);
};
// where only the resting position matters, the rope is run ahead instead of waited for
const settle = async (p, id, sec = 4) => {
  await wait(p, 60);
  await R(
    p,
    ([id, sec]) => {
      const s = window.__taut.stops.find((q) => q.id === id);
      for (let i = 0; i < sec * 60; i++) s.update(1 / 60);
      s.stir = true;
    },
    [id, sec],
  );
  await wait(p, 120);
};
const st = (p, id) =>
  R(
    p,
    (id) => {
      const s = window.__taut.stops.find((q) => q.id === id),
        L = s.word.L,
        bx = s.C && L.length ? s.word.box(0) : null,
        bz = L.length ? s.word.box(L.length - 1) : null,
        u = window.__taut.V.unit;
      return {
        tight: +s.line.tight.toFixed(2),
        locked: s.locked,
        out: !!s.out,
        held: s.held,
        done: s.done,
        min: +s.line.R.min.toFixed(3),
        undone: s.line.R.reverts,
        width: bx ? Math.round((bz.r - bx.l) * u * s.z) : 0,
        tall: bx ? Math.round((bx.t - bx.b) * u * s.z) : 0,
        a: s.a,
        text: s.word.text,
        act: s.act?.textContent,
      };
    },
    id,
  );
const ring = async (p, id) => {
  const r = await p.locator(`#${id} .ring`).boundingBox();
  return [r.x + r.width / 2, r.y + r.height / 2];
};
const finger = async (p) => {
  const s = await p.context().newCDPSession(p),
    t = (type, x, y) =>
      s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  return {
    t,
    swipe: async (x, y, dx, dy, n = 16, hold = 0, up = true) => {
      await t('touchStart', x, y);
      if (hold) await wait(p, hold);
      for (let i = 1; i <= n; i++) {
        await t('touchMove', x + (dx * i) / n, y + (dy * i) / n);
        await wait(p, 14);
      }
      const mid = await R(p, () => ({ y: Math.round(scrollY), held: window.__taut.stops.some((q) => q.held) }));
      if (up) {
        await t('touchEnd');
        await wait(p, 500);
      }
      return mid;
    },
  };
};
const IDS = ['taut', 'stop', 'grip', 'slip', 'hold', 'yours'],
  SIZES = [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [390, 844],
  ];

const jobs = {
  // ten notches of a real wheel down, five up, then End and Home. In the full version also a key in the middle of a glide
  wheel: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        out = {};
      await p.mouse.move(760, 420);
      const roll = async (n, d) => {
        for (let i = 0; i < n; i++) {
          await p.mouse.wheel(0, d);
          await wait(p, 50);
        }
        await wait(p, 1200);
      };
      await roll(10, 200);
      out.down = await Y(p);
      await roll(5, -200);
      out.up = await Y(p);
      must(out.down > 1700 && out.down < 2200, `${m}: ten notches moved ${out.down}`);
      must(out.up < out.down - 800, `${m}: wheel up`);
      for (let i = 0; i < 4; i++) {
        await p.mouse.wheel(0, 200);
        await wait(p, 30);
      }
      await p.keyboard.press('End');
      await wait(p, 1300);
      out.fromEnd = await R(p, () => Math.round(document.documentElement.scrollHeight - innerHeight - scrollY));
      await p.mouse.wheel(0, -200);
      await wait(p, 40);
      await p.keyboard.press('Home');
      await wait(p, 1300);
      out.home = await Y(p);
      must(out.fromEnd < 4 && out.home < 4, `${m}: End or Home stopped short ${JSON.stringify(out)}`);
      await p.keyboard.press('PageDown');
      await wait(p, 900);
      out.pageDown = await Y(p);
      must(out.pageDown > 500, `${m}: Page Down`);
      return [m, out];
    }),
  // the wheel must also work with the pointer over every kind of thing: letters, rope, caption, button, ring
  wheelOver: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        out = [];
      for (const [id, x, y] of [
        ['stop', 200, 560],
        ['grip', 200, 300],
        ['slip', 200, 780],
        ['hold', 800, 600],
      ]) {
        await go(p, id, 0.4, 700);
        const a = await Y(p);
        await p.mouse.move(x, y);
        await p.mouse.wheel(0, 160);
        await wait(p, 900);
        out.push((await Y(p)) - a);
      }
      must(
        out.every((d) => d > 120),
        `${m}: ${out}`,
      );
      return [m, out.join()];
    }),
  // a thumb swiping up the page from anything but a ring scrolls it, whatever is underneath
  swipe: () =>
    both(async (m) => {
      const p = await open(390, 844, m, M),
        f = await finger(p),
        out = {};
      for (const id of IDS) {
        await go(p, id, 0.3, 900);
        const H = await R(
          p,
          (id) => {
            const s = window.__taut.stops.find((q) => q.id === id),
              V = window.__taut.V,
              L = s.line,
              n = L.n;
            let best = [195, 300],
              d = 1e9;
            for (let i = 0; i < n; i++) {
              const x = L.x[3 * i] * V.unit * s.z + V.w / 2,
                y = s.pg.top + V.h / 2 - L.x[3 * i + 1] * V.unit * s.z,
                q = Math.abs(x - 195) + Math.abs(y - 330);
              if (q < d && y > 260 && y < 520) {
                d = q;
                best = [x, y];
              }
            }
            const b = s.word.box(1),
              nt = document.querySelector(`#${id} .note p`).getBoundingClientRect();
            return {
              rope: best,
              letter: [((b.l + b.r) / 2) * V.unit * s.z + V.w / 2, s.pg.top + V.h / 2 - (b.b + 0.8) * V.unit * s.z],
              note: [190, nt.top + 8],
            };
          },
          id,
        );
        const row = [];
        for (const [k, [x, y]] of Object.entries(H)) {
          await go(p, id, 0.3, 350);
          const a = await Y(p),
            far = Math.min(230, y - 20),
            mid = await f.swipe(x, y, 4, -far);
          const d = (await Y(p)) - a;
          row.push(d);
          must(
            !mid.held && d > far * 0.6,
            `${m} ${id}: swipe on the ${k} at ${x | 0},${y | 0} moved ${d} of ${far | 0}, held ${mid.held}`,
          );
        }
        out[id] = row.join('/');
      }
      return [m, out];
    }),
  // a ring takes hold at once; bare rope takes hold when the finger rests or moves sideways; neither moves the page
  grab: () =>
    both(async (m) => {
      const p = await open(390, 844, m, M),
        f = await finger(p),
        out = {};
      for (const id of ['taut', 'stop', 'grip', 'slip']) {
        await go(p, id);
        const [x, y] = await ring(p, id),
          a = await Y(p),
          [dx, dy] = { taut: [-40, 170], stop: [0, -300], grip: [-240, 60], slip: [-60, -340] }[id],
          mid = await f.swipe(x, y, dx, dy, 24, 0, false);
        await wait(p, 1800);
        await f.t('touchEnd');
        await wait(p, 900);
        const s = await st(p, id);
        out[id] = `held ${mid.held} moved ${(await Y(p)) - a} tight ${s.tight} out ${s.out}`;
        must((mid.held || s.out) && Math.abs((await Y(p)) - a) < 2 && (s.locked || s.out), `${m} ${id}: ${out[id]}`);
      }
      await go(p, 'taut');
      await p.locator('#taut [data-act]').tap();
      await wait(p, 900);
      const q = await R(p, () => {
          const s = window.__taut.stops[0],
            V = window.__taut.V,
            i = Math.round(s.line.n * 0.42);
          return [s.line.x[3 * i] * V.unit + V.w / 2, s.pg.top + V.h / 2 - s.line.x[3 * i + 1] * V.unit];
        }),
        a = await Y(p);
      const rest = await f.swipe(q[0], q[1], 0, 90, 12, 340);
      must(rest.held && (await Y(p)) === a, `${m}: resting finger ${JSON.stringify(rest)}`);
      await wait(p, 900);
      const side = await f.swipe(q[0], q[1], 90, 6, 12);
      must(side.held && (await Y(p)) === a, `${m}: sideways ${JSON.stringify(side)}`);
      return [m, out];
    }),
  // the promise of the page: drag the rope with the mouse and the word narrows with it; three quick shakes and it is loose again
  pull: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        out = {};
      for (const [id, dx, dy] of [
        ['taut', 60, 300],
        ['stop', 0, 330],
        ['grip', 230, 40],
      ]) {
        await go(p, id);
        const s0 = await st(p, id),
          [x, y] = await ring(p, id);
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + dx * 0.4, y + dy * 0.4, { steps: 10 });
        await wait(p, 700);
        const s1 = await st(p, id);
        await p.mouse.move(x + dx, Math.min(890, y + dy), { steps: 12 });
        if (y + dy > 890) await p.mouse.move(x + dx - 330, 890, { steps: 10 });
        await wait(p, 1500);
        await p.mouse.up();
        await wait(p, 900);
        const s2 = await st(p, id);
        const [x2, y2] = await ring(p, id);
        await p.mouse.move(x2, y2);
        await p.mouse.down();
        for (let i = 0; i < 6; i++) await p.mouse.move(x2 + (i % 2 ? -70 : 70), y2 - 10, { steps: 6 });
        await p.mouse.up();
        await wait(p, 2200);
        const s3 = await st(p, id);
        out[id] =
          `width ${s0.width} ${s1.width} ${s2.width} ${s3.width} tight ${s1.tight} ${s2.tight} ${s3.tight} min ${s3.min}`;
        must(
          s2.locked && s2.width < s0.width * 0.92 && s1.tight > 0.05 && s1.tight < 0.95,
          `${m} ${id} does not tighten: ${out[id]}`,
        );
        must(
          !s3.locked && Math.abs(s3.width - s0.width) < 25 && s3.undone === 0,
          `${m} ${id} does not shake loose: ${out[id]}`,
        );
      }
      await go(p, 'slip');
      const a = await st(p, 'slip'),
        [x, y] = await ring(p, 'slip');
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x - 60, y - 330, { steps: 14 });
      await wait(p, 1800);
      await p.mouse.up();
      await wait(p, 900);
      const z = await st(p, 'slip');
      out.slip = `width ${a.width} ${z.width} out ${z.out}`;
      must(z.out && z.width > a.width * 1.5, `${m} slip: ${out.slip}`);
      await p.locator('#slip [data-act]').click();
      await wait(p, 2500);
      must((await st(p, 'slip')).done && !(await st(p, 'slip')).out, `${m}: slip does not tie again`);
      await go(p, 'hold');
      await wait(p, 1200);
      const h = await R(p, () => {
        const s = window.__taut.stops[4],
          V = window.__taut.V,
          q = s.word.box(3),
          w = s.word.position;
        return [
          (w.x + (q.l + q.r) / 2) * V.unit * s.z + V.w / 2,
          s.pg.top + V.h / 2 - (w.y + (q.t + q.b) / 2) * V.unit * s.z,
        ];
      });
      await p.mouse.move(...h);
      await p.mouse.down();
      await p.mouse.move(h[0] + 260, h[1] - 60, { steps: 14 });
      await wait(p, 500);
      const swung = (await st(p, 'hold')).a;
      await p.mouse.up();
      await wait(p, 450);
      const back = (await st(p, 'hold')).a;
      out.hold = `${swung.toFixed(3)} then ${back.toFixed(3)}`;
      must(Math.abs(swung) > 0.08 && Math.abs(back - swung) > 0.02, `${m} hold does not swing: ${out.hold}`);
      return [m, out];
    }),
  // every caption button does the same thing without a drag, and says what it will do next
  buttons: () =>
    both(async (m) => {
      const p = await open(1024, 768, m),
        out = {};
      for (const id of ['taut', 'stop', 'grip']) {
        await go(p, id);
        const a = p.locator(`#${id} [data-act]`),
          t0 = await a.textContent();
        await a.click();
        await wait(p, 2200);
        const s = await st(p, id),
          t1 = await a.textContent(),
          pr = await a.getAttribute('aria-pressed');
        await a.click();
        await wait(p, 1600);
        const z = await st(p, id);
        out[id] = `${t0} > ${t1}, tight ${s.tight} > ${z.tight}`;
        must(s.tight > 0.95 && t0 !== t1 && pr === 'true' && z.tight < 0.05, `${m} ${id}: ${out[id]}`);
      }
      if (m === 'full') {
        await go(p, 'grip', 0.05, 500);
        await p.locator('#grip [data-act]').click();
        await wait(p, 3200);
        const e = await st(p, 'grip');
        out.early = `tight ${e.tight} min ${e.min}`;
        must(e.tight > 0.95 && e.min > 1.8, `pressed early: ${out.early}`);
      }
      return [m, out];
    }),
  // keys only: the order, a visible ring on each stop, the switches, and a knot tied with the arrow keys
  keys: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        order = [],
        poor = [];
      for (let i = 0; i < 24; i++) {
        await p.keyboard.press('Tab');
        await wait(p, m === 'full' ? 420 : 160);
        const q = await R(p, () => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          const r = e.getBoundingClientRect(),
            c = getComputedStyle(e),
            mid = document.elementFromPoint(
              Math.max(1, Math.min(innerWidth - 1, r.left + r.width / 2)),
              Math.max(1, Math.min(innerHeight - 1, r.top + r.height / 2)),
            );
          return {
            n: (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 26),
            seen: r.top >= -2 && r.bottom <= innerHeight + 2,
            ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2,
            top: !!mid && (e.contains(mid) || mid.contains(e)),
          };
        });
        if (!q) break;
        order.push(q.n);
        if (!q.seen || !q.ring || !q.top) poor.push(JSON.stringify(q));
      }
      must(!poor.length, `${m}: ${poor.join(' ')}`);
      // the names on the last rope lead to the knot itself, tied, with its whole word on the screen
      for (const id of ['taut', 'stop', 'hold']) {
        await p.focus(`#end a[href="#${id}"]`);
        await p.keyboard.press('Enter');
        await wait(p, 2600);
        const q = await R(
          p,
          (id) => {
            const s = window.__taut.stops.find((k) => k.id === id);
            return [s.done, s.pg.top, document.activeElement.closest('.stop')?.id];
          },
          id,
        );
        must(q[0] && Math.abs(q[1]) < 2 && q[2] === id, `${m}: the link to ${id} gives ${q}`);
      }
      must(order.length >= 12, `${m}: ${order}`);
      await p.focus('.tip');
      await wait(p, 1200);
      const tap = async (k, n = 1) => {
          for (let i = 0; i < n; i++) {
            await p.keyboard.press(k);
            await wait(p, 45);
          }
        },
        F = () =>
          R(p, () => {
            const s = window.__taut.stops[5];
            return { x: s.line.pen[0], y: s.line.pen[1], c: s.line.count, news: s.news.textContent, y0: s.y0 };
          }),
        till = async (k, f) => {
          for (let i = 0; i < 14; i++) {
            const q = await F();
            if (f(q)) return;
            await tap(k);
          }
          throw Error(`${m}: ${k} gets nowhere ${JSON.stringify(await F())}`);
        };
      const y0 = await Y(p),
        T = (await F()).y0;
      await till('ArrowDown', (q) => q.y < T - 4.5);
      await till('ArrowRight', (q) => q.x > 5);
      await till('ArrowUp', (q) => q.y > T - 2.6);
      await till('ArrowLeft', (q) => q.x < -3);
      await till('ArrowDown', (q) => q.y < T - 7.5);
      const a = await F();
      await till('ArrowRight', (q) => q.x > 0);
      await till('ArrowUp', (q) => q.c > 2);
      await wait(p, 600);
      const c = await F();
      await tap('ArrowDown');
      const back = await F();
      must(back.y < c.y, 'the opposite arrow does not take rope up');
      await tap('ArrowUp');
      await wait(p, 600);
      must((await F()).c === 3, 'nor lay it down again');
      must(
        c.c === 3 && /overhand/.test(c.news) && (await Y(p)) === y0,
        `${m}: ${JSON.stringify(c)}, page moved ${(await Y(p)) - y0}`,
      );
      await tap('Enter');
      await wait(p, 5500);
      const t = await R(p, () => {
        const s = window.__taut.stops[5];
        return [s.word.text, s.is.name, s.line.free, s.line.R.min];
      });
      must(t[1] === '3_1' && t[2] && t[3] > 1.8, `${m}: Enter gave ${t}`);
      await p.screenshot({ path: `shots/p/keys_${m}.png` });
      must(await R(p, () => document.activeElement !== document.body), 'focus is lost when the end goes');
      await p.locator('#yours [data-act]').focus();
      await p.keyboard.press('Enter');
      await wait(p, 300);
      must((await R(p, () => window.__taut.stops[5].line.count)) === 0, 'Escape does not start again');
      return [m, order.join(' | '), a, c, t];
    }),
  // knots beyond the four with everyday names are named too, stay named when pulled tight, and the word and the sentence fit
  names: () =>
    each(
      [
        ['full', 1440, 900, {}],
        ['calm', 1024, 768, {}],
      ],
      async ([m, w, h, o]) => {
        const p = await open(w, h, m, o),
          ties = JSON.parse(readFileSync(new URL('./ties.json', import.meta.url))),
          out = [];
        await go(p, 'yours');
        for (const [knot, word] of [
          ['7_1', 'TRIPLE'],
          ['3_1#3_1', 'TWICE'],
          ['6_3', 'LISTED'],
        ]) {
          await R(
            p,
            (way) => {
              const s = window.__taut.stops[5],
                F = s.line,
                [x, y] = F.pen;
              for (const q of way) for (let i = 0; i < 4; i++) F.lead(q[0] + 14 + x, q[1] - 4 + y);
              F.rest();
              s.stir = true;
              s.tell();
            },
            ties[knot],
          );
          await wait(p, 900);
          const now = () =>
              R(p, () => {
                const s = window.__taut.stops[5],
                  r = s.news.closest('.note').getBoundingClientRect();
                return [
                  s.word.text,
                  s.is.name,
                  s.line.free,
                  s.news.textContent,
                  r.top > 0 && r.bottom <= innerHeight + 1,
                ];
              }),
            a = await now();
          await p.screenshot({ path: `shots/p/names_${m}_${word}.png` });
          must(a[0] === word && a[1] === knot && !a[2] && a[4], `${m}: led ${knot}, got ${a}`);
          await p.locator('#yours [data-act]').click();
          // it is pulled tight as the same knot, or the page says why it cannot be: never a wait without an end, never another knot
          await p.waitForFunction(
            () => {
              const s = window.__taut.stops[5];
              return (s.line.free && !s.pulling) || /too thick/.test(s.news.textContent);
            },
            null,
            { timeout: 20000 },
          );
          await wait(p, 1500);
          const c = await now();
          must(c[0] === word && c[1] === knot && c[4], `${m}: pulled ${knot} tight, got ${c}`);
          must(c[2] === (knot === '3_1#3_1'), `${m}: ${knot} should ${c[2] ? 'not ' : ''}fit, got ${c}`);
          await p.screenshot({ path: `shots/p/names_${m}_${word}_tight.png` });
          await p.locator(c[2] ? '#yours [data-act]' : '[data-new]').click();
          await wait(p, 500);
          out.push(a[3], c[3]);
        }
        return [m, ...out];
      },
    ),
  // a wrong crossing can be taken back on its own, by button and by key, and the rest of the knot stays
  undo: () =>
    each(
      [
        ['full', 1440, 900, {}],
        ['calm', 390, 844, M],
      ],
      async ([m, w, h, o]) => {
        const p = await open(w, h, m, o),
          own = () =>
            R(p, () => {
              const s = window.__taut.stops[5];
              return `${s.word.text} ${s.line.count} ${s.line.next}`;
            });
        await go(p, 'yours');
        must(!(await p.locator('[data-undo]').isVisible()), `${m}: offers to undo nothing`);
        const P = await R(p, () => {
          const s = window.__taut.stops[5],
            o = [];
          for (let i = 0; i < s.trace.length; i += 9) o.push([s.trace[i], s.trace[i + 1]]);
          return o;
        });
        const lead = async (P) => {
          await R(
            p,
            (P) => {
              const s = window.__taut.stops[5];
              s.grab({ tip: true });
              for (const q of P) s.drag(...q);
              s.drop();
            },
            P,
          );
          await wait(p, 500);
        };
        await lead(P);
        const seen = [await own()];
        const a = await p.locator('#yours .head').boundingBox(),
          c = await p.locator('#yours .note').boundingBox(),
          r = await p.locator('[data-new]').boundingBox();
        must(r.x + r.width <= c.x + c.width && r.x + r.width <= a.x + a.width + 1, `${m}: the buttons stick out`);
        await p.screenshot({ path: `shots/p/undo_${m}.png` });
        await p.locator('[data-undo]').click();
        await wait(p, 300);
        seen.push(await own());
        // the same way again from there gives the same knot
        await lead(P.slice(-22));
        seen.push(await own());
        await p.locator('.tip').focus();
        for (let i = 0; i < 4; i++) {
          await p.keyboard.press('Backspace');
          await wait(p, 200);
          seen.push(await own());
        }
        must(
          seen.join() ===
            'OVERHAND 3 false,ALMOST 2 true,OVERHAND 3 false,ALMOST 2 true,NO KNOT 1 false,YOURS 0 true,YOURS 0 true',
          `${m}: ${seen}`,
        );
        must(!(await p.locator('[data-undo]').isVisible()), `${m}: still offers to undo`);
        return [m, ...seen];
      },
    ),
  // full motion for everyone, even when the system asks for less; the switch works with a key and is remembered; the calm first screen offers the full version
  remembered: async () => {
    const p = await open(1440, 900),
      mode = () => R(p, () => document.documentElement.dataset.motion),
      re = async () => {
        await p.reload();
        await p.waitForSelector('.gl');
      };
    must(
      await R(p, () => matchMedia('(prefers-reduced-motion: reduce)').matches),
      'this test needs a system that asks for less motion',
    );
    must(
      (await mode()) === 'full' &&
        (await R(p, () => !!window.__taut.lenis)) &&
        (await p.getAttribute('#motion', 'aria-checked')) === 'true',
      'does not start in full motion',
    );
    must(!(await p.locator('#fullplease').isVisible()), 'offers what is already on');
    await p.keyboard.press('Tab');
    await p.keyboard.press('Tab');
    must(
      (await R(p, () => document.activeElement.id)) === 'motion',
      'the switch is not the first thing after the skip link',
    );
    await p.keyboard.press('Space');
    await wait(p, 300);
    must(
      (await mode()) === 'calm' &&
        !(await R(p, () => !!window.__taut.lenis)) &&
        (await p.getAttribute('#motion', 'aria-checked')) === 'false',
      'Space does not turn it down',
    );
    await re();
    must((await mode()) === 'calm', 'calm forgotten');
    const o = await p.locator('#fullplease').boundingBox();
    must(o && o.y > 0 && o.y + o.height < 900, 'the offer is not on the first screen');
    await p.locator('#fullplease').click();
    await wait(p, 400);
    must((await mode()) === 'full' && (await R(p, () => !!window.__taut.lenis)), 'the offer does nothing');
    await re();
    must((await mode()) === 'full', 'full forgotten');
    const q = await open(390, 844, 'calm', M),
      r = await q.locator('#fullplease').boundingBox();
    must(r && r.y > 0 && r.y + r.height < 844, 'phone: the offer is not on the first screen');
    return 'ok';
  },
  // switching half way down keeps the visitor at the same stop
  switching: async () => {
    const p = await open(1440, 900, 'full'),
      at = () => R(p, () => window.__taut.stops.find((s) => s.pg.on && s.pg.top > -450 && s.pg.top < 450)?.id),
      out = [];
    for (const id of ['stop', 'hold', 'yours']) {
      await go(p, id);
      const a = await at();
      await p.locator('#motion').click();
      await wait(p, 700);
      const c = await at();
      await p.locator('#motion').click();
      await wait(p, 900);
      out.push([a, c, await at()].join('>'));
    }
    must(
      out.every((q) => new Set(q.split('>')).size === 1),
      out.join(),
    );
    // and what was tied by hand comes along, before it is pulled tight and after. Two crossings are not a knot yet
    const own = () =>
        R(p, () => {
          const s = window.__taut.stops[5];
          return `${s.word.text} ${s.line.count} ${s.line.free}`;
        }),
      P = await R(p, () => {
        const { stops, V } = window.__taut,
          s = stops[5],
          o = [];
        for (let i = 0; i < s.trace.length; i += 9)
          o.push([s.trace[i] * V.unit + V.w / 2, s.pg.top + V.h / 2 - s.trace[i + 1] * V.unit]);
        return o;
      }),
      said = [];
    await p.mouse.move(...P[0]);
    await p.mouse.down();
    for (const q of P) {
      await p.mouse.move(...q);
      await wait(p, 12);
      const w = await own();
      if (w !== said.at(-1)) said.push(w);
    }
    await wait(p, 500);
    await p.mouse.up();
    await wait(p, 300);
    must(
      said.join() === 'YOURS 0 false,NO KNOT 1 false,ALMOST 2 false,OVERHAND 3 false',
      `the page names it too early or too late: ${said}`,
    );
    for (const want of ['OVERHAND 3 false', 'OVERHAND 3 true']) {
      if (/true/.test(want)) {
        await p.locator('#yours [data-act]').click();
        await wait(p, 5000);
      }
      for (let i = 0; i < 2; i++) {
        await p.locator('#motion').click();
        await wait(p, 900);
        must((await own()) === want, `the visitor's knot is lost: ${await own()}, not ${want}`);
      }
      out.push(want);
    }
    return out;
  },
  // nothing is drawn while nothing moves
  // a knot pulled tight has to lie still as well, the visitor's own included
  restTight: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        out = {};
      for (const id of ['taut', 'stop', 'grip', 'yours']) {
        await go(p, id, 0.75, 1800);
        if (id === 'yours') {
          const P = await R(p, () => {
            const { stops, V } = window.__taut,
              s = stops[5],
              o = [];
            for (let i = 0; i < s.trace.length; i += 9)
              o.push([s.trace[i] * V.unit + V.w / 2, s.pg.top + V.h / 2 - s.trace[i + 1] * V.unit]);
            return o;
          });
          await p.mouse.move(...P[0]);
          await p.mouse.down();
          for (const q of P) {
            await p.mouse.move(...q);
            await wait(p, 12);
          }
          await wait(p, 500);
          await p.mouse.up();
          await wait(p, 300);
        }
        await p.locator(`#${id} [data-act]`).click();
        await p.mouse.move(700, 5);
        await wait(p, 1500);
        let n = 0;
        for (let k = 0; k < 12; k++) {
          const a = await R(p, () => window.__taut.stat.drawn);
          await wait(p, 600);
          n = (await R(p, () => window.__taut.stat.drawn)) - a;
          if (!n) {
            out[id] = +(1.5 + k * 0.6).toFixed(1);
            break;
          }
        }
        must(!n, `${m} ${id}: still drawing, ${n} in 0.6 s`);
      }
      return [m, 'seconds until a tight knot is still', out];
    }),
  rest: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        out = {};
      for (const id of [...IDS, 'end']) {
        await go(p, id, 0.75, 2500);
        let n = 0;
        for (let k = 0; k < 12; k++) {
          const a = await R(p, () => window.__taut.stat.drawn);
          await wait(p, 700);
          n = (await R(p, () => window.__taut.stat.drawn)) - a;
          if (!n) {
            out[id] = +(2.5 + k * 0.7).toFixed(1);
            break;
          }
        }
        must(!n, `${m} ${id}: still drawing, ${n} in 0.7 s`);
      }
      return [m, 'seconds until still', out];
    }),
  // the rope at the end of the page: every knot is yanked about, stays the knot it is, takes its name along and comes home
  endRope: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        out = [];
      await go(p, 'end', 1, 1200);
      const q = await R(p, () => {
        const T = window.__taut,
          s = T.stops[6],
          u = T.V.unit * s.z;
        s.line.R.min = 9;
        return s.beads.map((b) => [T.V.w / 2 + b.px * u, s.pg.top + T.V.h / 2 - b.py * u]);
      });
      for (const [j, [x, y]] of q.entries()) {
        const at = await R(
          p,
          ([x, y]) => {
            const T = window.__taut,
              s = T.stops[6],
              u = T.V.unit * s.z,
              L = s.line;
            let d = 1e9,
              o = [x, y];
            for (let i = 0; i < L.n; i++) {
              const a = T.V.w / 2 + L.x[3 * i] * u,
                b = s.pg.top + T.V.h / 2 - L.x[3 * i + 1] * u,
                e = Math.hypot(a - x, b - y);
              if (e < d) {
                d = e;
                o = [a, b];
              }
            }
            return o;
          },
          [x, y],
        );
        await p.mouse.move(...at);
        await p.mouse.down();
        for (let i = 0; i < 26; i++) {
          await p.mouse.move(at[0] + 300 * Math.sin(i * 1.9), at[1] + 240 * Math.cos(i * 1.3));
          await wait(p, 16);
        }
        await p.mouse.move(at[0] + 40, at[1] + 200, { steps: 6 });
        await wait(p, 300);
        const mid = await R(
          p,
          (j) => {
            const s = window.__taut.stops[6],
              b = s.beads[j];
            return [Math.hypot(b.x, b.y), s.held, s.links[s.links.length - s.beads.length + j].style.transform];
          },
          j,
        );
        await p.mouse.up();
        out.push(+mid[0].toFixed(2));
        must(mid[1] && mid[0] > 0.6 && mid[0] < 3 && mid[2], `${m} knot ${j}: ${JSON.stringify(mid)}`);
      }
      let still = 0;
      for (let k = 0; k < 9 && !still; k++) {
        const a = await R(p, () => window.__taut.stat.drawn);
        await wait(p, 600);
        still = (await R(p, () => window.__taut.stat.drawn)) === a ? 0.6 * (k + 1) : 0;
      }
      const e = await R(p, () => {
        const s = window.__taut.stops[6];
        return {
          min: +s.line.R.min.toFixed(3),
          undone: s.line.R.reverts,
          off: Math.max(...s.beads.map((b) => Math.hypot(b.x, b.y))),
        };
      });
      must(still && e.min > 1.75 && e.off === 0, `${m}: ${JSON.stringify(e)} still ${still}`);
      return [m, { moved: out, still, ...e }];
    }),
  // the last word is SLACK until somebody pulls: by button, by key and by hand
  lastWord: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        w = () => R(p, () => [window.__taut.stops[6].word.text, window.__taut.stops[6].ten]),
        out = [];
      await go(p, 'end', 1, 1800);
      const check = async (how, want) => {
        await wait(p, 1800);
        const [text, ten] = await w();
        out.push(`${how}: ${text}`);
        must(text === want && ten === +(want === 'TAUT'), `${m} ${how}: ${text} ${ten}`);
      };
      await check('at first', 'SLACK');
      await p.click('#end [data-act]');
      await check('button', 'TAUT');
      await p.focus('#end [data-act]');
      await p.keyboard.press('Enter');
      await check('key', 'SLACK');
      const [x, y] = await ring(p, 'end');
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x - 40, y + 60, { steps: 5 });
      await p.mouse.up();
      await check('a small pull', 'SLACK');
      await p.mouse.move(...(await ring(p, 'end')));
      await p.mouse.down();
      await p.mouse.move(x - 200, y + 180, { steps: 12 });
      await p.mouse.up();
      await check('a real pull', 'TAUT');
      return [m, ...out];
    }),
  // a tab in the background, in the middle of a drag
  hidden: async () => {
    const p = await open(1440, 900, 'full');
    await go(p, 'taut');
    const [x, y] = await ring(p, 'taut');
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x - 200, y + 300, { steps: 4 });
    await R(p, () => {
      Object.defineProperty(document, 'hidden', { get: () => window.__hid, configurable: true });
      window.__hid = true;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(p, 200);
    const a = await R(p, () => window.__taut.stat.drawn);
    await wait(p, 2500);
    const d = (await R(p, () => window.__taut.stat.drawn)) - a;
    await R(p, () => {
      window.__hid = false;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await p.mouse.up();
    await wait(p, 2500);
    const s = await st(p, 'taut');
    must(d === 0, `drew ${d} while hidden`);
    must(s.undone === 0 && s.min > 1.8 && !s.held, JSON.stringify(s));
    return { drawnWhileHidden: d, min: s.min };
  },
  // the mouse goes mad on every stop
  violent: async () => {
    const out = {};
    await each(IDS, async (id, k) => {
      const p = await open(1440, 900, k % 2 ? 'calm' : 'full');
      await go(p, id);
      if (id === 'yours') {
        const e = await ring(p, id);
        await p.mouse.move(...e);
        await p.mouse.down();
        for (const [x, y] of [
          [900, 200],
          [900, 520],
          [500, 520],
          [700, 120],
        ])
          await p.mouse.move(x, y, { steps: 14 });
        await p.mouse.up();
        await wait(p, 900);
      }
      let q = 7 + k * 31;
      const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
      for (let n = 0; n < 5; n++) {
        const g = await R(
          p,
          ([id, f]) => {
            const s = window.__taut.stops.find((q) => q.id === id),
              V = window.__taut.V,
              L = s.line;
            for (let t = 0; t < 200; t++) {
              const i = Math.floor(((f * 997 + t * 0.137) % 1) * (L.n - 3)) + 1,
                x = L.x[3 * i] * V.unit * s.z + V.w / 2,
                y = s.pg.top + V.h / 2 - L.x[3 * i + 1] * V.unit * s.z;
              if (x > 420 && x < V.w - 20 && y > 70 && y < V.h - 10) return [x, y];
            }
            return [900, 300];
          },
          [id, rnd()],
        );
        await p.mouse.move(...g);
        await p.mouse.down();
        for (let i = 0; i < 9; i++) {
          await p.mouse.move(20 + rnd() * 1400, 20 + rnd() * 860, { steps: 1 + (i % 3) });
          await wait(p, 40 + rnd() * 90);
        }
        await p.mouse.up();
        await wait(p, 150);
      }
      await wait(p, 3500);
      const s = await st(p, id);
      out[id] = `min ${s.min} undone ${s.undone} tight ${s.tight}`;
      must(s.min > 1.8, `${id}: ${out[id]}`);
    });
    return out;
  },
  // nothing on top of words, controls or labels; no sideways scroll
  layout: async () => {
    const bad = [],
      want = process.env.SIZE,
      look = async (w, h, m) => {
        const p = await open(w, h, m, w < 700 ? M : {});
        for (const id of [...IDS, 'end'])
          for (const pulled of id === 'hold' ? [0] : [0, 1]) {
            if (!pulled) {
              await R(
                p,
                (id) => {
                  const r = document.getElementById(id).getBoundingClientRect(),
                    y = Math.round(r.top + scrollY + (id === 'taut' ? 0 : 0.75) * Math.max(0, r.height - innerHeight)),
                    l = window.__taut.lenis;
                  l ? l.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
                },
                id,
              );
              await settle(p, id);
            } else {
              await R(p, (id) => document.querySelector(`#${id} [data-act]`).click(), id);
              await settle(p, id);
            }
            await wait(p, 380);
            const e = await R(
              p,
              ([id]) => {
                const T = window.__taut,
                  V = T.V,
                  s = T.stops.find((q) => q.id === id),
                  out = [],
                  box = (q) => {
                    const r = q.getBoundingClientRect();
                    return { l: r.left, r: r.right, t: r.top, b: r.bottom };
                  },
                  hit = (a, c, g = 0) => a.l < c.r - g && a.r > c.l + g && a.t < c.b - g && a.b > c.t + g,
                  note = box(document.querySelector(`#${id} .note, #${id} .end__text`)),
                  sw = document.querySelector('.switches'),
                  band = sw.classList.contains('is-away') ? null : box(sw),
                  ring = document.querySelector(`#${id} .ring.is-on`),
                  label = ring?.querySelector('b'),
                  shown = label && getComputedStyle(label).visibility === 'visible';
                if (s.word.L.length) {
                  s.word.updateMatrixWorld(true);
                  const c = Math.cos(s.word.rotation.z),
                    n = Math.sin(s.word.rotation.z);
                  for (let i = 0; i < s.word.L.length; i++) {
                    const g = s.word.box(i),
                      P = [
                        [g.l, g.t],
                        [g.r, g.t],
                        [g.l, g.b],
                        [g.r, g.b],
                      ].map(([x, y]) => [
                        (s.word.position.x + x * c - y * n) * V.unit * s.z + V.w / 2,
                        s.pg.top + V.h / 2 - (s.word.position.y + x * n + y * c) * V.unit * s.z,
                      ]),
                      q = {
                        l: Math.min(...P.map((a) => a[0])),
                        r: Math.max(...P.map((a) => a[0])),
                        t: Math.min(...P.map((a) => a[1])),
                        b: Math.max(...P.map((a) => a[1])),
                      };
                    if (hit(q, note, 2)) out.push(`letter ${s.word.text[i]} under the caption`);
                    if (band && hit(q, band, 2)) out.push(`letter ${s.word.text[i]} under the switches`);
                    if (q.l < -1 || q.r > V.w + 1)
                      out.push(`letter ${s.word.text[i]} off the side ${q.l | 0} ${q.r | 0}`);
                    if (q.t < -1 || q.b > V.h + 1) out.push(`letter ${s.word.text[i]} off the top or bottom`);
                    if (shown && hit(q, box(label), 3)) {
                      /* the label is an opaque tag; it may touch a letter but not hide most of it */ const a =
                          box(label),
                        x = (Math.min(a.r, q.r) - Math.max(a.l, q.l)) / (q.r - q.l);
                      if (x > 0.5) out.push(`label covers ${s.word.text[i]}`);
                    }
                  }
                }
                if (ring) {
                  const r = box(ring);
                  if (hit(r, note, 3)) out.push('ring on the caption');
                  if (band && hit(r, band, 3)) out.push('ring under the switches');
                  if (r.l < -2 || r.r > V.w + 2 || r.b > V.h + 2) out.push('ring off the screen');
                }
                if (shown) {
                  const a = box(label);
                  if (hit(a, note, 1)) out.push('label on the caption');
                  if (a.l < 0 || a.r > V.w) out.push('label off the side');
                  if (band && hit(a, band, 1)) out.push('label under the switches');
                }
                if (band && hit(band, note, 1)) out.push('switches over the caption');
                for (const q of document.querySelectorAll(
                  `#${id} .note *, #${id} .strip a:not([hidden]), .switches *`,
                )) {
                  const a = q.getBoundingClientRect();
                  if (a.width && (a.left < -1 || a.right > V.w + 1))
                    out.push(`${q.tagName} ${q.textContent.slice(0, 12)} off the side`);
                  if (
                    q.scrollWidth > q.clientWidth + 1 &&
                    q.clientWidth &&
                    !['SPAN', 'B', 'A', 'path'].includes(q.tagName)
                  )
                    out.push(`${q.tagName} text spills`);
                }
                const links = [...document.querySelectorAll(`#${id} .strip a:not([hidden])`)].map(box);
                links.forEach((a, i) =>
                  links.slice(i + 1).forEach((c) => hit(a, c, 1) && out.push('links on each other')),
                );
                const o = document.documentElement.scrollWidth - document.documentElement.clientWidth;
                if (o > 0) out.push(`sideways ${o}px`);
                return [...new Set(out)];
              },
              [id],
            );
            if (e.length) bad.push(`${w}x${h} ${m} ${id}${pulled ? ' pulled' : ''}: ${e.join('; ')}`);
          }
        await p.context().close();
      };
    const list = [
      ...SIZES,
      [320, 640],
      [360, 740],
      [430, 932],
      [600, 960],
      [820, 1180],
      [844, 390],
      [1280, 620],
      [1860, 940],
      [1920, 1080],
      [2300, 1150],
      [2560, 1300],
      [2560, 1440],
    ].flatMap(([w, h]) => [
      [w, h, 'full'],
      [w, h, 'calm'],
    ]);
    if (want) list.splice(0, list.length, ...list.filter(([w, h]) => want.split(',').includes(`${w}x${h}`)));
    const n = list.length;
    const next = async () => {
      for (let j; (j = list.shift());) await look(...j);
    };
    await each([1, 2, 3, 4, 5], next);
    must(!bad.length, '\n' + bad.join('\n'));
    return `${n} layouts clear`;
  },
  // no WebGL at all, and WebGL lost half way
  nogl: async () => {
    const kill = () => {
        const g = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (t, ...a) {
          return /webgl/.test(t) ? null : g.call(this, t, ...a);
        };
      },
      n = err.length,
      out = {};
    for (const [w, h, o] of [
      [1440, 900, {}],
      [390, 844, M],
    ]) {
      const p = await open(w, h, 'calm', o, kill, 'no-gl');
      await wait(p, 500);
      await p.mouse.move(w / 2, h / 2);
      for (let i = 0; i < 40; i++) {
        await p.mouse.wheel(0, 300);
        await wait(p, 20);
      }
      await wait(p, 500);
      out[w] = await R(p, () => ({
        stills: [...document.querySelectorAll('.still')].filter((i) => i.complete && i.naturalWidth > 0).length,
        y: scrollY,
        over: document.documentElement.scrollWidth - innerWidth,
      }));
      must(out[w].stills === 7 && out[w].over <= 0 && out[w].y > 1500, JSON.stringify(out));
      await p.screenshot({ path: `shots/p/nogl_${w}.png`, fullPage: true });
    }
    err.splice(n, err.length - n, ...err.slice(n).filter((e) => !/WebGL|context|preloaded/i.test(e)));
    return out;
  },
  lost: async () => {
    const n = err.length,
      p = await open(1440, 900, 'full');
    await go(p, 'grip');
    await R(p, () => window.__taut.S.gl.getContext().getExtension('WEBGL_lose_context').loseContext());
    await wait(p, 700);
    const s = await R(p, () => [document.documentElement.className, document.querySelectorAll('.still').length]);
    await p.screenshot({ path: 'shots/p/lost.png' });
    must(/no-gl/.test(s[0]) && s[1] === 7, s.join());
    err.splice(n, err.length - n, ...err.slice(n).filter((e) => !/WebGL|context|preloaded/i.test(e)));
    return s.join(' ');
  },
  // on from the start: silent only until the browser allows it, in with a swell at the first click, tap or key, never loud, off when switched off and still off next time
  sound: async () => {
    const spy = () => {
      const A = window.AudioContext;
      window.__made = 0;
      window.AudioContext = class extends A {
        constructor(...a) {
          super(...a);
          window.__made++;
          window.__ctx = this;
        }
      };
      const c = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (d, ...a) {
        if (d instanceof AudioDestinationNode) {
          const m = (window.__meter = d.context.createAnalyser());
          m.fftSize = 2048;
          c.call(this, m);
        }
        return c.call(this, d, ...a);
      };
    };
    const state = (p) =>
        R(p, () => ({
          made: window.__made,
          ctx: window.__ctx?.state || 'none',
          on: document.querySelector('#sound').getAttribute('aria-checked'),
          says: getComputedStyle(document.querySelector('#sound span'), '::after').content,
          wait: document.documentElement.classList.contains('is-waiting'),
        })),
      is = async (p, what, why) => {
        const s = await state(p);
        for (const [k, v] of Object.entries(what)) must(s[k] === v, `${why}: ${JSON.stringify(s)}`);
        return s;
      },
      peak = (p, ms = 1500) =>
        R(
          p,
          (ms) =>
            new Promise((r) => {
              const m = window.__meter,
                d = new Float32Array(2048);
              let k = 0;
              const t0 = performance.now(),
                f = () => {
                  m.getFloatTimeDomainData(d);
                  for (const v of d) k = Math.max(k, Math.abs(v));
                  performance.now() - t0 < ms ? setTimeout(f, 20) : r(+k.toFixed(3));
                };
              f();
            }),
          ms,
        );
    const out = {};
    // Playwright's own scripts count as a click for the browser, so until the first real one the page tells its state by itself, through the console, and nothing else is run in it
    const tells = () => {
      const t = {};
      for (const n of ['pointerdown', 'keydown', 'touchend'])
        addEventListener(
          n,
          () => {
            t.at ??= performance.now();
          },
          true,
        );
      setInterval(() => {
        const q = document.querySelector('#sound span');
        if (!q || !document.documentElement.classList.contains('gl')) return;
        const live = window.__ctx?.state === 'running';
        if (live && t.at) t.took ??= Math.round(performance.now() - t.at);
        console.debug(
          '@' +
            JSON.stringify({
              made: window.__made,
              live,
              says: getComputedStyle(q, '::after').content.split(' / ')[0],
              touched: navigator.userActivation.hasBeenActive,
              y: Math.round(scrollY),
              took: t.took,
            }),
        );
      }, 60);
    };
    const first = async (o, act) => {
      const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...LESS, ...o }),
        p = await c.newPage();
      let last = null;
      await p.addInitScript(spy);
      await p.addInitScript(tells);
      p.on('console', (m) => {
        const t = m.text();
        if (t[0] === '@') last = JSON.parse(t.slice(1));
        else if (['error', 'warning'].includes(m.type())) err.push(t.slice(0, 200));
      });
      await p.goto(url + '#debug');
      for (let i = 0; i < 80 && !last; i++) await wait(p, 100);
      await wait(p, 1500);
      const before = last;
      must(!before.touched && !before.made && !before.live, `before any touch: ${JSON.stringify(before)}`);
      await act(p, () => last);
      await wait(p, 700);
      must(last.live && last.made === 1 && last.says === '": on"', `after the first touch: ${JSON.stringify(last)}`);
      return [p, before.says, last.took];
    };
    const [p, says, took] = await first({}, async (p, now) => {
      await p.mouse.move(700, 500);
      for (let i = 0; i < 3; i++) await p.mouse.wheel(0, 200);
      await wait(p, 900);
      must(
        now().y > 200 && !now().live && !now().touched,
        `a wheel turn, which no browser counts: ${JSON.stringify(now())}`,
      );
      await p.mouse.wheel(0, -900);
      await wait(p, 900);
      await p.mouse.click(1200, 820);
    });
    out.before = says;
    out.took = took;
    out.swell = await peak(p, 1300);
    must(out.swell > 0.01, `no swell: ${out.swell}`);
    for (const id of ['taut', 'stop', 'grip', 'slip', 'hold']) {
      await go(p, id);
      await p.locator(`#${id} [data-act]`).click();
      out[id] = await peak(p);
      must(out[id] > 0.01 && out[id] < 0.9, `${id} peak ${out[id]}`);
    }
    await go(p, 'stop', 0, 900);
    for (let i = 0; i < 6; i++) {
      await p.mouse.wheel(0, 200);
      await wait(p, 40);
    }
    out.scrolling = await peak(p, 900);
    must(out.scrolling > 0.003 && out.scrolling < 0.5, `scrolling peak ${out.scrolling}`);
    await wait(p, 6000);
    out.rest = await peak(p, 700);
    must(out.rest < 0.002, `not quiet at rest: ${out.rest}`);
    await p.locator('#sound').click();
    await wait(p, 500);
    await is(p, { ctx: 'suspended', on: 'false', wait: false }, 'switched off');
    await p.mouse.click(700, 60);
    await wait(p, 300);
    await is(p, { ctx: 'suspended' }, 'a click after switching off');
    await p.reload();
    await p.waitForSelector('.gl');
    await wait(p, 300);
    await p.mouse.click(1200, 820);
    await wait(p, 300);
    await is(p, { made: 0, on: 'false', wait: false }, 'off is forgotten');
    await p.focus('#sound');
    await p.keyboard.press('Space');
    await wait(p, 400);
    await is(p, { ctx: 'running', on: 'true' }, 'on again with a key');
    await p.reload();
    await p.waitForSelector('.gl');
    await is(p, { on: 'true' }, 'on is forgotten');
    out.key = (await first({}, (p) => p.keyboard.press('ArrowDown')))[2];
    out.onSwitch = (await first({}, (p) => p.mouse.click(1340, 24)))[2];
    {
      const [, says, took] = await first({ viewport: { width: 390, height: 844 }, ...M }, async (p) => {
        const f = await p.context().newCDPSession(p);
        await f.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300 }] });
        await f.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      });
      out.touch = says;
      out.tap = took;
    }
    const free = await chromium.launch({
        channel: 'chrome',
        headless: true,
        args: [...flags.filter((q) => !/autoplay/.test(q)), '--autoplay-policy=no-user-gesture-required'],
      }),
      q = await (await free.newContext({ viewport: { width: 1440, height: 900 }, ...LESS })).newPage();
    await q.addInitScript(spy);
    await q.goto(url);
    await q.waitForSelector('.gl');
    await wait(q, 1200);
    await is(q, { made: 1, ctx: 'running', wait: false }, 'a browser that lets the page play at once');
    await free.close();
    return out;
  },
  // a machine that cannot keep up draws fewer dots while things move, all of them as soon as they lie still, and all of them again once it can
  dots: async () => {
    const p = await open(2560, 1300, 'full', { deviceScaleFactor: 1.5 }),
      S = () =>
        R(p, () => ({
          level: window.__taut.S.level,
          plain: window.__taut.S.plain,
          keep: window.__taut.keep.level,
          wide: document.querySelector('#rope').width,
        })),
      out = {},
      shake = async (sec) => {
        const [x, y] = await ring(p, 'taut');
        await p.mouse.move(x, y);
        await p.mouse.down();
        const t = Date.now();
        for (let i = 0; Date.now() - t < sec * 1000; i++) {
          await p.mouse.move(x + 200 * Math.sin(i / 4), y + 60 * Math.cos(i / 5));
          await wait(p, 16);
        }
        const s = await S();
        await p.mouse.up();
        await wait(p, 200);
        for (
          let k = 0;
          k < 30 &&
          !(await R(p, () => {
            const a = window.__taut.stat.drawn;
            return new Promise((r) => setTimeout(() => r(window.__taut.stat.drawn === a), 300));
          }));
          k++
        );
        return [s, await S()];
      };
    await go(p, 'taut', 0, NOCARD ? 6000 : undefined);
    must((await S()).wide === 3840, `not every dot: ${JSON.stringify(await S())}`);
    if (NOCARD) {
      const [a] = await shake(4);
      await wait(p, 1500); // the full picture waits for a moment of stillness
      const b1 = await S();
      must(a.plain && !b1.plain && b1.level === 1 && b1.wide === 3840, `not every dot at rest: ${JSON.stringify(b1)}`);
      return `${a.level.toFixed(2)} moving, ${b1.level} still`;
    }
    await R(p, () => {
      const S = window.__taut.S,
        d = S.draw;
      window.__slow = (l) => 45 * l * l;
      S.draw = () => {
        const t = performance.now();
        d();
        while (performance.now() - t < window.__slow(S.level));
      };
    });
    const [a, b1] = await shake(9);
    out.slow = `${a.level} moving, ${b1.level} still`;
    must(a.level < 1 && b1.level === 1 && b1.wide === 3840, `slow: ${out.slow}`);
    await R(p, () => {
      window.__slow = () => 0;
    });
    await wait(p, 15000);
    const [c, d] = await shake(2);
    out.again = `${c.level} moving, ${d.level} still`;
    must(c.level === 1 && !c.plain && d.level === 1 && !d.plain, `does not recover: ${out.again}`);
    await R(p, () => {
      window.__slow = () => 40;
    });
    const [e, f] = await shake(9);
    out.other = `${e.level} moving, ${f.level} still`;
    must(e.level === 1 && !e.plain && f.level === 1, `gives up dots for nothing: ${out.other}`);
    return out;
  },
  // how bright each part of the screen is, frame by frame, through the fastest scroll a wheel can do. A flash is a pair of opposite changes of 10% over a quarter of the screen
  flashes: () =>
    both(async (m) => {
      const p = await open(1440, 900, m),
        s = await p.context().newCDPSession(p),
        F = [];
      s.on('Page.screencastFrame', (f) => {
        F.push([f.metadata.timestamp, f.data]);
        s.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      });
      await s.send('Page.startScreencast', { format: 'jpeg', quality: 40, maxWidth: 320, maxHeight: 200 });
      await p.mouse.move(700, 450);
      for (let i = 0; i < 60; i++) {
        await p.mouse.wheel(0, 240);
        await wait(p, 45);
      }
      await wait(p, 600);
      await s.send('Page.stopScreencast');
      const worst = await R(
        p,
        async (F) => {
          const g = [];
          for (const [t, d] of F) {
            const i = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + d)).blob()),
              c = new OffscreenCanvas(16, 10).getContext('2d');
            c.imageSmoothingQuality = 'high';
            c.drawImage(i, 0, 0, 16, 10);
            const q = c.getImageData(0, 0, 16, 10).data,
              l = [];
            for (let k = 0; k < q.length; k += 4) {
              const f = (v) => {
                v /= 255;
                return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
              };
              l.push(0.2126 * f(q[k]) + 0.7152 * f(q[k + 1]) + 0.0722 * f(q[k + 2]));
            }
            g.push([t, l]);
          }
          const turns = [];
          for (let k = 0; k < 160; k++) {
            let ext = g[0][1][k],
              dir = 0;
            for (const [t, l] of g) {
              const v = l[k];
              if (dir >= 0 && v > ext) ext = v;
              else if (dir <= 0 && v < ext) ext = v;
              if (Math.abs(v - ext) >= 0.1) {
                const nd = v > ext ? 1 : -1;
                if (nd !== dir) {
                  turns.push([t, k, nd]);
                  dir = nd;
                }
                ext = v;
              }
            }
          }
          let most = 0;
          for (const [t0] of g) {
            const n = new Map();
            for (const [t, k] of turns) if (t >= t0 && t < t0 + 1) n.set(k, (n.get(k) || 0) + 1);
            const each = [...n.values()].sort((a, c) => c - a);
            most = Math.max(most, Math.floor((each[39] || 0) / 2));
          }
          return { frames: g.length, most };
        },
        F,
      );
      must(worst.most <= 3, `${m}: ${JSON.stringify(worst)}`);
      return [m, 'most flashes in any second over a quarter of the screen', worst.most, 'frames', worst.frames];
    }),
  // letters against whatever is next to them: wall, shadow, rope behind
  contrast: async () => {
    const out = {};
    await Promise.all(
      SIZES.map(async ([w, h]) => {
        const p = await open(w, h, 'calm', w < 700 ? { hasTouch: true, isMobile: true } : {});
        for (const id of IDS)
          for (const pulled of ['taut', 'stop', 'grip', 'slip'].includes(id) ? [0, 1] : [0]) {
            if (pulled) {
              await R(p, (id) => document.querySelector(`#${id} [data-act]`).click(), id);
              await settle(p, id);
            } else {
              await go(p, id, 0, 0);
              await settle(p, id);
            }
            const shot = (await p.screenshot()).toString('base64');
            const r = await R(
              p,
              async ([shot, id]) => {
                const T = window.__taut,
                  V = T.V,
                  s = T.stops.find((q) => q.id === id),
                  g = T.S.gl.getContext(),
                  rd = () => {
                    T.S.draw();
                    const W = g.drawingBufferWidth,
                      H = g.drawingBufferHeight,
                      d = new Uint8Array(W * H * 4);
                    g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, d);
                    return [d, W, H];
                  };
                const [all, W, H] = rd();
                s.rope.visible = false;
                const gd = s.guide?.visible;
                if (s.guide) s.guide.visible = false;
                const { onWall, onLetters } = s.rope,
                  was = [onWall.visible, onLetters.visible];
                onWall.visible = onLetters.visible = false;
                const [bare] = rd();
                [onWall.visible, onLetters.visible] = was;
                s.rope.visible = true;
                if (s.guide) s.guide.visible = gd;
                T.S.draw();
                const k = W / V.w,
                  lum = (d, i) => {
                    const f = (v) => {
                      v /= 255;
                      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
                    };
                    return 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]);
                  };
                const letter = (i) => bare[i] > 200 && bare[i + 1] > 200,
                  lit = (i) => all[i] > 160 && all[i + 1] > 170 && all[i + 2] > 170; // left out: the soft edge of the letters themselves, and rope that lies in front of the word (that is the rope covering it, not a background)
                const e2 = Math.max(2, Math.round(2 * k)),
                  near = (j) => {
                    for (const o of [
                      0,
                      4 * e2,
                      -4 * e2,
                      4 * W * e2,
                      -4 * W * e2,
                      4 * (W + 1) * e2,
                      -4 * (W + 1) * e2,
                      4 * (W - 1) * e2,
                      -4 * (W - 1) * e2,
                    ])
                      if (bare[j + o] > 60 && bare[j + o + 1] > 90) return true;
                    return false;
                  },
                  solid = (i) => letter(i + 4) && letter(i - 4) && letter(i + 4 * W) && letter(i - 4 * W);
                let inFront = 0;
                const Q = s.line.x,
                  front = (x, y) => {
                    const u = V.unit * s.z,
                      X = (x / k - V.w / 2) / u,
                      Yy = (s.pg.top + V.h / 2 - (H - y) / k) / u;
                    let z = -9;
                    for (let i = 0; i < s.line.n; i++) {
                      if (Math.hypot(Q[3 * i] - X, Q[3 * i + 1] - Yy) < 1.25) z = Math.max(z, Q[3 * i + 2]);
                    }
                    return z > 0.2;
                  };
                let n = 0,
                  low = 0,
                  worst = 99;
                const step = Math.round(5 * k),
                  hist = [];
                const y1 = H - Math.min(H, Math.round(V.h * k));
                for (let y = Math.max(step, y1); y < H - step; y += 2)
                  for (let x = step; x < W - step; x += 2) {
                    const i = 4 * (y * W + x);
                    if (!letter(i) || !lit(i)) continue;
                    for (const [dx, dy] of [
                      [step, 0],
                      [-step, 0],
                      [0, step],
                      [0, -step],
                    ]) {
                      const j = i + 4 * (dy * W + dx);
                      if (near(j) || !solid(i)) continue;
                      const fr = front(x + dx, y + dy);
                      if (fr) {
                        inFront++;
                        continue;
                      }
                      const a = lum(all, i),
                        c = lum(all, j),
                        q = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
                      n++;
                      if (q < 4.5) {
                        low++;
                        hist.push([q, (x / k) | 0, ((H - y) / k) | 0, all[j], all[j + 1], all[j + 2]]);
                      }
                      if (q < worst) worst = q;
                    }
                  }
                void shot;
                hist.sort((a, c) => a[0] - c[0]);
                return {
                  n,
                  inFront,
                  low: +((100 * low) / n).toFixed(2),
                  worst: +worst.toFixed(2),
                  at: hist
                    .filter((_, i) => i % Math.ceil(hist.length / 3) === 0)
                    .map((q) => `${q[0].toFixed(1)}@${q[1]},${q[2]} rgb${q.slice(3)}`),
                };
              },
              [shot, id],
            );
            out[`${w} ${id}${pulled ? ' pulled' : ''}`] = r;
          }
      }),
    );
    return out;
  },
  // the page itself with the processor slowed four times
  fps: () => speed(1440, 900, {}),
  // and on a 4K screen at 150%, every dot drawn
  fps4k: () => speed(2560, 1300, { deviceScaleFactor: 1.5 }),
};
const speed = async (w, h, o) => {
  const p = await open(w, h, 'full', o),
    c = await p.context().newCDPSession(p),
    out = {};
  if (!NOCARD) await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); // without the card the processor has enough to do
  const run = (what, act) =>
    Promise.all([
      R(
        p,
        () =>
          new Promise((r) => {
            const t = [];
            let l = performance.now();
            const a = l,
              k = (n) => {
                t.push(n - l);
                l = n;
                n - a < 1800
                  ? requestAnimationFrame(k)
                  : (t.sort((x, y) => x - y),
                    r([Math.round(t.length / 1.8), +t[(t.length * 0.95) | 0].toFixed(1), +t.at(-1).toFixed(1)]));
              };
            requestAnimationFrame(k);
          }),
      ),
      act(),
    ]).then(([f]) => {
      out[what] = `${f[0]} fps, 95% within ${f[1]} ms, worst ${f[2]}`;
      must(f[0] >= (NOCARD ? 45 : 58), `${what}: ${out[what]}`);
    });
  for (const id of ['taut', 'stop', 'grip', 'slip', 'hold']) {
    await go(p, id);
    await run(id + ' drag', async () => {
      const [x, y] = id === 'hold' ? [w * 0.555, h * 0.866] : await ring(p, id);
      await p.mouse.move(x, y);
      await p.mouse.down();
      for (let i = 0; i < 26; i++) {
        await p.mouse.move(x - 160 + 160 * Math.cos(i / 3), Math.min(h - 20, y - 90 * Math.sin(i / 3)));
        await wait(p, 50);
      }
      await p.mouse.up();
    });
    await wait(p, 600);
  }
  await go(p, 'taut', 0, 500);
  for (const part of ['first half', 'second half'])
    await run('scroll, ' + part, async () => {
      for (let i = 0; i < 30; i++) {
        await p.mouse.wheel(0, 200);
        await wait(p, 40);
      }
    });
  out.dots = await R(p, () => window.__taut.keep.level);
  must(NOCARD || out.dots === 1, `drew with fewer dots: ${out.dots}`);
  return out;
};
const names = only ? only.split(',') : Object.keys(jobs),
  ALONE = ['dots', 'fps', 'fps4k'],
  queue = names.filter((n) => !ALONE.includes(n)),
  res = [];
let bad = 0;
const run = async (n) => {
  const t = Date.now();
  let ok = 'ok  ',
    v;
  try {
    v = await jobs[n]();
  } catch (e) {
    ok = 'FAIL';
    bad++;
    v = e.message.slice(0, 5000);
  }
  console.log(
    ok,
    n.padEnd(11),
    `${((Date.now() - t) / 1000).toFixed(0)}s`,
    typeof v === 'string' ? v : JSON.stringify(v),
  );
};
await Promise.all(
  (NOCARD ? [1] : [1, 2, 3, 4]).map(async () => {
    while (queue.length) await run(queue.shift());
  }),
);
for (const n of names.filter((n) => ALONE.includes(n))) {
  for (const c of b.contexts()) await c.close();
  await run(n);
}
console.log(
  err.length ? `CONSOLE:\n${[...new Set(err)].join('\n')}` : 'no console errors or warnings',
  bad ? `| ${bad} failed` : '| all passed',
);
await b.close();
process.exitCode = bad || err.length ? 1 : 0;
