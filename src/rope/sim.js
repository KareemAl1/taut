// Rope as a chain of short, thick capsules. Position-based, many small steps, everything in units of the rope's radius (so the rope is 2 wide).
//
// Why the rope cannot pass through itself: in one small step no point may move further than STEP, so two parts can close in by at most 2 * STEP.
// If a step would still leave two parts nearer than FLOOR (centre line to centre line), the whole step is thrown away and the pull is let go for a
// moment. FLOOR is far bigger than 2 * STEP, so there is never a step in which two centre lines could swap sides.
export const D = 2,
  FLOOR = 1.3,
  STEP = 0.16;
const near = 4.2; // parts closer than this along the rope are neighbours: their distance is set by bending, not by contact

export class Rope {
  constructor(n, L) {
    this.n = n;
    this.L = L;
    this.x = new Float64Array(3 * n);
    this.p = new Float64Array(3 * n);
    this.v = new Float64Array(3 * n);
    this.t = new Float64Array(3 * n);
    this.tv = new Float64Array(3 * n);
    this.w = new Float64Array(n).fill(1);
    this.pull = new Float64Array(n); // how strongly each point follows its target, 0 to 1
    this.skip = Math.ceil(near / L);
    this.pairs = new Int32Array(24000);
    this.np = 0;
    this.fat = 1;
    this.follow = 0;
    this.gravity = 0;
    this.flat = 0;
    this.bend = 0.35;
    this.mu = 0.25;
    this.drag = 2.2;
    this.stick = 0;
    this.inner = 0;
    this.hands = [];
    this.solids = [];
    this.floor = -Infinity;
    this.ease = 1;
    this.min = 9;
    this.low = 9;
    this.reverts = 0;
    this.steps = 0;
    this.speed = 0;
    this.k = 13;
  }
  set(a) {
    this.x.set(a);
    this.p.set(a);
    this.t.set(a);
    this.v.fill(0);
    this.tv.fill(0);
    this.low = this.min = 9;
    this.ease = 1;
  }
  // every pair of parts that could touch during the next frame
  look(reach) {
    const { x, n, skip, pairs } = this,
      r2 = reach * reach;
    let c = 0;
    for (let i = 0; i < n - 1; i++) {
      const a = 3 * i,
        mx = (x[a] + x[a + 3]) / 2,
        my = (x[a + 1] + x[a + 4]) / 2,
        mz = (x[a + 2] + x[a + 5]) / 2;
      for (let j = i + skip; j < n - 1; j++) {
        const b = 3 * j,
          dx = (x[b] + x[b + 3]) / 2 - mx,
          dy = (x[b + 1] + x[b + 4]) / 2 - my,
          dz = (x[b + 2] + x[b + 5]) / 2 - mz,
          d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < r2) {
          if (c < pairs.length - 1) {
            pairs[c++] = i;
            pairs[c++] = j;
          }
        } else j += Math.max(0, Math.floor((Math.sqrt(d2) - reach) / this.L) - 1); // the rope needs that much length to come back within reach
      }
    }
    this.np = c;
  }
  // push touching parts apart. With solve = false it only measures.
  touch(solve) {
    const { x, p, w, pairs, np, mu } = this,
      wide = D * this.fat;
    let min = 9;
    for (let c = 0; c < np; c += 2) {
      const i = pairs[c],
        j = pairs[c + 1],
        a = 3 * i,
        b = 3 * j;
      const ux = x[a + 3] - x[a],
        uy = x[a + 4] - x[a + 1],
        uz = x[a + 5] - x[a + 2],
        vx = x[b + 3] - x[b],
        vy = x[b + 4] - x[b + 1],
        vz = x[b + 5] - x[b + 2];
      const ox = x[a] - x[b],
        oy = x[a + 1] - x[b + 1],
        oz = x[a + 2] - x[b + 2];
      const A = ux * ux + uy * uy + uz * uz,
        B = ux * vx + uy * vy + uz * vz,
        C = vx * vx + vy * vy + vz * vz,
        E = ux * ox + uy * oy + uz * oz,
        F = vx * ox + vy * oy + vz * oz,
        den = A * C - B * B;
      let s = den > 1e-9 ? (B * F - C * E) / den : 0.5;
      s = s < 0 ? 0 : s > 1 ? 1 : s;
      let t = (B * s + F) / C;
      if (t < 0) {
        t = 0;
        s = -E / A;
        s = s < 0 ? 0 : s > 1 ? 1 : s;
      } else if (t > 1) {
        t = 1;
        s = (B - E) / A;
        s = s < 0 ? 0 : s > 1 ? 1 : s;
      }
      let nx = ox + ux * s - vx * t,
        ny = oy + uy * s - vy * t,
        nz = oz + uz * s - vz * t;
      const d = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (d < min) min = d;
      if (!solve || d >= wide || d < 1e-6) continue;
      const i0 = 1 - s,
        j0 = 1 - t,
        wi = w[i],
        wi1 = w[i + 1],
        wj = w[j],
        wj1 = w[j + 1],
        sum = wi * i0 * i0 + wi1 * s * s + wj * j0 * j0 + wj1 * t * t;
      if (sum < 1e-9) continue;
      const deep = wide - d;
      nx /= d;
      ny /= d;
      nz /= d;
      // friction: take back part of the sideways slip since the start of the step
      let fx = 0,
        fy = 0,
        fz = 0;
      if (mu) {
        const rx = (x[a] - p[a]) * i0 + (x[a + 3] - p[a + 3]) * s - (x[b] - p[b]) * j0 - (x[b + 3] - p[b + 3]) * t,
          ry =
            (x[a + 1] - p[a + 1]) * i0 +
            (x[a + 4] - p[a + 4]) * s -
            (x[b + 1] - p[b + 1]) * j0 -
            (x[b + 4] - p[b + 4]) * t,
          rz =
            (x[a + 2] - p[a + 2]) * i0 +
            (x[a + 5] - p[a + 5]) * s -
            (x[b + 2] - p[b + 2]) * j0 -
            (x[b + 5] - p[b + 5]) * t;
        const rn = rx * nx + ry * ny + rz * nz,
          tx = rx - rn * nx,
          ty = ry - rn * ny,
          tz = rz - rn * nz,
          tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
        if (tl > 1e-9) {
          const f = Math.min(1, (mu * deep) / tl);
          fx = -tx * f;
          fy = -ty * f;
          fz = -tz * f;
        }
      }
      const g = 1 / sum,
        cx = (nx * deep + fx) * g,
        cy = (ny * deep + fy) * g,
        cz = (nz * deep + fz) * g;
      let q = wi * i0;
      x[a] += cx * q;
      x[a + 1] += cy * q;
      x[a + 2] += cz * q;
      q = wi1 * s;
      x[a + 3] += cx * q;
      x[a + 4] += cy * q;
      x[a + 5] += cz * q;
      q = wj * j0;
      x[b] -= cx * q;
      x[b + 1] -= cy * q;
      x[b + 2] -= cz * q;
      q = wj1 * t;
      x[b + 3] -= cx * q;
      x[b + 4] -= cy * q;
      x[b + 5] -= cz * q;
    }
    return min;
  }
  stretch(back) {
    const { x, w, n, L } = this;
    for (let k = 0; k < n - 1; k++) {
      const i = back ? n - 2 - k : k,
        a = 3 * i,
        sum = w[i] + w[i + 1];
      if (!sum) continue;
      const dx = x[a + 3] - x[a],
        dy = x[a + 4] - x[a + 1],
        dz = x[a + 5] - x[a + 2],
        d = Math.sqrt(dx * dx + dy * dy + dz * dz),
        f = (d - L) / d / sum,
        f0 = f * w[i],
        f1 = f * w[i + 1];
      x[a] += dx * f0;
      x[a + 1] += dy * f0;
      x[a + 2] += dz * f0;
      x[a + 3] -= dx * f1;
      x[a + 4] -= dy * f1;
      x[a + 5] -= dz * f1;
    }
  }
  // springy resistance to bending, plus a hard limit: a rope cannot fold tighter than its own thickness
  stiff() {
    const { x, w, n, L, bend } = this,
      fold = 2 * Math.sin(Math.min(1.5, L)) * 1.02;
    for (const s of [1, 3]) {
      const k = s === 1 ? bend : bend * 0.35;
      for (let i = s; i < n - s; i++) {
        const a = 3 * (i - s),
          b = 3 * i,
          c = 3 * (i + s),
          wa = w[i - s],
          wb = w[i],
          wc = w[i + s],
          sum = wa * 0.25 + wb + wc * 0.25;
        if (!sum) continue;
        const f = k / sum,
          dx = ((x[a] + x[c]) / 2 - x[b]) * f,
          dy = ((x[a + 1] + x[c + 1]) / 2 - x[b + 1]) * f,
          dz = ((x[a + 2] + x[c + 2]) / 2 - x[b + 2]) * f;
        x[b] += dx * wb;
        x[b + 1] += dy * wb;
        x[b + 2] += dz * wb;
        x[a] -= dx * wa * 0.5;
        x[a + 1] -= dy * wa * 0.5;
        x[a + 2] -= dz * wa * 0.5;
        x[c] -= dx * wc * 0.5;
        x[c + 1] -= dy * wc * 0.5;
        x[c + 2] -= dz * wc * 0.5;
      }
    }
    for (let i = 1; i < n - 1; i++) {
      const a = 3 * (i - 1),
        c = 3 * (i + 1),
        sum = w[i - 1] + w[i + 1];
      if (!sum) continue;
      const dx = x[c] - x[a],
        dy = x[c + 1] - x[a + 1],
        dz = x[c + 2] - x[a + 2],
        d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d >= fold || d < 1e-6) continue;
      const f = (fold - d) / d / sum,
        f0 = f * w[i - 1],
        f1 = f * w[i + 1];
      x[a] -= dx * f0;
      x[a + 1] -= dy * f0;
      x[a + 2] -= dz * f0;
      x[c] += dx * f1;
      x[c + 1] += dy * f1;
      x[c + 2] += dz * f1;
    }
  }
  step(dt, sub = 8, iter = 2) {
    const { x, p, v, t, tv, w, n } = this,
      MOVE = STEP * this.fat,
      h = dt / sub,
      keep = Math.exp(-this.drag * h);
    this.look(D + this.L + 2 * MOVE * sub + 0.05);
    this.low = 9;
    let fast = 0;
    for (let s = 0; s < sub; s++) {
      this.steps++;
      p.set(x);
      const K = this.k,
        F = this.follow * this.ease,
        I = this.inner;
      if (I)
        for (let i = 1; i < n - 1; i++) {
          const a = 3 * i;
          for (let c = a; c < a + 3; c++) v[c] += ((v[c - 3] + v[c + 3]) / 2 - v[c]) * I;
        } // fibres rubbing: neighbours share their speed
      for (let i = 0; i < n; i++) {
        const a = 3 * i;
        if (!w[i]) {
          for (let c = a; c < a + 3; c++) {
            const d = t[c] - x[c];
            x[c] += d < -MOVE ? -MOVE : d > MOVE ? MOVE : d;
          }
          continue;
        }
        const f = F * this.pull[i];
        for (let c = a; c < a + 3; c++) {
          v[c] = v[c] * keep;
          if (f) v[c] += ((t[c] - x[c]) * K * K + (tv[c] - v[c]) * 1.7 * K) * f * h;
          x[c] += v[c] * h;
        }
        if (this.gravity) x[a + 1] -= this.gravity * h * h;
        if (this.flat) v[a + 2] -= x[a + 2] * this.flat * h;
      }
      for (const g of this.hands) this.hold(g, h);
      for (let q = 0; q < iter; q++) {
        this.stretch(q & 1);
        this.stiff();
        for (const f of this.solids) f(this);
        this.touch(true);
      }
      this.stretch(s & 1);
      for (const f of this.solids) f(this);
      this.touch(true);
      let big = 0;
      for (let a = 0; a < 3 * n; a += 3) {
        const dx = x[a] - p[a],
          dy = x[a + 1] - p[a + 1],
          dz = x[a + 2] - p[a + 2],
          m = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (m > MOVE) {
          const f = MOVE / m;
          x[a] = p[a] + dx * f;
          x[a + 1] = p[a + 1] + dy * f;
          x[a + 2] = p[a + 2] + dz * f;
        }
        if (m > big) big = m;
      }
      // a packed knot sticks: part of the step (in the end all of it) is taken back, on the straight line between two poses that are both sound
      if (this.stick) {
        const f = this.stick;
        for (let c = 0; c < 3 * n; c++) x[c] += (p[c] - x[c]) * f;
        big *= 1 - f;
      }
      let d = this.touch(false),
        bad = d < FLOOR * this.fat;
      if (!bad) for (const f of this.solids) if (f.gap && f.gap(this) < f.floor) bad = true;
      if (bad || !Number.isFinite(big)) {
        x.set(p);
        v.fill(0);
        this.ease = 0;
        this.reverts++;
        d = this.touch(false);
      } else {
        for (let c = 0; c < 3 * n; c++) v[c] = (x[c] - p[c]) / h;
        this.ease = Math.min(1, this.ease + 0.02);
      }
      if (d < this.low) this.low = d;
      if (d < this.min) this.min = d;
      if (big > fast) fast = big;
    }
    this.speed = fast / h;
  }
  // a hand: pulls one place on the rope towards a point, never harder than it is allowed to, and gently once the rope is packed tight
  hold(g, h) {
    const { x, w } = this,
      i = Math.min(this.n - 2, Math.floor(g.u)),
      f = g.u - i,
      a = 3 * i,
      soft = Math.max(0, Math.min(1, (this.low < 9 ? this.low - 1.62 : 1) / 0.2)) * this.ease;
    const dx = g.x - x[a] * (1 - f) - x[a + 3] * f,
      dy = g.y - x[a + 1] * (1 - f) - x[a + 4] * f,
      dz = g.z - x[a + 2] * (1 - f) - x[a + 5] * f,
      d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    g.far = d;
    if (d < 1e-6) return;
    const m = (Math.min(d * (1 - Math.exp(-(g.k || 30) * h)), g.max || STEP * 0.75) * (0.12 + 0.88 * soft)) / d,
      q0 = (1 - f) * w[i],
      q1 = f * w[i + 1],
      q = (1 - f) * q0 + f * q1 || 1;
    x[a] += (dx * m * q0) / q;
    x[a + 1] += (dy * m * q0) / q;
    x[a + 2] += (dz * m * q0) / q;
    x[a + 3] += (dx * m * q1) / q;
    x[a + 4] += (dy * m * q1) / q;
    x[a + 5] += (dz * m * q1) / q;
  }
}

