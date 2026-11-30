import { ReactNode } from 'react';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { MIN_PLAYERS } from './resistanceTeams';
import { useTranslation } from 'react-i18next';

type Props = {
  game: ResistanceGameDto;
  /** An admin, or the host in a demo: opens the game to guests. */
  canOpen: boolean;
  onManagePlayers: () => void;
  onManageSeats: () => void;
  /** Closes the lobby: only offered while no game is being played. */
  onClose: () => void;
  /** Drops the game being played and returns to the lobby. */
  onAbort: () => void;
  onStart: () => void;
  onOpen: () => void;
  onRefreshRules: () => void;
  onContinue: () => void;
  onRestart: () => void;
  logHidden: boolean;
  onToggleLog: () => void;
};

const buttonClass =
  'px-3 py-2 text-slate-200 bg-slate-900 rounded-md hover:bg-slate-700 cursor-pointer disabled:opacity-50 disabled:cursor-default';

/**
 * What the host and admins do to the game: manage the players, start, open it to guests (admin), free the seat of a
 * player who lost their device once it started, and end it: drop the game being played (the lobby stays) or, while no
 * game is being played, close the lobby.
 */
export const ResistanceManagerControls = ({
  game,
  canOpen,
  onManagePlayers,
  onManageSeats,
  onClose,
  onAbort,
  onStart,
  onOpen,
  onRefreshRules,
  onContinue,
  onRestart,
  logHidden,
  onToggleLog,
}: Props): ReactNode => {
  const { t } = useTranslation();
  const started = game.startedAt != null;
  const enough = game.players.length >= MIN_PLAYERS;

  const missionOver = game.phase === 'MissionResult';
  // A game waiting for the Assassin can be restarted too, so an absent Assassin never strands it
  const gameOver = game.phase === 'GameOver' || game.phase === 'Assassination';
  // The lobby is closed only when nobody is playing: before the start, or once the game is over
  const playing = started && !gameOver;

  return (
    <>
      {missionOver && (
        <button type="button" onClick={onContinue} className={buttonClass}>
          {t('resistance.next')}
        </button>
      )}
      {gameOver && (
        <button type="button" onClick={onRestart} className={buttonClass}>
          {t('resistance.controls.restart')}
        </button>
      )}
      {!started && (
        <button type="button" onClick={onManagePlayers} className={buttonClass}>
          {t('lobby.players')}
        </button>
      )}
      {started && (
        <button
          type="button"
          onClick={onManageSeats}
          title={t('resistance.controls.seatsHint')}
          className={buttonClass}
        >
          {t('resistance.controls.seats')}
        </button>
      )}
      {game.playedPlotCards.length > 0 && (
        <button type="button" onClick={onToggleLog} aria-pressed={logHidden} className={buttonClass}>
          {logHidden ? t('resistance.controls.showLog') : t('resistance.controls.hideLog')}
        </button>
      )}
      {playing ? (
        <button type="button" onClick={onAbort} className={buttonClass}>
          {t('resistance.controls.end')}
        </button>
      ) : (
        <button type="button" onClick={onClose} className={buttonClass}>
          {t('resistance.controls.close')}
        </button>
      )}
      {game.isOpen && !started && (
        <button
          type="button"
          onClick={onStart}
          disabled={!enough}
          title={enough ? undefined : t('resistance.controls.startNeeds', { min: MIN_PLAYERS })}
          className={buttonClass}
        >
          {t('resistance.controls.start')}
        </button>
      )}
      {!started && (
        <button
          type="button"
          onClick={onRefreshRules}
          disabled={game.isOpen}
          title={game.isOpen ? t('resistance.controls.refreshRulesOpen') : t('resistance.controls.refreshRulesHint')}
          className={buttonClass}
        >
          {t('resistance.controls.refreshRules')}
        </button>
      )}
      {canOpen && !started && (
        <button type="button" onClick={onOpen} disabled={game.isOpen} className={buttonClass}>
          {t('resistance.controls.open')}
        </button>
      )}
    </>
  );
};
