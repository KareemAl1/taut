// Which version a test opens. The page always opens in full motion, so every test runs with the system asking for less motion and proves that by the way;
// calm is a visitor who turned it down on an earlier visit.
export const LESS = { reducedMotion: 'reduce' };
export const as = (context, mode) =>
  mode === 'calm'
    ? context.addInitScript(() => {
        try {
          if (!localStorage.getItem('taut-motion')) localStorage.setItem('taut-motion', 'calm');
        } catch {
          /* about:blank has no storage */
        }
      })
    : null;
