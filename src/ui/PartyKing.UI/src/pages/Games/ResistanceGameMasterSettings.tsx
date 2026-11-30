import { ReactNode, useEffect, useState } from 'react';
import { gamesApi } from '@/service/endpoints/games/gamesApi';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { useResistanceGameMaster } from '@/service/endpoints/games/useResistanceGameMaster';
import { useViewerRole } from '@/service/endpoints/sessions/useViewerRole';
import { resistanceGameMasterKey } from '@/service/realtime/sessionMusicEvents';
import { useTranslation } from 'react-i18next';
import { useSWRConfig } from 'swr';
import { isGameMasterViewer, spiesProblem, unfailableMissions } from './resistance/resistanceGameMaster';

type Props = {
  sessionId: string;
  game: ResistanceGameDto | undefined;
  /** Whether the game settings are open: the chosen spies are fetched only then. */
  open: boolean;
  /** Shows a failure in the settings dialog, which has one place for it; undefined clears it. */
  onMessage: (message: string | undefined) => void;
  /** Takes the game the server answered with, so the dialog shows it at once. */
  onChanged: (game: ResistanceGameDto) => Promise<unknown>;
};

/**
 * The game master mode in the game settings: the switch that makes the viewer run the game instead of playing it and,
 * for the game master, the list of players to choose the spies from. The choice is saved as soon as it is valid (at
 * least one spy and at least one player who is not one); the game master reads it back from their own endpoint, because
 * no view of the game carries it. The content of a settings section, which the dialog wraps.
 */
export const ResistanceGameMasterSettings = ({ sessionId, game, open, onMessage, onChanged }: Props): ReactNode => {
  const { t } = useTranslation();
  const role = useViewerRole(sessionId);
  const { mutate: mutateGlobal } = useSWRConfig();
  const started = game?.startedAt != null;
  const runsIt = isGameMasterViewer(game, role);
  const { data: saved } = useResistanceGameMaster(sessionId, open && runsIt);
  const [selected, setSelected] = useState<string[]>([]);

  // What the server keeps is the truth: it follows a kick of a chosen player and a take-over
  useEffect(() => {
    setSelected(saved?.spyPlayerIds ?? []);
  }, [saved]);

  const setGameMaster = async (enabled: boolean) => {
    onMessage(undefined);
    try {
      await onChanged(await gamesApi.setResistanceGameMaster(sessionId, enabled));
      void mutateGlobal(resistanceGameMasterKey(sessionId));
    } catch {
      onMessage(t('resistance.settings.gameMasterFailed'));
    }
  };

  const toggleSpy = async (playerId: string) => {
    const before = selected;
    const next = before.includes(playerId) ? before.filter((x) => x !== playerId) : [...before, playerId];
    setSelected(next);
    onMessage(undefined);
    if (spiesProblem(next.length, game?.players.length ?? 0) !== null) return;

    try {
      await onChanged(await gamesApi.setResistanceSpies(sessionId, next));
      void mutateGlobal(resistanceGameMasterKey(sessionId), { capacity: game?.gameMaster, spyPlayerIds: next }, { revalidate: false });
    } catch {
      setSelected(before);
      onMessage(t('resistance.settings.spiesFailed'));
    }
  };

  if (game === undefined) return null;

  const locked = started;
  const problem = spiesProblem(selected.length, game.players.length);
  const unfailable = unfailableMissions(game, selected.length);

  return (
    <>
      <label className="flex items-center gap-2 text-slate-200">
        <input
          type="checkbox"
          checked={runsIt}
          disabled={locked}
          onChange={(event) => void setGameMaster(event.target.checked)}
        />
        {t('resistance.settings.gameMaster.toggle')}
      </label>
      {game.gameMaster != null && !runsIt && (
        <div className="space-y-2 text-sm text-slate-300">
          <p>{t('resistance.settings.gameMaster.otherRuns', { who: t(`resistance.settings.gameMaster.capacity.${game.gameMaster}`) })}</p>
          <button
            type="button"
            disabled={locked}
            onClick={() => void setGameMaster(true)}
            className="px-3 py-1 text-slate-200 bg-slate-700 rounded-md hover:bg-slate-600 cursor-pointer disabled:opacity-50 disabled:cursor-default"
          >
            {t('resistance.settings.gameMaster.takeOver')}
          </button>
        </div>
      )}
      {runsIt && (
        <fieldset disabled={locked} className="space-y-1 text-sm text-slate-200">
          <legend className="mb-1">
            {t('resistance.settings.gameMaster.spies')} · {t('resistance.settings.gameMaster.chosen', { count: selected.length })}
          </legend>
          {game.players.map((player) => (
            <label key={player.id} className="flex items-center gap-2">
              <input type="checkbox" checked={selected.includes(player.id)} onChange={() => void toggleSpy(player.id)} />
              {player.name}
            </label>
          ))}
          {problem && (
            <p role="alert" className="text-amber-500">
              {t(`resistance.settings.gameMaster.problem.${problem}`)} {t('resistance.settings.gameMaster.saveHint')}
            </p>
          )}
          {!problem && unfailable.length > 0 && (
            <p className="text-amber-500">{t('resistance.settings.gameMaster.unfailable', { missions: unfailable.join(', ') })}</p>
          )}
        </fieldset>
      )}
    </>
  );
};
