import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';

type HideChromeButtonProps = {
  hidden: boolean;
  onToggle: (hidden: boolean) => void;
};

/**
 * The icon in the upper-left corner of a game board that hides, or brings back, the chrome around it (see
 * `useHideChrome`). It stays on the screen when the chrome is hidden, faint until the pointer is over it.
 */
export const HideChromeButton: FC<HideChromeButtonProps> = ({ hidden, onToggle }) => {
  const { t } = useTranslation();
  const label = hidden ? t('chrome.show') : t('chrome.hide');

  return (
    <button
      type="button"
      onClick={() => onToggle(!hidden)}
      aria-label={label}
      title={label}
      aria-pressed={hidden}
      className="absolute top-2 left-2 z-40 rounded-full bg-black/50 p-2 text-white opacity-40 hover:opacity-100 cursor-pointer"
    >
      {hidden ? <FullscreenExitIcon /> : <FullscreenIcon />}
    </button>
  );
};
