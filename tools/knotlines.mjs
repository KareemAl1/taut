// The five knots with plain straight leads, as the checks use them.
import { core, route } from '../src/rope/route.js';
import { bar } from '../src/rope/sim.js';
export const make = {
  overhand: () => ({
    path: route(
      core('overhand'),
      [
        [-34, 6.4],
        [-24, 6.4],
      ],
      [
        [24, 6.4],
        [34, 6.4],
      ],
    ),
  }),
  eight: () => ({
    path: route(
      core('eight'),
      [
        [0, 34],
        [0, 26],
      ],
      [
        [0, -24],
        [0, -34],
      ],
    ),
  }),
  clove: () => ({
    path: route(
      core('clove'),
      [
        [-34, -3, 1.6],
        [-22, -3, 1.6],
      ],
      [
        [22, 1, 1.6],
        [34, 1, 1.6],
      ],
    ),
    solids: [bar(2.0)],
  }),
  bowline: () => ({
    path: route(core('bowline'), [
      [2.6, 40],
      [2.6, 28],
    ]),
    ends: [1, 0],
  }),
  slip: () => ({
    path: route(
      core('slip'),
      [
        [-34, 6.4],
        [-24, 6.4],
      ],
      [
        [5, -18],
        [5, -26],
      ],
    ),
    ends: [1, 0],
  }),
};
