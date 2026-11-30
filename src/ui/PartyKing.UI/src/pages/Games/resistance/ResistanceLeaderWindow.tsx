import { ReactNode, useState } from 'react';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { PLOT_CARDS } from './resistancePlotCards';
import { useTranslation } from 'react-i18next';

type Props = {
  game: ResistanceGameDto;
  onTakeLead: (cardId: number) => Promise<void>;
  onNoConfidence: (cardId: number) => Promise<void>;
  onPass: () => Promise<void>;
};

/**
 * The window before the leader acts (leader window), the one after an approved vote (confidence window) and the one after the mission cards (peek window). It is shown
 * only to a player who holds a card in their hand (the table does not wait for anyone else), and it asks whether to
 * play a card, whichever card it is. Only a holder of the matching card (Strong Leader, No Confidence) gets the extra
 * button, and nothing here names a card to those who do not hold it. The window ends when all holders confirmed, a card
 * was played or the time ran out (the server counts the holders who did not answer as not playing).
 */
export const ResistanceLeaderWindow = ({ game, onTakeLead, onNoConfidence, onPass }: Props): ReactNode => {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const confidence = game.phase === 'ConfidenceWindow';
  const type = confidence ? 'NoConfidence' : 'StrongLeader';
  const card = game.yourPlotCards.find((x) => x.type === type);
  const youLead = game.yourPlayerId === game.leaderPlayerId;
  const passed = game.yourPlayerId != null && game.leaderWindowPassedPlayerIds.includes(game.yourPlayerId);
  const { name, effect, Icon } = PLOT_CARDS[type];
  // Keeping a Close Eye is played in ResistanceCloseEye; here the peek window only asks for the confirmation
  const peek = game.phase === 'PeekWindow';
  const canPlay = !peek && card != null && (confidence || !youLead);

  const run = async (action: () => Promise<void>) => {
    setSubmitting(true);
    try {
      await action();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label={t('resistance.plotWindow.label')}
      className={`w-full flex items-center gap-3 rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700 shadow-lg ${passed ? '' : 'plot-window-alert'}`}
    >
      {canPlay && <Icon className="w-16 shrink-0" title={name} />}
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-100">{t('resistance.plotWindow.question')}</p>
        <p className="mb-2 text-sm text-slate-400">
          {canPlay ? effect : t('resistance.plotWindow.confirmHint')}
        </p>
        {canPlay && (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void run(() => (confidence ? onNoConfidence(card.id) : onTakeLead(card.id)))}
            className="mb-2 w-full rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          >
            {confidence ? t('resistance.plotWindow.reject') : t('resistance.plotWindow.takeLead')}
          </button>
        )}
        <button
          type="button"
          disabled={submitting || passed}
          onClick={() => void run(onPass)}
          className="w-full rounded-lg bg-slate-700 px-4 py-2 font-semibold text-slate-100 transition-colors hover:bg-slate-600 disabled:cursor-not-allowed disabled:text-slate-400"
        >
          {passed ? t('resistance.plotWindow.confirmed') : t('resistance.plotWindow.pass')}
        </button>
      </div>
    </section>
  );
};
