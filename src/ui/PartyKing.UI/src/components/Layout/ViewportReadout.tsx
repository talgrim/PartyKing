import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isDevEmbedded } from '@/service/devPersona';
import { useIsAdmin } from '@/service/endpoints/account/useAccount';
import { useViewportInfo } from '@/components/Layout/useViewportInfo';
import { useViewportReadout } from '@/components/Layout/useViewportReadout';

/**
 * A debugging aid for admins: the size of the viewport in a corner of every page, to find out why something does not fit
 * (the TV view of Resistance, the site bar wrapping). It is fixed and lets every click through, and sits above the full
 * screen views, so it can be left on over a game board whose menu is hidden. The toggle is in the account menu.
 */
export const ViewportReadout = (): ReactNode => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const [enabled] = useViewportReadout();
  const visible = isAdmin && enabled && !isDevEmbedded;
  const info = useViewportInfo(visible);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label={t('viewport.label')}
      className="pointer-events-none fixed right-2 bottom-2 z-[60] rounded-md bg-slate-950/80 px-2 py-1 font-mono text-xs leading-tight text-slate-200 shadow-lg"
    >
      <div className="font-semibold text-amber-500">
        {info.width} × {info.height} · {info.breakpoint}
      </div>
      {info.visual && (
        <div>
          {t('viewport.visual')} {info.visual.width} × {info.visual.height}
        </div>
      )}
      <div>
        {t('viewport.pixelRatio')} {info.pixelRatio} · {t('viewport.siteBar')} {info.siteBarHeight}px
      </div>
    </div>
  );
};
