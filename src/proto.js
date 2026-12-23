// Bare rope, no design: proto.html?knot=overhand (or eight, clove, bowline, slip, free). Drag anywhere. T holds it tight.
import { makeStage } from './rope/stage.js';
import { ropeMesh } from './rope/mesh.js';
import { Line } from './rope/line.js';
import { Free, STEP } from './rope/free.js';
import { make } from '../tools/knotlines.mjs';
import { smooth, lengths, lift, drawn } from './rope/curves.js';
import * as topo from './rope/topology.js';
const q = new URLSearchParams(location.search),
  k = q.get('knot') || 'overhand',
  S = makeStage(document.querySelector('canvas')),
  M = ropeMesh(),
  say = document.querySelector('pre');
S.scene.add(M);
const fit = () => {
  S.size(innerWidth, innerHeight, +(q.get('unit') || Math.min(innerHeight / 21.4, innerWidth / 18)));
  S.look(0, +(q.get('y') || 0));
};
addEventListener('resize', fit);
fit();
const m = k === 'free' ? null : make[k](),
  R = m
    ? new Line(m.path, 0.2, { slack: { overhand: 20, eight: 16, clove: 6 }[k] || 0, ...m })
    : new Free(
        smooth(
          [
            [-22, 6.4, 0],
            [-16, 6.4, 0],
            [-11, 6, 0],
          ],
          STEP,
        ),
      );
if (m) q.has('tied') ? R.jump(1) : (R.tie = 1);
const at = (e) => [(e.clientX - innerWidth / 2) / S.unit + S.x, (innerHeight / 2 - e.clientY) / S.unit + S.y];
let hand = null,
  id = null,
  from;
addEventListener('pointerdown', (e) => {
  const [x, y] = at(e),
    g = R.pick(x, y, 2.2);
  if (!g) return;
  from = [x, y];
  id = e.pointerId;
  if (R instanceof Free) {
    if (g.u > R.n - 6 || Math.hypot(x - R.pen[0], y - R.pen[1]) < 3) hand = 'lead';
    return;
  }
  hand = R.grab(g.u, x, y, Math.max(0, g.z));
});
addEventListener('pointermove', (e) => {
  if (e.pointerId !== id || !hand) return;
  const [x, y] = at(e);
  if (hand === 'lead') return R.lead(x, y);
  hand.x = x;
  hand.y = y;
  R.pull(Math.hypot(x - from[0], y - from[1]) / 8);
});
const up = (e) => {
  if (e.pointerId !== id) return;
  id = null;
  if (hand === 'lead') R.rest();
  else if (hand) {
    R.drop();
    R.pull(0);
  }
  hand = null;
};
addEventListener('pointerup', up);
addEventListener('pointercancel', up);
addEventListener('keydown', (e) => {
  if (e.key === 't') R.pull(1);
  if (e.key === 'l') R.pull(0);
});
const stat = (window.stat = { frames: [], work: [], big: 0, drawn: 0 });
let last = performance.now();
const prev = new Float64Array(3 * R.n);
prev.set(R.x);
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  const a = performance.now();
  if (!window.still && R.update(dt)) {
    M.lay(R.x, R.n, (i) => R.at - (R.n - 1 - i) * R.L);
    S.draw();
    stat.drawn++;
  }
  stat.work.push(performance.now() - a);
  stat.frames.push(dt * 1000);
  for (let c = 0; c < prev.length; c++) {
    const d = Math.abs(R.x[c] - prev[c]);
    if (d > stat.big) stat.big = d;
  }
  prev.set(R.x);
  if (!window.still && stat.frames.length % 20 === 0)
    say.textContent = `${k}  closest ${R.R.min.toFixed(3)}  now ${R.R.low.toFixed(3)}  undone steps ${R.R.reverts}  tight ${R.tight.toFixed(2)}  ${R.awake > 0 ? 'awake' : 'asleep'}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.P = { S, M, R, topo, name: () => topo.identify([topo.closed([...R.x])]).name };
window.show = (x) => {
  const c = topo.crossings([x]);
  if (c.length && !q.has('y'))
    S.look(c.reduce((a, k) => a + k.x, 0) / c.length, c.reduce((a, k) => a + k.y, 0) / c.length);
  window.still = true;
  M.lay(x, x.length / 3, lengths(x));
  S.draw();
};
