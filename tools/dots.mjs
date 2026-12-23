import { chromium } from 'playwright-core';
const old = process.argv[2] === 'old';
for (const [size, d] of [
  ['2560,1387', 1.5],
  ['2560,1386', 1.5],
  ['1536,863', 1.25],
  ['1920,1040', 1],
]) {
  const b = await chromium.launch({
      channel: 'chrome',
      headless: true,
      ignoreDefaultArgs: ['--hide-scrollbars'],
      args: [
        '--use-angle=d3d11',
        '--ignore-gpu-blocklist',
        `--force-device-scale-factor=${d}`,
        `--window-size=${size}`,
      ],
    }),
    c = await b.newContext({ viewport: null }),
    p = await c.newPage();
  await p.goto('http://127.0.0.1:4332/#debug');
  await p.waitForFunction(() => window.__taut);
  await p.evaluate(() => {
    const l = window.__taut.lenis,
      r = document.getElementById('grip').getBoundingClientRect();
    l.scrollTo(Math.round(r.top + scrollY + 0.8 * (r.height - innerHeight)), { immediate: true, force: true });
  });
  await p.waitForTimeout(5000);
  await p.addStyleTag({ content: '.switches,.note,.ring{visibility:hidden!important}' });
  if (old)
    await p.evaluate(() => {
      const c = document.querySelector('#rope'),
        S = window.__taut.S;
      c.style.width = c.style.height = '';
      S.gl.setPixelRatio(devicePixelRatio);
      S.gl.setSize(S.w, S.h, false);
      S.draw();
    });
  await p.waitForTimeout(300);
  const s = await c.newCDPSession(p),
    shot = (await s.send('Page.captureScreenshot', { format: 'png' })).data;
  console.log(
    old ? 'old' : 'new',
    size,
    d,
    await p.evaluate(async (shot) => {
      const T = window.__taut,
        g = T.S.gl.getContext();
      T.S.draw();
      const W = g.drawingBufferWidth,
        H = g.drawingBufferHeight,
        a = new Uint8Array(W * H * 4);
      g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, a);
      const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob()),
        c = new OffscreenCanvas(i.width, i.height).getContext('2d');
      c.drawImage(i, 0, 0);
      const q = c.getImageData(0, 0, i.width, i.height).data,
        bar = innerWidth - document.documentElement.clientWidth,
        box = document.querySelector('#rope').getBoundingClientRect(),
        res = {
          dpr: devicePixelRatio,
          inner: [innerWidth, innerHeight],
          bar,
          box: [box.width * devicePixelRatio, box.height * devicePixelRatio],
          canvas: [W, H],
          screen: [i.width, i.height],
        };
      let off = 0,
        n = 0,
        worst = 0;
      const mw = Math.min(W, i.width) - 40,
        mh = Math.min(H, i.height) - 2;
      for (let y = 0; y < mh; y++)
        for (let x = 0; x < mw; x++) {
          const k = 4 * (y * i.width + x),
            j = 4 * ((H - 1 - y) * W + x),
            e = Math.max(Math.abs(q[k] - a[j]), Math.abs(q[k + 1] - a[j + 1]), Math.abs(q[k + 2] - a[j + 2]));
          n++;
          if (e > 6) off++;
          if (e > worst) worst = e;
        }
      res.different = ((100 * off) / n).toFixed(3) + '%';
      res.worst = worst;
      return JSON.stringify(res);
    }, shot),
  );
  await b.close();
}
