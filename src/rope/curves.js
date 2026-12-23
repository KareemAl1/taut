// The knots as flat drawings: points of the line (x right, y up, in rope radii) and, for every crossing in the order the rope meets it, o for over
// and u for under. tools/build_knots.mjs turns each into rope and checks what it really is.
const mirror = (half) => [
  ...half
    .slice(1)
    .reverse()
    .map(([x, y]) => [-x, y]),
  ...half,
]; // a drawing that is its own mirror image, from the middle outwards
import { weave } from './diagram.js';
// Squeeze the middle of a drawing, so knot and word fit on one screen; the parts that lead off screen stay where they are.
const pack = (P, sx, sy) => P.map(([x, y]) => (Math.abs(y) > 20 ? [x, y] : [x * sx, y * sy]));
export const drawn = {
  // The pretzel. Ends up and out to both sides, two lobes below.
  overhand: {
    P: mirror([
      [0, 3],
      [-3.6, 2.7],
      [-6.8, 0.6],
      [-7.6, -3],
      [-5.4, -6],
      [-2.4, -5.6],
      [0, -3],
      [2.4, 0.2],
      [4.6, 3],
      [7.6, 5.2],
      [12, 6.2],
      [18, 6.4],
      [26, 6.4],
      [40, 6.4],
    ]),
    rule: 'ouououou'.slice(0, 6),
    hold: 60,
  },
  // Figure eight on a hanging rope: down, round the bottom, across itself, round behind the standing part, back into the first turn.
  eight: {
    P: pack(
      [
        [0, 40],
        [0, 26],
        [0, 16],
        [0, 10],
        [0.2, 6],
        [0.7, 2],
        [2.4, -1.8],
        [3.3, -5],
        [1.8, -8],
        [-1, -8.4],
        [-3.2, -6],
        [-2.8, -2.6],
        [0, 0.4],
        [3, 2.6],
        [4, 5.2],
        [2.4, 7.6],
        [-0.6, 7.9],
        [-3.4, 6.4],
        [-4.6, 3],
        [-4, -0.6],
        [-1.8, -3.6],
        [-0.2, -6.6],
        [0.2, -11],
        [0, -16],
        [0, -26],
        [0, -40],
      ],
      0.9,
      0.7,
    ),
    rule: 'ouououou',
    hold: 60,
  },
  // Bowline. A small turn in the standing part, then the big loop, up through the small turn, round behind the standing part and down again.
  bowline: {
    P: pack(
      [
        [2.6, 44],
        [2.6, 30],
        [2.6, 18],
        [2.7, 11],
        [3.2, 6],
        [3.6, 1.6],
        [2.4, -2.4],
        [-1, -3.8],
        [-4.6, -2.4],
        [-5.6, 1],
        [-3.6, 4.2],
        [0, 5],
        [3.6, 4.4],
        [7, 2.2],
        [8, -3],
        [7.4, -9],
        [4.4, -14.4],
        [0, -16.6],
        [-4.4, -14.4],
        [-6, -10],
        [-4.6, -6.4],
        [-2.8, -3],
        [-1.6, 1],
        [-1.2, 5],
        [-0.6, 9],
        [2.4, 11.8],
        [5.2, 10.2],
        [4.4, 7.8],
        [1.8, 6.6],
        [0.9, 3.6],
        [0.4, 0],
        [-0.3, -3.6],
        [-0.9, -7],
        [-1.2, -10],
      ],
      0.8,
      0.72,
    ),
    rule: 'ouuoouuououoou',
    hold: 60,
  },
  // The pretzel again, but the end turns back and comes out the way it went in, in front of everything.
  slip: {
    P: [
      [-40, 6.4],
      [-26, 6.4],
      [-18, 6.4],
      [-12, 6.2],
      [-7.6, 5.2],
      [-4.6, 3],
      [-2.4, 0.2],
      [0, -3],
      [2.4, -5.6],
      [5.4, -6],
      [7.6, -3],
      [6.8, 0.6],
      [3.6, 2.7],
      [0, 3],
      [-3.6, 2.7],
      [-6.8, 0.6],
      [-7.6, -3],
      [-5.4, -6],
      [-2.4, -5.6],
      [0, -3],
      [2, 0.6],
      [4, 4],
      [7, 8],
      [10, 10.4],
      [12.6, 9.4],
      [12, 6.4],
      [9, 4],
      [6.4, 1.6],
      [4.6, -1.4],
      [4.4, -5],
      [5, -10],
      [5, -20],
      [5, -34],
    ],
    rule: 'ouuoououuo',
    hold: 60,
  },
};
// The clove hitch goes round a post, so it is not a flat drawing: hand-placed points (x, y, and z towards you).
export const rough = {
  // Across the front, round the back, over the first turn on a slant, round the back again, and out under that slanting part, side by side with where it came in.
  clove: [
    [-40, -3, 1.6],
    [-26, -3, 1.6],
    [-14, -2.6, 1.6],
    [-6, -1.2, 1.6],
    [0, 0.4, 1.5],
    [3.4, 1.7, 1],
    [4.6, 2.4, -0.4],
    [2.6, 3, -1.9],
    [0, 3.4, -1.9],
    [-2.6, 3.8, -1.9],
    [-4.6, 4, -0.2],
    [-2.8, 3.2, 2],
    [0, 0.9, 3.8],
    [2.6, -1.6, 2.1],
    [4.6, -3.2, 0],
    [2.6, -4, -1.9],
    [0, -4.2, -1.9],
    [-2.6, -4.2, -1.9],
    [-4.6, -4, 0],
    [-2.6, -3.2, 1.6],
    [0, -1.7, 1.5],
    [1.6, -0.7, 1.5],
    [6, 0.4, 1.6],
    [14, 1, 1.6],
    [26, 1, 1.6],
    [40, 1, 1.6],
  ],
};
// even spacing along a smooth line through the points
export function smooth(P, step) {
  const pts = [],
    n = P.length,
    at = (i) =>
      i < 0 ? P[0].map((v, k) => 2 * v - P[1][k]) : i >= n ? P[n - 1].map((v, k) => 2 * v - P[n - 2][k]) : P[i],
    dist = (a, b) => Math.max(1e-6, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])));
  for (let i = 0; i < n - 1; i++) {
    const a = at(i - 1),
      b = at(i),
      c = at(i + 1),
      d = at(i + 2),
      t1 = dist(a, b),
      t2 = t1 + dist(b, c),
      t3 = t2 + dist(c, d);
    for (let q = 0; q < 24; q++) {
      const t = t1 + ((t2 - t1) * q) / 24;
      pts.push(
        b.map((_, k) => {
          const A1 = a[k] + ((b[k] - a[k]) * t) / t1,
            A2 = b[k] + ((c[k] - b[k]) * (t - t1)) / (t2 - t1),
            A3 = c[k] + ((d[k] - c[k]) * (t - t2)) / (t3 - t2),
            B1 = A1 + ((A2 - A1) * t) / t2,
            B2 = A2 + ((A3 - A2) * (t - t1)) / (t3 - t1);
          return B1 + ((B2 - B1) * (t - t1)) / (t2 - t1);
        }),
      );
    }
  }
  pts.push([...P[n - 1]]);
  return even(pts.flat(), step);
}
// Eases every bend that is tighter than r, where the inside of a rope would fold. The points are `step` apart, and the two at each end stay where they are.
export function supple(x, step, r, times = 40) {
  const n = x.length / 3,
    most = (step * step) / r,
    free = (i) => (i < 2 || i > n - 3 ? 0 : 1);
  for (let q = 0; q < times; q++)
    for (let i = 1; i < n - 1; i++) {
      const a = 3 * i,
        dx = (x[a - 3] + x[a + 3]) / 2 - x[a],
        dy = (x[a - 2] + x[a + 4]) / 2 - x[a + 1],
        dz = (x[a - 1] + x[a + 5]) / 2 - x[a + 2],
        l = 2 * Math.hypot(dx, dy, dz);
      if (l <= most) continue;
      const u = free(i - 1),
        v = free(i),
        w = free(i + 1),
        k = (1 - most / l) / (v + (u + w) / 4 || 1);
      [dx, dy, dz].forEach((d, c) => {
        x[a + c] += v * k * d;
        x[a - 3 + c] -= (u * k * d) / 2;
        x[a + 3 + c] -= (w * k * d) / 2;
      });
    }
  return x;
}
export const lengths = (x) => {
  const l = [0];
  for (let i = 3; i < x.length; i += 3)
    l.push(l[l.length - 1] + Math.hypot(x[i] - x[i - 3], x[i + 1] - x[i - 2], x[i + 2] - x[i - 1]));
  return l;
};
export function even(x, step, count) {
  const l = lengths(x),
    total = l[l.length - 1],
    n = count || Math.round(total / step) + 1,
    out = new Float64Array(3 * n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(total, count ? i * step : (total * i) / (n - 1));
    while (k < l.length - 2 && l[k + 1] < s) k++;
    const f = (s - l[k]) / (l[k + 1] - l[k] || 1);
    for (let c = 0; c < 3; c++) out[3 * i + c] = x[3 * k + c] + (x[3 * k + 3 + c] - x[3 * k + c]) * f;
  }
  return out;
}
// the drawing as a line in space, points `step` apart
export const lift = ({ P, rule }, step = 0.3) =>
  weave(
    smooth(
      P.map(([x, y]) => [x, y, 0]),
      step,
    ),
    step,
    rule,
  );
