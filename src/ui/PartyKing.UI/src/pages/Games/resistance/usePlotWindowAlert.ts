import { useEffect, useRef } from 'react';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { vibrate } from '@/utils/vibrate';
import { awaitsYourConfirmation, plotWindowKey } from './plotWindow';

const BUZZ_PATTERN = [200, 100, 200];

/**
 * Vibrates the phone once when a plot card window opens for a player who has to answer it (holds a card and has not
 * confirmed). The game is refetched on every push, so the window is remembered by its key. Nothing is remembered
 * while no window waits for the player, so the same key in the next game is told again.
 */
export const usePlotWindowAlert = (game: ResistanceGameDto | undefined, enabled: boolean) => {
  const told = useRef<string | undefined>(undefined);
  const key = game !== undefined && awaitsYourConfirmation(game) ? plotWindowKey(game) : undefined;

  useEffect(() => {
    if (key === undefined) {
      told.current = undefined;
      return;
    }

    if (told.current === key) return;

    told.current = key;
    if (enabled) vibrate(BUZZ_PATTERN);
  }, [key, enabled]);
};
