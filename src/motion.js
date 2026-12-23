// How much may move. One answer for the code and the stylesheet: data-motion on <html>, "calm" or "full". A small script in the page head sets it
// before the first paint. The page always opens in full, whatever the system asks for, unless this visitor turned it down before: the motion button is on every screen, and the choice is remembered.
export const KEY = 'taut-motion';
const root = document.documentElement;
let change = (calm, flip) => flip();
export const isCalm = () => root.dataset.motion === 'calm';
export const onMotion = (f) => {
  change = f;
};
export function chooseMotion(calm) {
  const to = calm ? 'calm' : 'full';
  try {
    localStorage.setItem(KEY, to);
  } catch {
    /* storage can be blocked; the choice then lasts until the page is reloaded */
  }
  if (to !== root.dataset.motion)
    change(calm, () => {
      root.dataset.motion = to;
    });
}