// Things the rope can push against. Each one moves points of the rope (balls of radius 1) out of a shape and can say how deep the worst one is in.
// An upright bar: half as wide as `half` says (it may change), `deep` thick, running along y for ever.
export function bar(half, deep = 0.35, x0 = 0) {
  const out = (R, solve) => {
    const { x, w, n } = R;
    let worst = 9;
    for (let i = 0; i < n; i++) {
      const a = 3 * i,
        rx = x[a] - out.x,
        rz = x[a + 2] - out.z,
        px = Math.abs(rx) - out.half,
        pz = Math.abs(rz) - deep,
        ox = px > 0 ? px : 0,
        oz = pz > 0 ? pz : 0;
      let d = Math.sqrt(ox * ox + oz * oz);
      if (d > R.fat) {
        continue;
      }
      if (d === 0) d = Math.max(px, pz);
      if (d < worst) worst = d;
      if (!solve || !w[i]) continue;
      const push = R.fat - d;
      if (ox && oz) {
        x[a] += ((Math.sign(rx) * ox) / d) * push;
        x[a + 2] += ((Math.sign(rz) * oz) / d) * push;
      } else if (d > 0 ? ox > 0 : px > pz) x[a] += (Math.sign(rx) || 1) * push;
      else x[a + 2] += (Math.sign(rz) || 1) * push;
    }
    return worst;
  };
  const f = (R) => out(R, true);
  f.gap = (R) => out(R, false);
  f.floor = 0.3;
  out.half = half;
  out.x = x0;
  out.z = 0;
  f.set = out;
  return f;
}

