// Which knot is this, really? Works on the rope's centre line, not on the picture.
// Close the rope into a ring (far above everything), look along z, list the crossings, and take the Alexander polynomial's value at a few whole
// numbers. Those values do not change however the rope is bent, only if it is cut or passes through itself. At -1 it is the knot determinant.
const S = 3; // numbers per point

export function closed(pts) {
  // open rope to ring: up from the end, across above everything, down to the start
  let top = -Infinity;
  for (let i = 2; i < pts.length; i += S) top = Math.max(top, pts[i]);
  top += 5;
  const n = pts.length,
    a = [...pts];
  a.push(pts[n - 3] + 1e-4, pts[n - 2] + 2e-4, top, pts[0] + 1e-4, pts[1] - 2e-4, top);
  return a;
}

// rings: arrays of x, y, z, each one closed. Returns every crossing in the view along z.
export function crossings(rings) {
  const seg = [];
  rings.forEach((r, c) => {
    const n = r.length / S;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      seg.push([c, i, r[i * S], r[i * S + 1], r[i * S + 2], r[j * S], r[j * S + 1], r[j * S + 2]]);
    }
  });
  const out = [];
  for (let i = 0; i < seg.length; i++)
    for (let j = i + 1; j < seg.length; j++) {
      const [ca, ia, ax, ay, az, bx, by, bz] = seg[i],
        [cb, ib, px, py, pz, qx, qy, qz] = seg[j];
      if (
        Math.max(ax, bx) < Math.min(px, qx) ||
        Math.max(px, qx) < Math.min(ax, bx) ||
        Math.max(ay, by) < Math.min(py, qy) ||
        Math.max(py, qy) < Math.min(ay, by)
      )
        continue;
      if (ca === cb && (Math.abs(ia - ib) === 1 || Math.abs(ia - ib) === rings[ca].length / S - 1)) continue;
      const ux = bx - ax,
        uy = by - ay,
        vx = qx - px,
        vy = qy - py,
        den = ux * vy - uy * vx;
      if (Math.abs(den) < 1e-14) continue;
      const s = ((px - ax) * vy - (py - ay) * vx) / den,
        t = ((px - ax) * uy - (py - ay) * ux) / den;
      if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
      const zi = az + (bz - az) * s,
        zj = pz + (qz - pz) * t,
        A = { c: ca, at: ia + s },
        B = { c: cb, at: ib + t },
        iOver = zi > zj;
      out.push({
        over: iOver ? A : B,
        under: iOver ? B : A,
        sign: Math.sign(iOver ? den : -den),
        x: ax + ux * s,
        y: ay + uy * s,
        gap: Math.abs(zi - zj),
      });
    }
  return out;
}

// exact determinant of a whole-number matrix (Bareiss)
function det(m) {
  const n = m.length;
  if (!n) return 1n;
  let sign = 1n,
    prev = 1n;
  m = m.map((r) => r.map(BigInt));
  for (let k = 0; k < n - 1; k++) {
    if (m[k][k] === 0n) {
      const s = m.findIndex((r, i) => i > k && r[k] !== 0n);
      if (s < 0) return 0n;
      [m[k], m[s]] = [m[s], m[k]];
      sign = -sign;
    }
    for (let i = k + 1; i < n; i++)
      for (let j = k + 1; j < n; j++) m[i][j] = (m[i][j] * m[k][k] - m[i][k] * m[k][j]) / prev;
    prev = m[k][k];
  }
  return sign * m[n - 1][n - 1];
}

// Alexander polynomial at t, up to sign and powers of t
export function alexander(rings, t, X = crossings(rings)) {
  const start = [],
    cuts = rings.map((_, c) => X.filter((x) => x.under.c === c).sort((a, b) => a.under.at - b.under.at));
  let arcs = 0;
  cuts.forEach((l, c) => {
    start[c] = arcs;
    arcs += Math.max(1, l.length);
  });
  const arc = (c, at) => {
    const l = cuts[c];
    if (!l.length) return start[c];
    let k = 0;
    while (k < l.length && l[k].under.at < at) k++;
    return start[c] + (k % l.length);
  };
  const M = X.map((x) => {
    const r = new Array(arcs).fill(0),
      l = cuts[x.under.c],
      k = l.indexOf(x),
      into = start[x.under.c] + k,
      out = start[x.under.c] + ((k + 1) % l.length),
      over = arc(x.over.c, x.over.at);
    r[over] += 1 - t;
    if (x.sign > 0) {
      r[into] += t;
      r[out] -= 1;
    } else {
      r[out] += t;
      r[into] -= 1;
    }
    return r;
  });
  while (M.length < arcs) M.push(new Array(arcs).fill(0));
  let d = det(M.slice(0, -1).map((r) => r.slice(0, -1)));
  if (d < 0n) d = -d;
  const T = BigInt(Math.abs(t));
  if (T > 1n) while (d && d % T === 0n) d /= T;
  return Number(d);
}
export const print = (rings) => {
  const X = crossings(rings);
  return [-1, 2, 3].map((t) => alexander(rings, t, X));
};

