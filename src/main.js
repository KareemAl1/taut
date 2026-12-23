import gsap from 'gsap';
import Lenis from 'lenis';
import { makeStage } from './rope/stage.js';
import { loadType } from './type.js';
import { clamp, mix } from './maths.js';
import { Taut } from './stops/taut.js';
import { Halt } from './stops/stop.js';
import { Grip } from './stops/grip.js';
import { Slip } from './stops/slip.js';
import { Hold } from './stops/hold.js';
import { Yours } from './stops/yours.js';
import { Last } from './stops/last.js';
import { Link, ways } from './links.js';
import { Line } from './rope/line.js';
import { chooseMotion, isCalm, onMotion } from './motion.js';
import * as sound from './sound.js';
import { keeper } from './quality.js';
import tallness from './stills.json';
const HERE = import.meta.env.BASE_URL;
const $ = (q, r = document) => r.querySelector(q),
  root = document.documentElement,
  canvas = $('#rope'),
  bandEl = $('.switches');
let bandW = 0;
const band = () => {
  bandW = bandEl.offsetWidth;
};

/* ---- the switches ---- */
const mo = $('#motion'),
  so = $('#sound'),
  paint = () => {
    mo.setAttribute('aria-checked', !isCalm());
    so.setAttribute('aria-checked', sound.isOn());
    root.classList.toggle('is-waiting', sound.isWaiting());
    band();
  };
mo.addEventListener('click', () => chooseMotion(!isCalm()));
$('#fullplease').addEventListener('click', () => {
  chooseMotion(false);
  mo.focus({ preventScroll: true });
});
so.addEventListener('click', sound.press);
paint();

const soon = (p, ms) => Promise.race([p, new Promise((f) => setTimeout(f, ms))]);
let S = null;
// without WebGL every stop shows a still of itself, taken from this page
function stills() {
  root.classList.add('no-gl');
  root.classList.remove('gl');
  for (const el of document.querySelectorAll('.stage, .strip')) {
    if (el.querySelector('.still')) continue;
    const id = el.closest('.stop, footer').id,
      p = document.createElement('picture');
    p.innerHTML = `<source media="(min-aspect-ratio: 1/1) and (min-width: 700px)" srcset="${HERE}still/${id}-wide.webp" width="2400" height="${tallness[id + '-wide']}"><img class="still" src="${HERE}still/${id}-tall.webp" width="780" height="${tallness[id + '-tall']}" alt="" ${id === 'taut' ? '' : 'loading="lazy"'}>`;
    el.prepend(p);
  }
}
// the page is painted first, then the graphics card is asked for
const type = loadType(HERE + 'letters.json');
type.catch(() => {});
requestAnimationFrame(() =>
  setTimeout(() => {
    try {
      S = makeStage(canvas);
    } catch {
      S = null;
    }
    if (!S) {
      stills();
      onMotion((calm, flip) => {
        flip();
        paint();
      });
    } else
      Promise.all([type, soon(document.fonts.load('17px Anybody'), 700)]).then(start, () => {
        stills();
        onMotion((calm, flip) => {
          flip();
          paint();
        });
      });
  }),
);