// The rope goes on beyond the part that is simulated. This stands in for the rest of it, so nothing can slip off over the end.
export function beyond(end) {
  // end: 0 for the first point, 1 for the last
  const f = (R) => run(R, true),
    run = (R, solve) => {
      const { x, w, n } = R,
        e = end ? 3 * (n - 1) : 0,
        q = end ? e - 3 : 3;
      let ux = x[e] - x[q],
        uy = x[e + 1] - x[q + 1],
        uz = x[e + 2] - x[q + 2];
      if (f.dir) [ux, uy, uz] = f.dir;
      const l = Math.hypot(ux, uy, uz) || 1;
      ux /= l;
      uy /= l;
      uz /= l;
      let worst = 9;
      const wide = D * R.fat;
      for (let i = 0; i < n; i++) {
        if (end ? i > n - 7 : i < 6) continue;
        const a = 3 * i,
          dx = x[a] - x[e],
          dy = x[a + 1] - x[e + 1],
          dz = x[a + 2] - x[e + 2],
          t = dx * ux + dy * uy + dz * uz;
        if (t < 0) continue;
        const nx = dx - ux * t,
          ny = dy - uy * t,
          nz = dz - uz * t,
          d = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (d >= wide) continue;
        if (d < worst) worst = d;
        if (solve && w[i] && d > 1e-6) {
          const k = (wide - d) / d;
          x[a] += nx * k;
          x[a + 1] += ny * k;
          x[a + 2] += nz * k;
        }
      }
      return worst;
    };
  f.gap = (R) => run(R, false);
  f.floor = FLOOR;
  return f;
}

