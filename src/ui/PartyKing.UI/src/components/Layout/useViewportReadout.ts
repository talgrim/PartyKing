import { usePersistedFlag } from '@/utils/usePersistedFlag';

export const VIEWPORT_READOUT_KEY = 'partyking.debugViewport';

/**
 * Whether the admin turned the viewport readout on. Kept in the browser, so it can be switched on before a game board
 * hides the menu (which holds the toggle) and stays on the board. Being an admin is checked where it is shown.
 */
export const useViewportReadout = () => usePersistedFlag(VIEWPORT_READOUT_KEY, false);
