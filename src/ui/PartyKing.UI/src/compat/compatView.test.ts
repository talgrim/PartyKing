import { COMPAT_VIEW_KEY, applyCompatQuery, compatViewDefault, isCompatViewOn, loadCompatView } from './compatView';

const withLayers = () => vi.stubGlobal('CSSLayerBlockRule', class {});

describe('compatView', () => {
  const loadStylesheet = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    localStorage.clear();
    loadStylesheet.mockClear();
    vi.unstubAllGlobals();
  });

  describe('the default', () => {
    it('is off for a browser that has cascade layers', () => {
      withLayers();

      expect(compatViewDefault()).toBe(false);
      expect(isCompatViewOn()).toBe(false);
    });

    it('is on for a browser without cascade layers, which cannot read the normal styles', () => {
      vi.stubGlobal('CSSLayerBlockRule', undefined);

      expect(compatViewDefault()).toBe(true);
      expect(isCompatViewOn()).toBe(true);
    });
  });

  describe('a choice', () => {
    it('turns the view on in a browser that would not use it', () => {
      withLayers();
      localStorage.setItem(COMPAT_VIEW_KEY, 'true');

      expect(isCompatViewOn()).toBe(true);
    });

    it('turns the view off in a browser that would use it', () => {
      vi.stubGlobal('CSSLayerBlockRule', undefined);
      localStorage.setItem(COMPAT_VIEW_KEY, 'false');

      expect(isCompatViewOn()).toBe(false);
    });

    it.each([
      ['?compat=1', 'true'],
      ['?compat=true', 'true'],
      ['?x=1&compat=0', 'false'],
      ['?compat=false', 'false'],
    ])('is taken from the address %s', (search, stored) => {
      applyCompatQuery(search);

      expect(localStorage.getItem(COMPAT_VIEW_KEY)).toBe(stored);
    });

    it.each(['', '?compat=', '?compat=maybe', '?other=1'])('is left alone by the address %j', (search) => {
      applyCompatQuery(search);

      expect(localStorage.getItem(COMPAT_VIEW_KEY)).toBeNull();
    });
  });

  describe('loading the stylesheet', () => {
    it('does not load it for a browser that has cascade layers', async () => {
      withLayers();

      await loadCompatView('', loadStylesheet);

      expect(loadStylesheet).not.toHaveBeenCalled();
    });

    it('loads it for a browser without cascade layers', async () => {
      vi.stubGlobal('CSSLayerBlockRule', undefined);

      await loadCompatView('', loadStylesheet);

      expect(loadStylesheet).toHaveBeenCalledTimes(1);
    });

    it('loads it when the address asks for it, and keeps asking on the next visit', async () => {
      withLayers();

      await loadCompatView('?compat=1', loadStylesheet);
      expect(loadStylesheet).toHaveBeenCalledTimes(1);

      expect(isCompatViewOn()).toBe(true);
    });

    it('keeps the normal styles when the stylesheet cannot be loaded', async () => {
      vi.stubGlobal('CSSLayerBlockRule', undefined);
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      loadStylesheet.mockRejectedValueOnce(new Error('offline'));

      await expect(loadCompatView('', loadStylesheet)).resolves.toBeUndefined();

      expect(error).toHaveBeenCalled();
      error.mockRestore();
    });

    it('does not load it when the address turns it off in a browser that would use it', async () => {
      vi.stubGlobal('CSSLayerBlockRule', undefined);

      await loadCompatView('?compat=0', loadStylesheet);

      expect(loadStylesheet).not.toHaveBeenCalled();
    });
  });
});
