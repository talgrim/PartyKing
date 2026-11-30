import { useEffect } from 'react';
import { usePersistedFlag } from '@/utils/usePersistedFlag';

export const HIDE_CHROME_KEY = 'partyking.chromeHidden';

/** Set on `<html>` while the chrome is hidden; `index.css` takes the site bar off the page for it. */
export const HIDE_CHROME_ATTRIBUTE = 'data-chrome-hidden';

/**
 * Lets a game board (the TV view of Resistance, the manager's Ringo) hide the chrome around it: the site bar and its own
 * navigation, so only the board stays. The choice is kept in the browser and is shared by the boards.
 *
 * `available` is whether this viewer has the toggle at all. Without it the chrome is never hidden, so a player who
 * shares the browser with the TV cannot lose the navigation without a way to bring it back.
 *
 * The site bar is hidden through an attribute on `<html>` (`index.css`) and not unmounted, so it keeps publishing its
 * height (0 while hidden) as `--site-bar-h`, which the boards take off their height.
 */
export const useHideChrome = (available: boolean) => {
  const [stored, setStored] = usePersistedFlag(HIDE_CHROME_KEY, false);
  const hidden = available && stored;

  useEffect(() => {
    if (!hidden) return;

    document.documentElement.setAttribute(HIDE_CHROME_ATTRIBUTE, '');
    return () => document.documentElement.removeAttribute(HIDE_CHROME_ATTRIBUTE);
  }, [hidden]);

  return [hidden, setStored] as const;
};
