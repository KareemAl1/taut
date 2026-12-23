// Rope noises, made in the browser from noise and a few oscillators. A creak is what it is in a real rope: hundreds of tiny, uneven slips, ringing in
// something hollow. The rest are short knocks and rubs.
// On from the start. A browser keeps a page silent until it is clicked, tapped or typed on, so that is when the sound comes in,
// unless this browser already lets the page play. The first time it swells up, so nobody jumps.
const KEY = 'taut-sound',
  LOUD = 0.65;
let ctx = null,
  out,
  creak,
  slide,
  noise,
  heard = false,
  want = true,
  tell = () => {};
try {
  want = localStorage.getItem(KEY) !== 'off';
} catch {
  /* storage can be blocked */
}
const hit = (f0, f1, len, vol, type = 'triangle') => {
  const t = ctx.currentTime,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
};
const rub = (f, q, len, vol, rise = 0) => {
  const t = ctx.currentTime,
    s = ctx.createBufferSource(),
    b = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  b.type = 'bandpass';
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(f * 0.4, t + len);
  b.Q.value = q;
  g.gain.setValueAtTime(rise ? 0.0008 : vol, t);
  if (rise) g.gain.linearRampToValueAtTime(vol, t + rise);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  s.connect(b).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + len + 0.02);
};
const calls = {
  hello: () => {
    rub(620, 1.6, 2.2, 0.5, 0.9);
    hit(92, 62, 1.4, 0.18, 'sine');
  },
  set: () => {
    hit(170, 104, 0.12, 0.22);
    rub(760, 1.6, 0.12, 0.16);
  },
  tight: () => {
    hit(150, 88, 0.16, 0.5);
    rub(900, 2, 0.12, 0.3);
  },
  jam: () => {
    hit(96, 46, 0.34, 0.9, 'sine');
    hit(210, 120, 0.09, 0.4);
    rub(500, 1, 0.16, 0.5);
  },
  loose: () => rub(1400, 1.2, 0.4, 0.35),
  snap: () => {
    rub(2600, 0.8, 0.09, 0.9);
    hit(420, 90, 0.2, 0.4);
  },
  drop: () => {
    hit(88, 48, 0.45, 0.5, 'sine');
    rub(300, 2, 0.4, 0.35);
  },
  push: () => rub(420, 2, 0.35, 0.3),
  over: () => hit(520, 330, 0.07, 0.28),
  under: () => hit(300, 190, 0.08, 0.3),
};
// Two seconds of noise, and four seconds of slips: each one a tick of two thousandths of a second, crowding together and thinning out as fibres hold and let go. Both loop.
// Made while the page has nothing else to do, so that the first click does not have to wait for it.
const RATE = 48000;
let made = null;
function grain() {
  if (made) return made;
  const d = new Float32Array(RATE * 2),
    e = new Float32Array(RATE * 4);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  let hold = 1,
    aim = 1;
  for (let i = 0, n = 0; i < e.length - 400; n++) {
    if (n % 9 === 0) aim = 0.45 + Math.random() * 1.5;
    hold += (aim - hold) * 0.22;
    const v = (0.25 + 0.75 * Math.random()) * (0.35 + 0.65 * Math.min(1, hold));
    for (let k = 0; k < 380; k++) e[i + k] += v * Math.exp(-k / 90) * (Math.random() * 1.2 - 0.6 + (k < 14 ? 0.8 : 0));
    i += Math.round((RATE / (34 * hold)) * (0.8 + 0.4 * Math.random()));
  }
  return (made = [d, e]);
}
function build() {
  ctx = new AudioContext();
  ctx.addEventListener('statechange', () => {
    if (!document.hidden) tell();
  });
  out = ctx.createGain();
  out.gain.value = 0;
  const lim = ctx.createDynamicsCompressor();
  out.connect(lim).connect(ctx.destination);
  const [hiss, slips] = grain().map((d) => {
    const q = ctx.createBuffer(1, d.length, RATE);
    q.copyToChannel(d, 0);
    return q;
  });
  noise = hiss;
  {
    const o = ctx.createBufferSource(),
      g = ctx.createGain();
    o.buffer = slips;
    o.loop = true;
    g.gain.value = 0;
    for (const [f, q, v] of [
      [310, 6, 0.9],
      [690, 8, 1],
      [1280, 7, 0.5],
      [2100, 5, 0.16],
    ]) {
      const w = ctx.createBiquadFilter(),
        m = ctx.createGain();
      w.type = 'bandpass';
      w.frequency.value = f;
      w.Q.value = q;
      m.gain.value = v;
      o.connect(w).connect(m).connect(g);
    }
    g.connect(out);
    o.start();
    creak = { o, g };
  }
  {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter(),
      l = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    b.type = 'bandpass';
    b.frequency.value = 500;
    b.Q.value = 0.9;
    l.type = 'lowpass';
    l.frequency.value = 1700;
    g.gain.value = 0;
    s.connect(b).connect(l).connect(g).connect(out);
    s.start();
    slide = { g, b };
  }
}
const to = (p, v, k) => {
  const t = ctx.currentTime;
  p.cancelScheduledValues(t);
  p.setTargetAtTime(v, t, k);
};
async function open() {
  if (!ctx) build();
  await ctx.resume();
  if (!want || document.hidden || ctx.state !== 'running') return;
  to(out.gain, LOUD, heard ? 0.06 : 0.45);
  if (!heard) {
    heard = true;
    calls.hello();
  }
  tell();
}
// May this page play before it is touched? Asked with a silent scrap of sound, because asking with an AudioContext makes the browser complain in the console.
const HUSH = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
async function may() {
  if (navigator.userActivation?.hasBeenActive) return true;
  const p = navigator.getAutoplayPolicy?.('audiocontext');
  if (p) return p === 'allowed';
  const a = new Audio(HUSH);
  try {
    await a.play();
    a.pause();
    return true;
  } catch {
    return false;
  }
}
export const isOn = () => want,
  isWaiting = () => want && ctx?.state !== 'running';
