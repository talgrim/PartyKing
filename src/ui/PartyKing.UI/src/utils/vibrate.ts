/** Whether this browser can vibrate the device (Chrome on Android can; Safari on iOS cannot). */
export const canVibrate = (): boolean => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

/** Vibrates the device if it can and the page is on screen (a hidden page may not). Never throws. */
export const vibrate = (pattern: number | number[]): boolean => {
  if (!canVibrate() || document.visibilityState === 'hidden') return false;

  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
};
