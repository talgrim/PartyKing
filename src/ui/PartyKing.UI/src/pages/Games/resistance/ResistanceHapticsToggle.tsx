import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { canVibrate } from '@/utils/vibrate';

type Props = {
  value: boolean;
  onChange: (value: boolean) => void;
};

/** Lets a player turn the vibration of the plot card windows off. Not shown where the device cannot vibrate. */
export const ResistanceHapticsToggle = ({ value, onChange }: Props): ReactNode => {
  const { t } = useTranslation();

  if (!canVibrate()) return null;

  return (
    <button
      type="button"
      aria-pressed={value}
      title={t('resistance.haptics.hint')}
      onClick={() => onChange(!value)}
      className={`rounded-md px-3 py-2 cursor-pointer ${value ? 'bg-amber-400 text-slate-900 font-semibold' : 'bg-slate-900 text-slate-200'}`}
    >
      {t('resistance.haptics.label')}
    </button>
  );
};