// Known values, from the published Alexander polynomials (see REFERENCES.md): coefficients from the constant term up
const table = {
  '0_1': [1],
  '3_1': [1, -1, 1],
  '4_1': [1, -3, 1],
  '5_1': [1, -1, 1, -1, 1],
  '5_2': [2, -3, 2],
  '6_1': [2, -5, 2],
  '6_2': [1, -3, 3, -3, 1],
  '6_3': [1, -3, 5, -3, 1],
  '7_1': [1, -1, 1, -1, 1, -1, 1],
  '7_2': [3, -5, 3],
  '7_3': [2, -3, 3, -3, 2],
  '7_4': [4, -7, 4],
  '7_5': [2, -4, 5, -4, 2],
  '7_6': [1, -5, 7, -5, 1],
  '7_7': [1, -5, 9, -5, 1],
};
const at = (p, t) => {
  let v = Math.abs(p.reduceRight((a, c) => a * t + c, 0));
  const T = Math.abs(t);
  if (T > 1) while (v && v % T === 0) v /= T;
  return v;
};
const known = new Map();
for (const [k, p] of Object.entries(table)) known.set([-1, 2, 3].map((t) => at(p, t)).join(), k);
for (const [a, b] of [
  ['3_1', '3_1'],
  ['3_1', '4_1'],
  ['4_1', '4_1'],
  ['3_1', '5_1'],
  ['3_1', '5_2'],
]) {
  const v = [-1, 2, 3]
    .map((t) => {
      let q = at(table[a], t) * at(table[b], t);
      const T = Math.abs(t);
      if (T > 1) while (q % T === 0) q /= T;
      return q;
    })
    .join();
  if (!known.has(v)) known.set(v, a + '#' + b);
}
export function identify(rings) {
  const v = print(rings);
  return { v, name: known.get(v.join()) || null, det: v[0] };
}

export function linking(a, b) {
  let l = 0;
  for (const x of crossings([a, b])) if (x.over.c !== x.under.c) l += x.sign;
  return l / 2;
}

// smallest distance between parts of the line more than `apart` along it
export function clearance(x, apart = 4.2) {
  const n = x.length / S,
    seg = (i) => [
      x[i * S],
      x[i * S + 1],
      x[i * S + 2],
      x[i * S + 3] - x[i * S],
      x[i * S + 4] - x[i * S + 1],
      x[i * S + 5] - x[i * S + 2],
    ],
    len = [0];
  for (let i = 0; i < n - 1; i++) {
    const s = seg(i);
    len.push(len[i] + Math.hypot(s[3], s[4], s[5]));
  }
  let best = Infinity,
    at = [0, 0];
  for (let i = 0; i < n - 1; i++) {
    const [ax, ay, az, ux, uy, uz] = seg(i);
    for (let j = i + 1; j < n - 1; j++) {
      if (len[j] - len[i + 1] < apart - 1.7) continue;
      const [bx, by, bz, vx, vy, vz] = seg(j);
      if (Math.abs(bx - ax) > 5 + best || Math.abs(by - ay) > 5 + best) continue;
      const ox = ax - bx,
        oy = ay - by,
        oz = az - bz,
        A = ux * ux + uy * uy + uz * uz,
        B = ux * vx + uy * vy + uz * vz,
        C = vx * vx + vy * vy + vz * vz,
        E = ux * ox + uy * oy + uz * oz,
        F = vx * ox + vy * oy + vz * oz,
        den = A * C - B * B;
      let s = den > 1e-9 ? Math.min(1, Math.max(0, (B * F - C * E) / den)) : 0.5,
        t = (B * s + F) / C;
      if (t < 0) {
        t = 0;
        s = Math.min(1, Math.max(0, -E / A));
      } else if (t > 1) {
        t = 1;
        s = Math.min(1, Math.max(0, (B - E) / A));
      }
      if (len[j] + t * (len[j + 1] - len[j]) - len[i] - s * (len[i + 1] - len[i]) < apart) continue;
      const d = Math.hypot(ox + ux * s - vx * t, oy + uy * s - vy * t, oz + uz * s - vz * t);
      if (d < best) {
        best = d;
        at = [i + s, j + t];
      }
    }
  }
  return { d: best, at };
}
