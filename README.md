# Taut

One long rope, tied to huge letters. As you scroll it ties an overhand knot, a figure eight, a clove hitch, a slip knot and a bowline, and every one of them is the real knot. Pull the rope anywhere and the knot tightens, and the word it is tied to tightens with it. At the last stop you lay the loose end yourself and the page works out which knot you made.

![Pulling the rope on the first screen: the knot tightens and the word TAUT is squeezed narrow](docs/pull.webp)

**Live at [taut-rope.vercel.app](https://taut-rope.vercel.app)**

## Run it

You need [Node](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

Then open <http://127.0.0.1:4331>. For the finished build, `npm start` builds it and serves it on <http://127.0.0.1:4332>. `dist/` is a plain static folder with relative links, so it runs from any address. The address a shared link should show goes in one place, `homepage` in `package.json`; on Vercel it can stay empty.

## Use it

- **Pull.** Drag the rope anywhere, with a mouse or a finger. The ring marks a good place to start. Shake it quickly to loosen a knot again.
- **Tie your own.** Take the loose end and lead it round. Each crossing goes over, then under, unless you change the next one. Then pull, and read what you tied.
- **Keyboard.** Every stop has a button that does the same as a pull. The loose end follows the arrow keys, Space switches the next crossing, Enter pulls and Escape starts again.
- **Motion and sound.** Two switches, top right. The page opens in full motion with sound on; browsers keep it silent until your first click. The calm version stops the scroll animation and settles the rope at once. Both choices are remembered.

![The five knots and the knot you tie yourself](docs/stops.webp)

## How the rope works

**It has thickness.** The rope is a chain of short, round pieces, moved with [position-based dynamics](https://mfratarcangeli.github.io/pdf/vrst.rope_sim_final.pdf): keep the length, resist bending, push apart where two parts touch, rub where they slide. It runs in 480 small steps a second. ([`sim.js`](src/rope/sim.js), [`line.js`](src/rope/line.js))

**It cannot pass through itself.** In one step no point may move further than 0.16 of the rope's radius. If a step would still leave two centre lines closer than 1.3 radii (2 is touching), the whole step is thrown away and the pull eases off for a moment. Two parts never get close enough to swap sides, so a knot stays the knot it was however hard you haul on it.

**The page can tell knots apart.** [`topology.js`](src/rope/topology.js) joins the ends, lists the crossings and works out values of the Alexander polynomial, which do not change however a rope is bent. That names the knot you draw. The checks use the same code to prove that the overhand on screen is an overhand before, during and after every pull.

**The letters give.** The words are outlines from a variable typeface at its narrowest and its widest, and the page slides between the two. How tight the rope is sets the width, so it is the rope that squeezes the word and not a timer.

**Drawing it is cheap.** Three strands of seven yarns are laid round the centre line in the vertex shader, so moving the rope costs one tiny texture upload per frame. The wall and the letters are flat, so their shadows are the rope itself slid along the sunlight, with no shadow map. ([`mesh.js`](src/rope/mesh.js), [`flat.js`](src/rope/flat.js))

**It runs without a graphics card.** Browsers with graphics acceleration turned off draw WebGL on the processor. The page notices, starts with a lighter rope and fewer dots, and draws the sharp picture as soon as the rope lies still. Measured in Chrome on a 20-core Intel i7: 55 to 60 pictures a second at 1920 by 1080, and also at 2560 by 1440 on a screen set to 150%. While other programs kept the processor busy, the larger size dropped to between 42 and 52.

Without WebGL at all, each stop shows a still picture of itself and all the text.

## Where things are

|                                                   |                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| `src/rope/`                                       | the rope: simulation, drawing, shadows, knot shapes, knot detector |
| `src/stops/`                                      | one file per stop: what the rope does there and what a pull means  |
| `src/main.js`                                     | the page: scrolling, pointer, focus, one clock for everything      |
| `src/type.js`, `src/chalk.js`, `src/links.js`     | the letters, the chalk line, the rope between two stops            |
| `src/quality.js`, `src/motion.js`, `src/sound.js` | how much to draw, how much to move, the creaks                     |
| `tools/`                                          | the scripts that bake the knot shapes, and the checks              |

## Checks

`npm test` runs the rope checks without a browser: the knot detector against knots with published answers, every knot on the page against its name, and each knot tied, untied, hauled tight and thrown about while the distance between its parts is measured at every step.

`npm run test:page` needs `npm start` in another terminal and an installed Chrome. It uses the page with a real mouse, touch and keyboard. Set `NOCARD=1` to run it without the graphics card.

## Credits and licences

Every claim about a knot has its source in [REFERENCES.md](REFERENCES.md), and every asset is listed in [SOURCES.csv](SOURCES.csv).

- Typeface: [Anybody](https://github.com/Etcetera-Type-Co/Anybody) by Tyler Finck, SIL Open Font License 1.1.
- [three.js](https://threejs.org) and [Lenis](https://github.com/darkroomengineering/lenis), MIT.
- [GSAP](https://gsap.com), standard no-charge licence. It is installed from npm and not copied here.

The licence texts ship with the site in [`public/licences.txt`](public/licences.txt). The rope, the drawing, the sounds and the writing were made for this project. They have no open licence, so please ask before reusing them.