// A flat plate in the plane z = 0 with one rectangular hole: the letter O. `knot` marks points that are too big a lump to go through.
export function plate({ x = 0, y = 0, hx = 2, hy = 2, w = 5, h = 5, deep = 0.35 } = {}) {
  const set = { x, y, hx, hy, w, h, deep, from: -1, to: -1 };
  const run = (R, solve) => {
    const p = R.x,
      r = R.fat;
    let worst = 9;
    for (let i = 0; i < R.n; i++) {
      const a = 3 * i,
        dx = p[a] - set.x,
        dy = p[a + 1] - set.y,
        dz = p[a + 2],
        ax = Math.abs(dx),
        ay = Math.abs(dy);
      if (ax > set.w + r || ay > set.h + r) continue;
      const pz = Math.abs(dz) - set.deep;
      if (i >= set.from && i <= set.to) {
        const d = dz - set.deep;
        if (d < r) {
          if (d < worst) worst = d + 1e-9;
          if (solve && R.w[i]) p[a + 2] += r - d;
        }
        continue;
      }
      if (pz >= r) continue;
      const gx = set.hx - ax,
        gy = set.hy - ay,
        g = Math.min(gx, gy);
      if (g >= r) continue;
      const og = g > 0 ? g : 0,
        oz = pz > 0 ? pz : 0;
      let d = Math.hypot(og, oz);
      if (d >= r) continue;
      if (!og && !oz) d = Math.max(g, pz);
      if (d < worst) worst = d;
      if (!solve || !R.w[i]) continue;
      const push = r - d,
        sx = -Math.sign(dx),
        sy = -Math.sign(dy),
        sz = Math.sign(dz) || 1;
      if (og && oz) {
        if (gx < gy) p[a] += ((sx * og) / d) * push;
        else p[a + 1] += ((sy * og) / d) * push;
        p[a + 2] += ((sz * oz) / d) * push;
      } else if (oz || (!og && pz > g)) p[a + 2] += sz * push;
      else if (gx < gy) p[a] += sx * push;
      else p[a + 1] += sy * push;
    }
    return worst;
  };
  const f = (R) => run(R, true);
  f.gap = (R) => run(R, false);
  f.floor = 0.2;
  f.set = set;
  return f;
}