async function start() {
  /* ---- the rope ---- */
  const V = { w: 0, h: 0, unit: 40, band: 52, calm: isCalm(), wide: true },
    kinds = { taut: Taut, stop: Halt, grip: Grip, slip: Slip, hold: Hold, yours: Yours },
    stops = [...document.querySelectorAll('.stop')].map((el) => new kinds[el.id](el, sound.play));
  const [taut, stop, grip, slip, hold, yours] = stops;
  stops.push(new Last($('#end'), sound.play, yours));
  for (const s of stops) {
    s.pg = { T: 0, H: 0, top: 9e9, on: false, here: null, left: null };
    S.scene.add(s.group);
    s.group.visible = false;
  }
  // the rope between the stops; y = 0 is where the lower stop begins
  const links = [
    new Link(taut, stop, { to: true }, ways.fromTheRight),
    new Link(stop, grip, { from: true }, ways.outToTheLeft),
    new Link(grip, slip, {}, ways.acrossTheBack),
    new Link(slip, hold, { from: true, to: true }, ways.longWayRound),
  ];
  links.forEach((l) => {
    S.scene.add(l.group);
    l.group.visible = false;
  });

  const keep = keeper(S.byProcessor);
  let lenis = null,
    dirty = true,
    tall = 0;
  const smooth = (on) => {
    lenis?.destroy();
    lenis = on ? new Lenis({ autoRaf: false, lerp: 0.12, respectReducedMotion: false }) : null;
  };
  addEventListener(
    'keydown',
    (e) => {
      if (
        lenis?.isScrolling === 'smooth' &&
        ['End', 'Home', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)
      )
        lenis.reset();
    },
    true,
  );

  /* ---- sizes: measured here and nowhere else ---- */
  const measure = () => {
    V.calm = isCalm();
    canvas.style.width = canvas.style.height = '';
    V.w = root.clientWidth;
    V.h = taut.stage.offsetHeight;
    tall = canvas.offsetHeight;
    V.wide = V.w / V.h > 1 && V.w >= 700;
    V.unit = Math.min(V.h / 25, V.w / 22);
    V.band = bandEl.offsetHeight;
    V.edge = parseFloat(getComputedStyle(root).getPropertyValue('--edge')) || 26;
    V.ring = taut.ring.offsetWidth / 2 + 3;
    S.size(V.w, tall, V.unit);
    S.look(0, -(tall - V.h) / 2 / V.unit);
    keep.fit(V.w * tall * S.most() ** 2);
    for (const s of stops) {
      s.stale = true;
      s.pg.on = s.group.visible = false;
      s.pg.tag = s.ring?.querySelector('b')?.offsetWidth || 0;
    }
    place();
  };
  // where every stop is on the page
  const place = () => {
    V.page = document.body.offsetHeight;
    for (const s of stops) {
      const r = s.el.getBoundingClientRect();
      s.pg.T = Math.round(r.top + scrollY);
      s.pg.H = r.height;
    }
    dirty = true;
  };
  // a stop is built when it is needed, or in a quiet moment before that
  const ready = (s) => {
    if (!s.stale) return;
    if (s === stops[6]) ready(yours);
    s.stale = false;
    s.fit(V);
  };
  let quiet = 0;
  let sized = 0;
  const sizes = new ResizeObserver(() => {
    clearTimeout(sized);
    sized = setTimeout(() => {
      if (
        root.clientWidth !== V.w ||
        taut.stage.offsetHeight !== V.h ||
        Math.abs(canvas.offsetHeight - tall) > 1 ||
        isCalm() !== V.calm
      )
        measure();
      else if (document.body.offsetHeight !== V.page) place(); // a longer line of text somewhere; the ropes stay as they are
    }, 120);
  });
  sizes.observe(taut.stage);
  sizes.observe(document.body);
  addEventListener('resize', () => {
    clearTimeout(sized);
    sized = setTimeout(measure, 120);
  });
  // Keys: a link to a knot, or a button reached with Tab, shows the knot tied, with its whole word in the picture.
  const show = (s) => {
    const y = s.pg.T + (V.calm || s === taut ? 0 : (s === yours ? 0.3 : 0.72) * (s.pg.H - V.h));
    lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
  };
  addEventListener('click', (e) => {
    const s = stops.find((q) => !q.flow && '#' + q.id === e.target.closest?.('a')?.hash);
    if (!s || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    show(s);
    (s.tip && !s.tip.hidden ? s.tip : s.act).focus({ preventScroll: true });
  });
  addEventListener('focusin', (e) => {
    const s = stops.find((q) => !q.flow && q.el.contains(e.target));
    if (!s || !e.target.matches(':focus-visible')) return;
    const at = scrollY - s.pg.T,
      room = V.calm ? 0.1 * V.h : 0;
    if (at < -room || at > s.pg.H - V.h + room || !s.done) show(s);
  });
  // the window can move to a screen with more dots, or be zoomed, without changing size
  const watch = () =>
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        measure();
        watch();
      },
      { once: true },
    );
  watch();
  // changing version keeps the visitor at the same stop
  onMotion((calm, flip) => {
    const at = stops.findLast((s) => s.pg.T <= scrollY + V.h / 2) || taut,
      f = clamp((scrollY - at.pg.T) / Math.max(1, at.pg.H - V.h));
    flip();
    paint();
    smooth(!calm);
    measure();
    const y = at.pg.T + (calm ? 0 : Math.min(f || 0.5, 0.6) * (at.pg.H - V.h) * (at === taut ? 0 : 1));
    lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
  });

  /* ---- hands ---- */
  let hold1 = null,
    wait = null,
    mouse = null;
  const spot = (s, e) => [(e.clientX - V.w / 2) / V.unit / s.z, (s.pg.top + V.h / 2 - e.clientY) / V.unit / s.z],
    find = (e) => stops.find((s) => s.pg.on && e.clientY >= s.pg.top && e.clientY < s.pg.top + (s.flow ? s.pg.H : V.h));
  const take = (s, p, e) => {
    const [x, y] = spot(s, e);
    s.grab(p, x, y);
    if (!s.held) return;
    hold1 = { s, id: e.pointerId };
    s.el.classList.add('is-used', 'is-held');
    root.classList.add('is-holding');
    try {
      root.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer may be gone already */
    }
  };
  const free = () => {
    clearTimeout(wait?.t);
    wait = null;
    if (!hold1) return;
    hold1.s.drop();
    hold1.s.el.classList.remove('is-held');
    root.classList.remove('is-holding');
    hold1 = null;
  };
  addEventListener('pointerdown', (e) => {
    if (e.button || hold1) return;
    const ring = e.target.closest('.ring'),
      s = find(e);
    if (!s || (!ring && e.target.closest('.note, .switches, a, button'))) return;
    const [x, y] = spot(s, e),
      touch = e.pointerType !== 'mouse',
      p = s.pick(x, y, ring ? 5 : touch ? 26 / V.unit + 1 : 1.5);
    if (!p) return;
    if (ring || !touch) {
      if (!ring) e.preventDefault();
      return take(s, p, e);
    }
    // a finger on bare rope: held still for a moment, or moved sideways, it takes hold; moved up or down, the page scrolls
    const me = (wait = { id: e.pointerId, x: e.clientX, y: e.clientY, s, p, e }),
      still = () => {
        if (wait !== me) return;
        wait = null;
        take(s, p, e);
      };
    me.t = setTimeout(() => requestAnimationFrame(() => setTimeout(still)), 250); // one more frame, so a swipe that is stuck behind a slow moment is heard first
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') mouse = e;
    if (wait && e.pointerId === wait.id) {
      const dx = Math.abs(e.clientX - wait.x),
        dy = Math.abs(e.clientY - wait.y);
      if (Math.hypot(dx, dy) > 9) {
        clearTimeout(wait.t);
        const w = wait;
        wait = null;
        if (dx > dy * 1.6) take(w.s, w.p, w.e);
      }
    }
    if (hold1 && e.pointerId === hold1.id) hold1.s.drag(...spot(hold1.s, e));
  });
  for (const n of ['pointerup', 'pointercancel'])
    addEventListener(n, (e) => {
      if (wait?.id === e.pointerId || hold1?.id === e.pointerId) free();
    });
  addEventListener('blur', free);
  addEventListener(
    'touchmove',
    (e) => {
      if (hold1 && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  addEventListener('contextmenu', (e) => {
    if (hold1) e.preventDefault();
  });

  /* ---- one clock ---- */
  let last = 0,
    shown = -1,
    away = null,
    over = null,
    drew = 0,
    still = 0;
  const stat = { drawn: 0, work: 0 };
  function frame(time) {
    const dt = clamp(time - last, 0.001, 0.05);
    last = time;
    lenis?.raf(time * 1000);
    if (document.hidden) return;
    if (++quiet % 8 === 0) {
      const s = stops.find((q) => q.stale);
      if (s) ready(s);
    }
    const y = scrollY,
      h = V.h;
    let busy = dirty || y !== shown,
      pull = 0,
      run = 0;
    dirty = false;
    for (const s of stops) {
      const at = y - s.pg.T;
      s.pg.top = V.calm || s.flow ? -at : at < 0 ? -at : at < s.pg.H - h ? 0 : s.pg.H - h - at;
      const on = s.pg.top < tall && s.pg.top > (s.flow ? -s.pg.H : -h);
      let tied = s === taut || V.calm ? 1 : clamp((at / h + 0.3) / 1.02);
      if (s === hold) tied = Math.max(0.68 * tied, 1.25 * tied - 0.25); // slowly at first, until the rope that came with it is out of the way
      if (on !== s.pg.on) {
        s.pg.on = on;
        s.group.visible = on;
        if (on) {
          ready(s);
          s.tie(s === taut && !V.calm && !s.seen && y < h / 2 ? 0 : tied, true);
          s.was = s.done;
          if (s === taut) s.line.speed = 52;
        } else if (hold1?.s === s) free();
        busy = true;
      }
      // one caption at a time: it leaves with its own word
      const here = V.calm || s.flow || (on && Math.abs(s.pg.top) < (V.wide ? 0.4 : 0.3) * h);
      if (here !== s.pg.here) s.el.classList.toggle('is-here', (s.pg.here = here));
      if (!on) continue;
      s.tie(tied);
      if (s.done) s.seen = true;
      if (s.done !== s.was) {
        s.was = s.done;
        if (s.done && s !== hold && s !== yours && !s.flow) sound.play('set');
      }
      s.group.position.y = -s.pg.top / V.unit;
      if (s.update(dt)) busy = true;
      if (s.line.R.speed > 1 && (s.held || s.line.haul !== s.line.out))
        pull = Math.max(pull, clamp(s.line.R.speed / 48));
      else if (s.line.R.speed > 3 && !s.held) run = Math.max(run, clamp((s.line.R.speed - 3) / 60));
    }
    sound.work(pull, run);
    // lying still, or moving again: how many dots to draw with
    if (!busy) {
      drew = 0;
      still += dt;
      if ((S.level < 1 || S.plain) && still > keep.patience * (hold1 ? 4 : 1)) {
        S.draft(1, false);
        if (S.byProcessor) Line.least = 0.015; // drawing it all again takes long enough to notice, so not for less than half a dot
        paintAll(y, h);
      }
      hover();
      return;
    }
    if (!drew) {
      if (still) keep.again(time);
    } else keep.frame(time - drew, time);
    drew = time;
    still = 0;
    S.draft(keep.level, keep.plain);
    Line.least = 0.002;
    shown = y;
    paintAll(y, h);
    stat.drawn++;
    cover();
    hover();
  }
  function paintAll(y, h) {
    // a rope that comes from a stop above needs to know how that one ended, even if the visitor jumped past it
    const near = (l) => !V.calm && l.next.pg.T - y > -8 * V.unit && l.next.pg.T - y < h + 3 * V.unit;
    for (const l of links) {
      const { prev, joined } = l;
      if (joined.from && near(l) && prev.pg.top <= -h && (!prev.span || !prev.done)) {
        ready(prev);
        prev.tie(1, true);
        prev.draw();
      }
    }
    // where the rope between two stops takes over from the rope of a stop
    const rise = clamp(y - stop.pg.T, 0, stop.pg.H - h) / V.unit;
    stop.seamTop = V.calm ? null : stop.hh + (rise - 4.4) / stop.z;
    stop.seamFoot = V.calm || y <= grip.pg.T - h ? null : -stop.hh; // all of it is its own until the page moves on
    // HOLD comes up from below while SLIP still stands
    slip.seamFoot = V.calm ? null : (slip.pg.top + h / 2 - (hold.pg.T - y)) / V.unit / slip.z;
    hold.seamTop = V.calm ? null : hold.hh - 6.6 / hold.z + clamp(y - hold.pg.T, 0, hold.pg.H - h) / V.unit / hold.z;
    for (const s of stops)
      if (s.pg.on) {
        s.draw();
        ring(s);
      }
    for (const l of links) {
      const seam = l.next.pg.T - y;
      if (near(l)) l.draw(V, seam, clamp((h - seam) / (0.7 * h)));
      else l.group.visible = false;
    }
    // the calm version is a row of framed pictures, so each stop is drawn inside its own edges
    if (V.calm)
      S.frames(stops.filter((s) => s.pg.on).map((s) => ({ group: s.group, top: s.pg.top, h: s.flow ? s.pg.H : h })));
    else S.draw();
  }
  // the ring that shows where to take hold
  function ring(s) {
    if (!s.ring) return;
    let at = s.end ? s.end() : s.done ? s.knob() : null;
    if (at && s.seamFoot !== null && at[1] < s.seamFoot + 1.5) at = null; // that part of the rope already belongs to the next stop
    if (at && s.flow && s.pg.top + V.h / 2 - at[1] * V.unit * s.z < V.band + V.ring) at = null; // it has scrolled up to the switches
    s.ring.classList.toggle('is-on', !!at);
    if (!at) return;
    const x = at[0] * V.unit * s.z,
      y = -at[1] * V.unit * s.z;
    s.ring.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    const left = x + V.w / 2 + Math.max(43, V.ring + 3) + s.pg.tag > V.w - 2;
    if (left !== s.pg.left) s.ring.classList.toggle('is-left', (s.pg.left = left));
  }
  // the switches step aside while words pass under them
  function cover() {
    let hit = false;
    const b = bandEl.offsetHeight + 2,
      l = V.w - bandW;
    for (const s of stops)
      if (s.pg.on) {
        const n = s.C,
          u = V.unit * s.z,
          box = (a, c, t, f) => {
            const x1 = V.w / 2 + c * u,
              y0 = s.pg.top + V.h / 2 - t * u,
              y1 = s.pg.top + V.h / 2 - f * u;
            if (x1 > l && y0 < b && y1 > 0) hit = true;
          };
        box(n.l, n.r, n.t, n.b);
        if (s !== hold)
          for (let i = 0; i < s.word.L.length; i++) {
            const q = s.word.box(i);
            box(q.l, q.r, q.t, q.b);
          }
        else {
          const [, hy] = hold.hook,
            q = hold.word.box(0);
          box(-20, 20, hy + q.t, hy + q.b);
        }
      }
    if (hit !== away) bandEl.classList.toggle('is-away', (away = hit));
  }
  function hover() {
    if (!mouse || hold1) return;
    const s = find(mouse),
      t = mouse.target,
      yes = !!s && !(t.closest && t.closest('.note, .switches, a, button')) && !!s.pick(...spot(s, mouse), 1.5);
    if (yes !== over) root.classList.toggle('is-over-rope', (over = yes));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      free();
      sound.hush();
    } else sound.wake();
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stills();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    root.classList.remove('no-gl');
    root.classList.add('gl');
    measure();
  });

  const early = document.fonts.status === 'loaded';
  smooth(!V.calm);
  measure();
  band();
  sound.start(paint);
  if (!early)
    document.fonts.ready.then(() => {
      band();
      measure();
    });
  ready(taut);
  await soon(S.warm([taut.rope, taut.word.L[0].mesh], [taut.rope]), 1500);
  root.classList.add('gl');
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(frame);
  if (import.meta.env.DEV || location.hash === '#debug')
    window.__taut = {
      S,
      V,
      keep,
      stops,
      links,
      stat,
      get lenis() {
        return lenis;
      },
    };
}