export async function start(changed) {
  tell = changed;
  const go = () => {
    if (isWaiting() && !document.hidden) open().catch(() => {});
  };
  // any click, tap or key brings the sound in; the switch answers for itself
  for (const n of ['pointerdown', 'pointerup', 'keydown'])
    addEventListener(
      n,
      (e) => {
        if (e.target.closest?.('#sound') || navigator.userActivation?.hasBeenActive === false) return;
        go();
      },
      true,
    );
  if (want && (await may())) go();
  else if (want) setTimeout(() => (window.requestIdleCallback || setTimeout)(grain), 1500);
}
// the switch: while the sound is still waiting for a click, this is that click
export function press() {
  const on = !want || isWaiting();
  want = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* as above */
  }
  if (on) open().catch(() => {});
  else if (ctx) {
    to(out.gain, 0, 0.04);
    setTimeout(() => {
      if (!want) ctx.suspend();
    }, 250);
  }
  tell();
}
export const play = (name) => {
  if (want && ctx?.state === 'running') calls[name]?.();
};
// pull: how hard the rope is being worked, run: how fast it runs by itself, both 0 to 1
export const work = (pull, run) => {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime;
  creak.g.gain.setTargetAtTime(pull * 1.5, t, 0.05);
  creak.o.playbackRate.setTargetAtTime(0.7 + pull * 0.75, t, 0.12);
  slide.g.gain.setTargetAtTime(Math.max(run * 0.22, pull * 0.07), t, run || pull ? 0.07 : 0.12);
  slide.b.frequency.setTargetAtTime(380 + run * 620, t, 0.1);
};
export const hush = () => {
    if (ctx?.state === 'running') ctx.suspend();
  },
  wake = () => {
    if (want && heard) open().catch(() => {});
  };
