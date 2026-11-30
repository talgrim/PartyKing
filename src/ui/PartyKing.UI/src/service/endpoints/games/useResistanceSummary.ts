import useSWR from 'swr';
import { resistanceSummaryKey } from '@/service/realtime/sessionMusicEvents';
import { gamesApi } from './gamesApi';

/**
 * The finished games of the session's Resistance lobby per player, fetched while the summary is open (`enabled`) and
 * fetched again on the game pushes, so a game that just ended shows at once. There is no polling and no refetch on focus.
 * No data until the first answer, and none when there is no game (404).
 */
export const useResistanceSummary = (sessionId: string, enabled: boolean) => {
  const { data, error, ...rest } = useSWR(
    enabled ? resistanceSummaryKey(sessionId) : null,
    () => gamesApi.getResistanceSummary(sessionId),
    {
      shouldRetryOnError: false,
      revalidateOnFocus: false,
    },
  );

  return { ...rest, data: error ? undefined : data, error };
};
