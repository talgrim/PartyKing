export const COMPAT_VIEW_KEY = 'partyking.compatView';

/**
 * Chromium before 99, which is what the browsers of older LG TVs are, has no cascade layers and so drops every @layer
 * block of Tailwind's output: no reset, no utility class. Layers are the one feature the compatibility view cannot do
 * without, so their absence decides whether it is on by default.
 */
export const supportsCascadeLayers = (): boolean => typeof globalThis.CSSLayerBlockRule !== 'undefined';

/** On by default only where the browser cannot read the normal styles. */
export const compatViewDefault = (): boolean => !supportsCascadeLayers();

const readChoice = (): boolean | null => {
  try {
    const stored = localStorage.getItem(COMPAT_VIEW_KEY);
    return stored === null ? null : stored === 'true';
  } catch {
    return null;
  }
};

const storeChoice = (value: boolean) => {
  try {
    localStorage.setItem(COMPAT_VIEW_KEY, String(value));
  } catch {
    // Storage is blocked: the default decides, and the address can be used again next time
  }
};

/** `?compat=1` (or `true`) turns the view on and `?compat=0` (or `false`) off, for a browser whose menu cannot be reached. */
export const applyCompatQuery = (search: string) => {
  const value = new URLSearchParams(search).get('compat');
  if (value === '1' || value === 'true') storeChoice(true);
  else if (value === '0' || value === 'false') storeChoice(false);
};

/** What somebody chose (the menu or the address) wins over the default. */
export const isCompatViewOn = (): boolean => readChoice() ?? compatViewDefault();

const importStylesheet = (): Promise<unknown> => import('@/compat.css');

/**
 * Loads the compatibility stylesheet before the first render when the view is on. It is a separate chunk, so a browser
 * that does not use it never downloads it, and a failure to load it leaves the normal styles as they are.
 */
export const loadCompatView = async (
  search: string = window.location.search,
  load: () => Promise<unknown> = importStylesheet,
): Promise<void> => {
  applyCompatQuery(search);
  if (!isCompatViewOn()) return;

  try {
    await load();
  } catch (error) {
    console.error('The compatibility view could not be loaded', error);
  }
};
