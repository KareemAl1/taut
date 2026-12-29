// What to call the knot somebody tied: the word for the wall, and the rest of the sentence. Every name has its source in REFERENCES.md.
const ROPE = {
    '3_1': ['OVERHAND', 'an overhand knot, like the first one here'],
    '4_1': ['EIGHT', 'a figure eight knot'],
    '5_1': ['DOUBLE', 'a double overhand knot'],
    '6_1': ['STEVEDORE', 'a stevedore knot'],
  },
  // These share the detector's numbers with knots of eight crossings and more, so they are named only when there are too few crossings for those.
  FEW = {
    '7_1': ['TRIPLE', 'a triple overhand knot'],
    '3_1#3_1': ['TWICE', 'two overhand knots in one rope'],
    '3_1#4_1': ['BOTH', 'an overhand and a figure eight in one rope'],
  },
  NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
export function named(name, crossings) {
  if (ROPE[name]) return ROPE[name];
  if (!name || name === '0_1' || crossings > 7) return null;
  if (FEW[name]) return FEW[name];
  const [, n, k] = /^(\d)_(\d)$/.exec(name) || [];
  return n ? ['LISTED', `the ${NTH[k]} ${n}-crossing knot in the knot tables`] : null;
}
