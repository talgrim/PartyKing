import useSWR from 'swr';
import { resistanceGameMasterKey } from '@/service/realtime/sessionMusicEvents';
import { gamesApi } from './gamesApi';

/**
 * The spies the game master chose, fetched only while `enabled` (the game master has the settings open) and fetched
 * again on the game pushes, so a chosen player who was kicked drops out. No data until the first answer, and none for
 * anyone who is not the game master (403) or when there is no game master (404). There is no polling and no refetch
 * on focus.
 */
export const useResistanceGameMaster = (sessionId: string, enabled: boolean) => {
  const { data, error, ...rest } = useSWR(
    enabled ? resistanceGameMasterKey(sessionId) : null,
    () => gamesApi.getResistanceGameMaster(sessionId),
    {
      shouldRetryOnError: false,
      revalidateOnFocus: false,
    },
  );

  return { ...rest, data: error ? undefined : data, error };
};
