import { useCallback } from 'react';
import { COMPAT_VIEW_KEY, compatViewDefault } from '@/compat/compatView';
import { reloadPage } from '@/utils/reloadPage';
import { usePersistedFlag } from '@/utils/usePersistedFlag';

/**
 * Whether the compatibility view is on, and a setter that keeps the choice and reloads the page: the stylesheet is
 * loaded once, before the first render, so a change needs a fresh start.
 */
export const useCompatView = () => {
  const [on, store] = usePersistedFlag(COMPAT_VIEW_KEY, compatViewDefault());

  const change = useCallback(
    (next: boolean) => {
      store(next);
      reloadPage();
    },
    [store],
  );

  return [on, change] as const;
};
