// How much drawing the machine can keep up with while things move. There are two steps down: the plain rope, then fewer dots. Neither lasts: the
// moment the rope lies still, the picture is drawn again with everything (main.js does that).
//
// A browser without the graphics card is known from the start (stage.js), so there it begins with the plain rope and with no more dots than a
// processor can fill sixty times a second. Everywhere else it begins with everything and only steps down when pictures really come too late.
const LATE = { card: 1 / 40, processor: 1 / 50 }, // slower than this is too slow
  WINDOW = 40, // pictures to measure before deciding anything
  STEP = 0.8,
  LEAST = 0.4, // never fewer dots than this, in each direction
  ENOUGH = 1.2e6; // dots a processor can fill in time, with other work going on

export function keeper(byProcessor) {
  let level = 1,
    first = 1,
    patience = 0.1,
    plain = byProcessor,
    n = 0,
    sum = 0,
    late = 0,
    before = 0, // the time a picture took before the last step down
    undo = null,
    since = 0,
    cool = 15,
    stuck = -1e9;
  const rest = () => {
    n = sum = late = before = 0;
  };
  return {
    // seconds of lying still before the full picture is drawn
    get patience() {
      return patience;
    },
    get level() {
      return level;
    },
    get plain() {
      return plain;
    },
    // dots: how many the whole picture has
    fit(dots) {
      if (byProcessor) {
        level = first = Math.min(1, Math.max(LEAST, Math.sqrt(ENOUGH / dots)));
        patience = 0.3 + dots * 4e-8; // it takes a processor 0.08 s on a small screen and 0.2 s on a 4K one, so not between two turns of a wheel
      }
      rest();
    },
    // gap: seconds since the last picture, when one follows the other
    frame(gap, now) {
      if (gap > 0.25) return;
      sum += gap;
      if (++n < WINDOW) return;
      const mean = sum / n;
      n = sum = 0;
      if (before) {
        if (mean < before * 0.92) before = 0;
        else if (plain && !undo.plain && level === undo.level) {
          // the plain rope made no difference, so fewer dots get their turn before anything is decided
          level *= STEP;
          return;
        } else {
          // less to draw and no faster: something else is slow, so go back
          before = 0;
          ({ level, plain } = undo);
          stuck = now;
          return;
        }
      }
      const limit = byProcessor ? LATE.processor : LATE.card;
      if (mean < limit || now - stuck < 30) {
        late = 0;
        return;
      }
      if ((++late < 2 && mean < 1.6 * limit) || (plain && level * STEP < LEAST)) return;
      late = 0;
      before = mean;
      undo = { level, plain };
      since = now;
      if (plain) level *= STEP;
      else plain = true;
    },
    // Called when things start to move again. Every so often the way it began is tried once more.
    again(now) {
      rest();
      if ((level < first || plain !== byProcessor) && now - since > cool) {
        level = first;
        plain = byProcessor;
        cool = Math.min(240, cool * 2);
      }
    },
  };
}
