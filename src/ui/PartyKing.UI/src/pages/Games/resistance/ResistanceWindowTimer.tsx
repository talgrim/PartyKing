import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCountdown } from './plotWindow';
import { useCountdown } from './useCountdown';

type Props = {
  /** `plotWindowSecondsLeft` of the game: null outside a window and without a timeout. */
  secondsLeft: number | null;
};

/**
 * The time the players who hold a plot card have left to decide before the window counts them as not playing one.
 * Shown to everybody (the deadline says nothing about who holds a card), so the table sees it on the TV too.
 */
export const ResistanceWindowTimer = ({ secondsLeft }: Props): ReactNode => {
  const { t } = useTranslation();
  const remaining = useCountdown(secondsLeft);

  if (remaining == null) return null;

  return (
    <p role="timer" aria-live="off" className="text-center text-lg sm:text-2xl font-semibold tabular-nums text-amber-200">
      {t('resistance.plotWindow.timeLeft', { time: formatCountdown(remaining) })}
    </p>
  );
};
