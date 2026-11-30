import { breakpointFor } from './viewportBreakpoints';

describe('breakpointFor', () => {
  it.each([
    [0, 'base'],
    [639, 'base'],
    [640, 'sm'],
    [767, 'sm'],
    [768, 'md'],
    [1023, 'md'],
    [1024, 'lg'],
    [1279, 'lg'],
    [1280, 'xl'],
    [1535, 'xl'],
    [1536, '2xl'],
    [3840, '2xl'],
  ])('puts a width of %i in %s', (width, name) => {
    expect(breakpointFor(width)).toBe(name);
  });
});
