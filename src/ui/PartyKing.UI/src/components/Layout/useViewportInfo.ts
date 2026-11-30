import { useEffect, useState } from 'react';
import { breakpointFor } from '@/components/Layout/viewportBreakpoints';

export type ViewportInfo = {
  width: number;
  height: number;
  breakpoint: string;
  pixelRatio: number;
  /** The visual viewport (what is really visible: it shrinks with the zoom and the keyboard); absent in old browsers. */
  visual?: { width: number; height: number };
  /** The height of the site bar, 0 while it is hidden. It is what `--site-bar-h` publishes. */
  siteBarHeight: number;
};

const SITE_BAR_SELECTOR = '.site-bar';

const read = (): ViewportInfo => {
  const visual = window.visualViewport;

  return {
    width: window.innerWidth,
    height: window.innerHeight,
    breakpoint: breakpointFor(window.innerWidth),
    pixelRatio: window.devicePixelRatio,
    visual: visual ? { width: Math.round(visual.width), height: Math.round(visual.height) } : undefined,
    siteBarHeight: document.querySelector<HTMLElement>(SITE_BAR_SELECTOR)?.offsetHeight ?? 0,
  };
};

/**
 * The size of the viewport, kept up to date while `enabled`: the window, the visual viewport and the site bar (which
 * wraps on a narrow screen and is taken off the page when a game board hides the chrome). Meant for debugging a layout.
 */
export const useViewportInfo = (enabled: boolean): ViewportInfo => {
  const [info, setInfo] = useState(read);

  useEffect(() => {
    if (!enabled) return;

    const update = () => setInfo(read());
    update();
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);

    const bar = document.querySelector(SITE_BAR_SELECTOR);
    const observer = bar && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : undefined;
    if (bar) observer?.observe(bar);

    return () => {
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [enabled]);

  return info;
};
