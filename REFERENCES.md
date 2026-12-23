# References

Looked at on 2026-12-22, for principles only. No design, code or artwork was copied.

## Technique

| Source                                                                                                                                               | What it taught us                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Kubiak and others, "A Robust Method for Real-Time Thread Simulation" (mfratarcangeli.github.io/pdf/vrst.rope_sim_final.pdf), building on Muller 2007 | Position-based constraints for length, bending, self-contact and friction are stable enough to tie knots in real time. Put friction inside the contact step. |
| "Building Knot Jam" (dev.to/andi_great_a48670942b28b0)                                                                                               | Many small steps with few passes beat few big steps; visible strands make crossings readable.                                                                |
| Matt DesLauriers, "Shaping Curves with Parametric Equations" (mattdesl.svbtle.com)                                                                   | Build the tube in the vertex shader; a twist-free frame has to be carried along the curve, so ours is worked out on the processor.                           |
| Alessandro Stefanini, "Animated knots in Three JS" (alessandrostefanini.it)                                                                          | Never rebuild geometry per frame. Ours uploads one small texture instead.                                                                                    |
| Studio Size, "The Exat Microsite" (Codrops, 2026-04-10)                                                                                              | Let one gesture drive one type axis, no instructions needed, and design a real fallback for touch.                                                           |
| "Ut Tensio, Sic Vis" (artificialnoodles.com/blog/the-elastic-limit)                                                                                  | Letters feel physical when they snap back; the word must be readable again within a second.                                                                  |
| "How Lumen Was Built" (buloy.dev/x/lumen/guide)                                                                                                      | One loop, off-screen systems skipped, everything stops when the tab is hidden.                                                                               |
| Lenis and GSAP documentation, Three.js r188 documentation                                                                                            | One clock for smooth scroll and drawing; shadow types and depth materials in the current version.                                                            |

## Knots: every claim on the page

| Claim on the page                                                                                                                                                   | Source                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The overhand is one of the most fundamental knots and the start of many others; it can jam badly                                                                    | en.wikipedia.org/wiki/Overhand_knot                                                           |
| The figure eight stops a rope running out of what holds it; sailors use it as a stopper; it can jam but is usually easier to undo than the overhand                 | en.wikipedia.org/wiki/Figure-eight_knot (quoting Ashley)                                      |
| The clove hitch fastens a rope to a post it crosses, is easy to adjust, and is not secure on its own                                                                | en.wikipedia.org/wiki/Clove_hitch, animatedknots.com/clove-hitch-knot-using-loops (ABOK 1245) |
| Without its post the clove hitch is no knot at all                                                                                                                  | our own check, `tools/truth.mjs`: determinant 1 with the post taken away                      |
| The bowline makes a fixed loop at the end of a rope, does not slip or bind under load, and is easy to untie afterwards; it can shake loose when nothing hangs on it | animatedknots.com/bowline-knot (ABOK 1010), en.wikipedia.org/wiki/Bowline                     |
| "Up through the turn, round behind, back down"                                                                                                                      | the tying steps at animatedknots.com/bowline-knot                                             |
| A slip knot is an overhand with the end doubled back; pulling the end undoes it at once                                                                             | en.wikipedia.org/wiki/Slip_knot (quoting Ashley)                                              |
| Mathematicians join the ends, then count crossings; a plain ring is the "unknot"                                                                                    | en.wikipedia.org/wiki/Knot_theory                                                             |
| Names and numbers for the visitor's knot: 3_1 overhand, 4_1 figure eight, 5_1 double overhand, 6_1 stevedore                                                        | katlas.org/wiki/3_1, 4_1, 5_1, 6_1                                                            |

## Knot checks

- Alexander polynomials and determinants: katlas.org pages 3_1 (3), 4_1 (5), 6_1 (9), 6_3 (13), 8_20 (9). 8_20's polynomial equals the square of the trefoil's, so our detector cannot tell it from two trefoils in a row. The page says only what the detector can support.
- The bowline's end stops inside its loop, so its "closed" knot depends on which way the end is led out. Posters on the IGKT forum (discourse.igkt.net/t/the-bowline-knot-is-corrected-by-completion/5258) get 6_3 for most ways and 8_20 for another; we get the same two. The Knot Atlas page for 6_3 links it to the Eskimo bowline, so sources use the names differently. For that reason the page makes no mathematical claim about the bowline, and the knot is checked by its path as well.
