// A flat drawing of a rope turned into a rope: every place where the line crosses itself gets a strand on top and a strand below.
// Used for the page's own knots and, live, for the one the visitor ties.
const TOP = 1.06; // half the height between two crossing strands (the rope is 2 thick, so 2.12 leaves a hair of air)
// where two flat segments cross: how far along each, or null
const cross = (ax, ay, bx, by, px, py, qx, qy) => {
  const ux = bx - ax,
    uy = by - ay,
    vx = qx - px,
    vy = qy - py,
    den = ux * vy - uy * vx;
  if (Math.abs(den) < 1e-12) return null;
  const s = ((px - ax) * vy - (py - ay) * vx) / den,
    t = ((px - ax) * uy - (py - ay) * ux) / den;
  return s >= 0 && s < 1 && t >= 0 && t < 1 ? [s, t] : null;
};
// every crossing of a flat line x (x, y, z triples), as { a, b, x, y } with a < b counted in points along the line
export function meets(x, from = 0) {
  const n = x.length / 3,
    out = [];
  for (let j = Math.max(2, from); j < n - 1; j++)
    for (let i = 0; i < j - 1; i++) {
      const a = 3 * i,
        b = 3 * j;
      if (Math.abs(x[a] - x[b]) > 2 || Math.abs(x[a + 1] - x[b + 1]) > 2) continue;
      const h = cross(x[a], x[a + 1], x[a + 3], x[a + 4], x[b], x[b + 1], x[b + 3], x[b + 4]);
      if (h)
        out.push({
          a: i + h[0],
          b: j + h[1],
          x: x[a] + (x[a + 3] - x[a]) * h[0],
          y: x[a + 1] + (x[a + 4] - x[a + 1]) * h[0],
        });
    }
  return out;
}
// visits: [{ at, up }] sorted along the line. Heights run smoothly from one crossing to the next and die away outside them.
export function heights(x, visits, step, reach = 4.5) {
  const n = x.length / 3,
    ease = (f) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, f)))) / 2;
  let k = 0;
  for (let i = 0; i < n; i++) {
    while (k < visits.length && visits[k].at <= i) k++;
    const l = visits[k - 1],
      r = visits[k],
      zl = l ? (l.up ? TOP : -TOP) : 0,
      zr = r ? (r.up ? TOP : -TOP) : 0;
    let z;
    if (l && r) {
      const gap = (r.at - l.at) * step;
      if (gap > 2 * reach && true)
        z =
          i - l.at < (r.at - l.at) / 2
            ? zl * (1 - ease(((i - l.at) * step) / reach))
            : zr * (1 - ease(((r.at - i) * step) / reach));
      else z = zl + (zr - zl) * ease((i - l.at) / (r.at - l.at));
    } else z = l ? zl * (1 - ease(((i - l.at) * step) / reach)) : r ? zr * (1 - ease(((r.at - i) * step) / reach)) : 0;
    x[3 * i + 2] = z;
  }
  return x;
}
// rule: a string of o (over) and u (under), one letter per visit in the order the rope makes them. Throws if it contradicts itself.
export function weave(x, step, rule) {
  const V = meets(x)
    .flatMap((m, id) => [
      { at: m.a, id },
      { at: m.b, id },
    ])
    .sort((p, q) => p.at - q.at);
  if (rule.length !== V.length)
    throw Error(`rule has ${rule.length} letters, the line makes ${V.length} visits: ${V.map((v) => v.id).join(' ')}`);
  const seen = {};
  V.forEach((v, i) => {
    v.up = rule[i] === 'o';
    if (v.id in seen && seen[v.id] === v.up)
      throw Error(`crossing ${v.id} is ${v.up ? 'over' : 'under'} twice (${V.map((q) => q.id).join(' ')})`);
    seen[v.id] = v.up;
  });
  return heights(x, V, step);
}
