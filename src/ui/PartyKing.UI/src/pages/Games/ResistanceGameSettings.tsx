import { ReactNode, useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import { Dialog, DialogContent, DialogTitle } from '@mui/material';
import { gamesApi } from '@/service/endpoints/games/gamesApi';
import {
  ResistanceAssassinOptions,
  ResistanceReverserOptions,
  ResistanceReverserSides,
  ResistanceSpyPicking,
} from '@/service/endpoints/games/types';
import { useResistanceGame } from '@/service/endpoints/games/useResistanceGame';
import {
  MAX_PLOT_WINDOW_TIMEOUT_SECONDS,
  MIN_PLOT_WINDOW_TIMEOUT_SECONDS,
} from '@/service/endpoints/site/types';
import { useSiteSettings } from '@/service/endpoints/site/useSiteSettings';
import { useTranslation } from 'react-i18next';
import { ResistanceGameMasterSettings } from './ResistanceGameMasterSettings';
import { assassinCharactersProblem } from './resistance/assassinCharacters';

/** The optional characters of the Assassin module: the option name of the request and its flag in the rules. */
const ASSASSIN_OPTIONS = [
  { option: 'bodyGuard', flag: 'bodyGuardEnabled' },
  { option: 'deepCover', flag: 'deepCoverEnabled' },
  { option: 'blindSpy', flag: 'blindSpyEnabled' },
  { option: 'falseCommander', flag: 'falseCommanderEnabled' },
] as const;

/** How the plot card timeout of a game is chosen: the site-wide value, none at all, or a value of its own. */
type TimeoutMode = 'inherit' | 'off' | 'custom';

const timeoutModeOf = (seconds: number | null | undefined): TimeoutMode => {
  if (seconds == null) return 'inherit';

  return seconds === 0 ? 'off' : 'custom';
};

type Props = {
  sessionId: string;
  open: boolean;
  onClose: () => void;
};

type SectionProps = {
  title: string;
  description: string;
  /** The module's settings, shown on the left. */
  children: ReactNode;
};

/** One module: its settings on the left and its description on the right (stacked on a narrow screen). */
const SettingsSection = ({ title, description, children }: SectionProps): ReactNode => (
  <section aria-label={title} className="p-4 bg-slate-900 rounded-lg">
    <h3 className="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">{title}</h3>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">{children}</div>
      <p className="text-sm text-slate-400">{description}</p>
    </div>
  </section>
);

/**
 * Host and admins: switches the optional modules of the game on and off, one section per module with a short description.
 * The plot cards add-on, the Inquisitor and Reverser modules and the Blind Spies variant exist. The modules can be changed until the game starts.
 */
export const ResistanceGameSettings = ({ sessionId, open, onClose }: Props): ReactNode => {
  const { t } = useTranslation();
  const { data: game, mutate } = useResistanceGame(sessionId);
  const { data: site } = useSiteSettings();
  const [message, setMessage] = useState<string>();
  // The number being typed, kept as text until it is valid, so the field can be emptied on the way to a new value
  const [typedTimeout, setTypedTimeout] = useState<string>();

  const started = game?.startedAt != null;
  // The sides only matter while the module is on, and like every setting they lock when the game starts
  const sidesDisabled = game === undefined || started || !game.rules.reverserEnabled;

  const timeoutMode = timeoutModeOf(game?.rules.plotWindowTimeoutSeconds);
  const siteTimeout = site?.plotWindowTimeoutSeconds;

  const setPlotWindowTimeout = async (seconds: number | null) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistancePlotWindowTimeout(sessionId, seconds), { revalidate: false });
      setTypedTimeout(undefined);
    } catch {
      setMessage(t('resistance.settings.plotTimeoutFailed'));
    }
  };

  const chooseTimeoutMode = (mode: TimeoutMode) => {
    if (mode === 'inherit') return void setPlotWindowTimeout(null);
    if (mode === 'off') return void setPlotWindowTimeout(0);

    // Start from the site-wide value when it is a number of seconds, else a minute
    const start = siteTimeout != null && siteTimeout > 0 ? siteTimeout : 60;
    void setPlotWindowTimeout(start);
  };

  const commitTypedTimeout = () => {
    if (typedTimeout === undefined) return;

    const seconds = Number(typedTimeout);
    const valid =
      Number.isInteger(seconds) &&
      seconds >= MIN_PLOT_WINDOW_TIMEOUT_SECONDS &&
      seconds <= MAX_PLOT_WINDOW_TIMEOUT_SECONDS;
    if (valid) {
      void setPlotWindowTimeout(seconds);
    } else {
      setTypedTimeout(undefined);
      setMessage(t('resistance.settings.plotTimeout.invalid', { min: MIN_PLOT_WINDOW_TIMEOUT_SECONDS, max: MAX_PLOT_WINDOW_TIMEOUT_SECONDS }));
    }
  };

  const setPlotCards = async (enabled: boolean) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistancePlotCards(sessionId, enabled), { revalidate: false });
    } catch {
      setMessage(t('resistance.settings.plotCardsFailed'));
    }
  };

  const setInquisitor = async (enabled: boolean) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistanceInquisitor(sessionId, enabled), { revalidate: false });
    } catch {
      setMessage(t('resistance.settings.inquisitorFailed'));
    }
  };

  const setBlindSpies = async (enabled: boolean) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistanceBlindSpies(sessionId, enabled), { revalidate: false });
    } catch {
      setMessage(t('resistance.settings.blindSpiesFailed'));
    }
  };

  const setAssassin = async (enabled: boolean, options?: ResistanceAssassinOptions) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistanceAssassin(sessionId, enabled, options), { revalidate: false });
    } catch {
      setMessage(t('resistance.settings.assassinFailed'));
    }
  };

  // The Assassin does not combine with Blind Spies, the Reverser or the Defectors: each is greyed out while the other is on
  const assassinOn = game?.rules.assassinEnabled ?? false;
  const assassinProblem = game === undefined ? null : assassinCharactersProblem(game);
  const assassinBlocked = game?.rules.blindSpiesEnabled || game?.rules.reverserEnabled || game?.rules.defectorEnabled;

  const defectorChoiceDisabled = game === undefined || started || !game.rules.defectorEnabled;

  const setDefector = async (enabled: boolean, knowEachOther?: boolean) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistanceDefector(sessionId, enabled, knowEachOther), { revalidate: false });
    } catch {
      setMessage(t('resistance.settings.defectorFailed'));
    }
  };

  const setSpyPicking = async (spyPicking: ResistanceSpyPicking) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistanceSpyPicking(sessionId, spyPicking), { revalidate: false });
    } catch {
      setMessage(t('resistance.settings.spyPickingFailed'));
    }
  };

  const setReverser = async (enabled: boolean, options?: ResistanceReverserOptions) => {
    setMessage(undefined);
    try {
      await mutate(gamesApi.setResistanceReverser(sessionId, enabled, options), { revalidate: false });
    } catch {
      setMessage(t('resistance.settings.reverserFailed'));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="resistance-settings-title"
      fullWidth
      maxWidth="sm"
      // MUI's emotion styles are unlayered and beat Tailwind's layered utilities, hence the important modifier; from
      // 1024 px wide the dialog grows from MUI's "sm" (600 px) to 56rem
      slotProps={{ paper: { className: 'bg-slate-800! text-slate-200! rounded-xl! lg:max-w-4xl!' } }}
    >
      <DialogTitle id="resistance-settings-title" className="flex! items-center justify-between text-xl! font-semibold!">
        {t('resistance.settings.title')}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          title={t('common.close')}
          className="p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
        >
          <CloseIcon />
        </button>
      </DialogTitle>
      <DialogContent className="space-y-4">
        {started && <p className="text-sm text-amber-500">{t('resistance.settings.started')}</p>}
        <SettingsSection
          title={t('resistance.settings.gameMaster.title')}
          description={t('resistance.settings.gameMaster.description')}
        >
          <ResistanceGameMasterSettings
            sessionId={sessionId}
            game={game}
            open={open}
            onMessage={setMessage}
            onChanged={(changed) => mutate(changed, { revalidate: false })}
          />
        </SettingsSection>
        <SettingsSection
          title={t('resistance.settings.spyPicking.title')}
          description={t('resistance.settings.spyPicking.description')}
        >
          <label className="flex flex-col gap-1 text-sm text-slate-200">
            {t('resistance.settings.spyPicking.label')}
            <select
              value={game?.rules.spyPicking ?? 'Default'}
              disabled={game === undefined || started}
              onChange={(event) => void setSpyPicking(event.target.value as ResistanceSpyPicking)}
              className="rounded bg-slate-700 p-1 text-slate-100 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:opacity-60"
            >
              <option value="Default">{t('resistance.settings.spyPicking.default')}</option>
              <option value="Karmic">{t('resistance.settings.spyPicking.karmic')}</option>
            </select>
          </label>
        </SettingsSection>
        <SettingsSection
          title={t('resistance.settings.plotCards.title')}
          description={t('resistance.settings.plotCards.description')}
        >
          <label className="flex items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              checked={game?.rules.plotCardsEnabled ?? false}
              disabled={game === undefined || started}
              onChange={(event) => void setPlotCards(event.target.checked)}
            />
            {t('resistance.settings.plotCards.toggle')}
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-200">
            {t('resistance.settings.plotTimeout.label')}
            <select
              value={timeoutMode}
              disabled={game === undefined || started}
              onChange={(event) => chooseTimeoutMode(event.target.value as TimeoutMode)}
              className="rounded bg-slate-700 p-1 text-slate-100 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:opacity-60"
            >
              <option value="inherit">
                {siteTimeout == null
                  ? t('resistance.settings.plotTimeout.inherit')
                  : t('resistance.settings.plotTimeout.inheritValue', {
                      value: siteTimeout === 0 ? t('resistance.settings.plotTimeout.none') : t('resistance.settings.plotTimeout.seconds', { count: siteTimeout }),
                    })}
              </option>
              <option value="off">{t('resistance.settings.plotTimeout.off')}</option>
              <option value="custom">{t('resistance.settings.plotTimeout.custom')}</option>
            </select>
          </label>
          {timeoutMode === 'custom' && (
            <label className="flex items-center gap-2 text-sm text-slate-200">
              <input
                type="number"
                min={MIN_PLOT_WINDOW_TIMEOUT_SECONDS}
                max={MAX_PLOT_WINDOW_TIMEOUT_SECONDS}
                value={typedTimeout ?? String(game?.rules.plotWindowTimeoutSeconds ?? '')}
                disabled={game === undefined || started}
                onChange={(event) => setTypedTimeout(event.target.value)}
                onBlur={commitTypedTimeout}
                className="w-24 rounded bg-slate-700 p-1 text-slate-100 disabled:opacity-60"
              />
              {t('resistance.settings.plotTimeout.unit')}
            </label>
          )}
        </SettingsSection>
        <SettingsSection
          title={t('resistance.settings.inquisitor.title')}
          description={t('resistance.settings.inquisitor.description')}
        >
          <label className="flex items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              checked={game?.rules.inquisitorEnabled ?? false}
              disabled={game === undefined || started}
              onChange={(event) => void setInquisitor(event.target.checked)}
            />
            {t('resistance.settings.inquisitor.toggle')}
          </label>
        </SettingsSection>
        <SettingsSection
          title={t('resistance.settings.blindSpies.title')}
          description={t('resistance.settings.blindSpies.description')}
        >
          <label className="flex items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              checked={game?.rules.blindSpiesEnabled ?? false}
              disabled={game === undefined || started || assassinOn}
              onChange={(event) => void setBlindSpies(event.target.checked)}
            />
            {t('resistance.settings.blindSpies.toggle')}
          </label>
        </SettingsSection>
        <SettingsSection
          title={t('resistance.settings.reverser.title')}
          description={t('resistance.settings.reverser.description')}
        >
          <label className="flex items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              checked={game?.rules.reverserEnabled ?? false}
              disabled={game === undefined || started || assassinOn}
              onChange={(event) => void setReverser(event.target.checked)}
            />
            {t('resistance.settings.reverser.toggle')}
          </label>
          <label className={`flex flex-col gap-1 text-sm ${sidesDisabled ? 'text-slate-500' : 'text-slate-200'}`}>
            {t('resistance.settings.reverser.sides')}
            <select
              value={game?.rules.reverserSides ?? 'Both'}
              disabled={sidesDisabled}
              onChange={(event) => void setReverser(true, { sides: event.target.value as ResistanceReverserSides })}
              className="rounded bg-slate-700 p-1 text-slate-100 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:opacity-60"
            >
              <option value="Both">{t('resistance.settings.reverser.sidesBoth')}</option>
              <option value="Resistance">{t('resistance.settings.reverser.sidesResistance')}</option>
              <option value="Spy">{t('resistance.settings.reverser.sidesSpy')}</option>
            </select>
          </label>
          <label className={`flex items-center gap-2 text-sm ${sidesDisabled ? 'text-slate-500' : 'text-slate-200'}`}>
            <input
              type="checkbox"
              checked={game?.rules.reverserSpyKnowsSpies ?? true}
              disabled={sidesDisabled}
              onChange={(event) => void setReverser(true, { spyKnowsSpies: event.target.checked })}
            />
            {t('resistance.settings.reverser.spyKnowsSpies')}
          </label>
        </SettingsSection>
        <SettingsSection
          title={t('resistance.settings.defector.title')}
          description={t('resistance.settings.defector.description')}
        >
          <label className="flex items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              checked={game?.rules.defectorEnabled ?? false}
              disabled={game === undefined || started || assassinOn}
              onChange={(event) => void setDefector(event.target.checked)}
            />
            {t('resistance.settings.defector.toggle')}
          </label>
          <label className={`flex items-center gap-2 text-sm ${defectorChoiceDisabled ? 'text-slate-500' : 'text-slate-200'}`}>
            <input
              type="checkbox"
              checked={game?.rules.defectorsKnowEachOther ?? false}
              disabled={defectorChoiceDisabled}
              onChange={(event) => void setDefector(true, event.target.checked)}
            />
            {t('resistance.settings.defector.knowEachOther')}
          </label>
        </SettingsSection>
        <SettingsSection
          title={t('resistance.settings.assassin.title')}
          description={t('resistance.settings.assassin.description')}
        >
          <label className="flex items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              checked={assassinOn}
              disabled={game === undefined || started || (!assassinOn && !!assassinBlocked)}
              onChange={(event) => void setAssassin(event.target.checked)}
            />
            {t('resistance.settings.assassin.toggle')}
          </label>
          {ASSASSIN_OPTIONS.map(({ option, flag }) => (
            <label key={option} className={`flex items-center gap-2 text-sm ${assassinOn ? 'text-slate-200' : 'text-slate-500'}`}>
              <input
                type="checkbox"
                checked={game?.rules[flag] ?? false}
                disabled={game === undefined || started || !assassinOn}
                onChange={(event) => void setAssassin(true, { [option]: event.target.checked })}
              />
              {t(`resistance.settings.assassin.${option}`)}
            </label>
          ))}
          {assassinProblem && <p className="text-sm text-amber-500">{t(`resistance.settings.assassin.${assassinProblem}`)}</p>}
        </SettingsSection>
        {message && <p className="text-amber-500">{message}</p>}
      </DialogContent>
    </Dialog>
  );
};
