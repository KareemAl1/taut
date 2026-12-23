// Joins a knot to the places its rope comes from and goes to.
import { knots } from './knots.js';
import { smooth } from './curves.js';
export const core = (k, { x = 0, y = 0, turn = 0, flip = false } = {}) => {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return knots[k].map(([a, b, z]) => {
    const u = flip ? -a : a,
      v = flip ? z : z;
    return [x + u * c - b * s, y + u * s + b * c, flip ? -v : v];
  });
};
// from and to are lists of points (x, y, and z if it matters); mid is a knot from core()
export const route = (mid, from, to = [], step = 0.2) =>
  smooth(
    [...from, ...mid, ...to].map(([x, y, z = 0]) => [x, y, z]),
    step,
  );
