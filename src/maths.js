export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  mix = (a, b, t) => a + (b - a) * t,
  ease = (t) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
