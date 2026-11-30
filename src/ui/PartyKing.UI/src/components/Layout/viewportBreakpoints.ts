/** The Tailwind breakpoints the app styles with (no `@theme` override), from the widest down. */
const BREAKPOINTS = [
  { name: '2xl', minWidth: 1536 },
  { name: 'xl', minWidth: 1280 },
  { name: 'lg', minWidth: 1024 },
  { name: 'md', minWidth: 768 },
  { name: 'sm', minWidth: 640 },
] as const;

/** The widest Tailwind breakpoint a viewport of this width (CSS pixels) reaches; `base` below `sm`. */
export const breakpointFor = (width: number): string => BREAKPOINTS.find((b) => width >= b.minWidth)?.name ?? 'base';
