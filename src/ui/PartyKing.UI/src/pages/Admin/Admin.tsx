import { FormEvent, ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import useSWR, { useSWRConfig } from 'swr';
import { errorMessage, inputClass, primaryButton, secondaryButton } from '@/components/Account/accountForm';
import { sessionGamesPath, sessionPath } from '@/router/constants';
import { HTTP_STATUS_CODE } from '@/service/constants';
import { accountApi } from '@/service/endpoints/account/accountApi';
import { useAccount } from '@/service/endpoints/account/useAccount';
import { adminApi } from '@/service/endpoints/admin/adminApi';
import { SessionDto } from '@/service/endpoints/sessions/types';
import {
  MAX_PLOT_WINDOW_TIMEOUT_SECONDS,
  MIN_PLOT_WINDOW_TIMEOUT_SECONDS,
} from '@/service/endpoints/site/types';
import { siteSettingsKey } from '@/service/endpoints/site/useSiteSettings';
import { identityLinks } from '@/service/identityLinks';
import { formatDateTime } from '@/utils/formatDateTime';

const MIN_PASSWORD_LENGTH = 4;
const DEFAULT_TIMEOUT_SECONDS = 60;

export const Admin = (): ReactNode => {
  const { t } = useTranslation();
  const { account, isLoading, error, signedOut } = useAccount({ alwaysCheck: true });
  const isAdmin = account?.role === 'Admin';

  return (
    <div className="w-full min-h-full bg-slate-800 text-slate-400">
      <div className="max-w-xl mx-auto pt-6">
        <h1 className="px-2 pt-4 text-2xl text-slate-200">{t('admin.title')}</h1>

        {isLoading && <p className="px-2">{t('admin.checkingLogin')}</p>}
        {error && <p className="px-2 text-amber-500">{t('admin.apiUnreachable')}</p>}
        {!isLoading && !error && !account && (
          <div className="px-2 pt-4 space-y-2">
            <p>{t('admin.loginNeeded')}</p>
            <a className={`${primaryButton} inline-block`} href={identityLinks.login()}>
              {t('account.logIn')}
            </a>
          </div>
        )}
        {account && !isAdmin && <NotAnAdmin username={account.username} onLoggedOut={signedOut} />}
        {isAdmin && <SiteSettings onLoggedOut={signedOut} />}
        {isAdmin && <Sessions onLoggedOut={signedOut} />}
      </div>
    </div>
  );
};

/** Signed in, but with a user account: the admin panel needs an admin one. */
const NotAnAdmin = ({ username, onLoggedOut }: { username: string; onLoggedOut: () => void }): ReactNode => {
  const { t } = useTranslation();

  const logout = async () => {
    await accountApi.logout().catch(() => undefined);
    onLoggedOut();
  };

  return (
    <div className="px-2 pt-4 space-y-2">
      <p>{t('admin.notAnAdmin', { name: username })}</p>
      <button className={secondaryButton} onClick={logout}>
        {t('admin.logOut')}
      </button>
    </div>
  );
};

/**
 * The settings of the whole site. For now the plot card timeout of the Resistance game: how long a window waits for the
 * players who hold a card before it counts them as not playing one. A game may set its own, or none.
 */
const SiteSettings = ({ onLoggedOut }: { onLoggedOut: () => void }): ReactNode => {
  const { t } = useTranslation();
  const { mutate: mutateGlobal } = useSWRConfig();
  const { data: settings, mutate } = useSWR('admin-settings', adminApi.getSettings, { revalidateOnFocus: false });
  const [limited, setLimited] = useState<boolean>();
  const [seconds, setSeconds] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const saved = settings?.plotWindowTimeoutSeconds;
  const isLimited = limited ?? (saved !== undefined && saved > 0);
  const shownSeconds = seconds ?? String(saved ? saved : DEFAULT_TIMEOUT_SECONDS);
  const value = isLimited ? Number(shownSeconds) : 0;
  const valid =
    value === 0 ||
    (Number.isInteger(value) && value >= MIN_PLOT_WINDOW_TIMEOUT_SECONDS && value <= MAX_PLOT_WINDOW_TIMEOUT_SECONDS);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const changed = await adminApi.changeSettings({ plotWindowTimeoutSeconds: value });
      await mutate(changed, { revalidate: false });
      // The games that inherit the value show it in their settings
      void mutateGlobal(siteSettingsKey);
      setLimited(undefined);
      setSeconds(undefined);
      setMessage(t('admin.settingsSaved'));
    } catch (error) {
      if ((error as { status?: number })?.status === HTTP_STATUS_CODE.UNAUTHORIZED) {
        onLoggedOut();
        return;
      }
      setMessage(errorMessage(error, t('common.somethingWentWrong')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form aria-label={t('admin.siteSettings.title')} className="mt-4 mx-2 p-3 bg-slate-900 rounded-md space-y-2" onSubmit={save}>
      <h2 className="text-lg text-slate-200">{t('admin.siteSettings.title')}</h2>
      <p className="text-sm text-slate-500">{t('admin.siteSettings.plotTimeoutDescription')}</p>
      <label className="flex items-center gap-2 text-slate-200">
        <input
          type="checkbox"
          checked={isLimited}
          disabled={settings === undefined || busy}
          onChange={(e) => setLimited(e.target.checked)}
        />
        {t('admin.siteSettings.plotTimeoutEnabled')}
      </label>
      <label className="flex items-center gap-2 text-slate-200">
        <input
          className={`${inputClass} w-28`}
          type="number"
          min={MIN_PLOT_WINDOW_TIMEOUT_SECONDS}
          max={MAX_PLOT_WINDOW_TIMEOUT_SECONDS}
          value={shownSeconds}
          disabled={settings === undefined || busy || !isLimited}
          onChange={(e) => setSeconds(e.target.value)}
          aria-label={t('admin.siteSettings.plotTimeoutSeconds')}
        />
        {t('admin.siteSettings.unit', { min: MIN_PLOT_WINDOW_TIMEOUT_SECONDS, max: MAX_PLOT_WINDOW_TIMEOUT_SECONDS })}
      </label>
      <button type="submit" disabled={busy || settings === undefined || !valid} className={primaryButton}>
        {t('admin.siteSettings.save')}
      </button>
      {message && <p className="text-sm text-amber-500">{message}</p>}
    </form>
  );
};

const Sessions = ({ onLoggedOut }: { onLoggedOut: () => void }): ReactNode => {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const { data: sessions, mutate } = useSWR('admin-sessions', adminApi.listSessions, { refreshInterval: 10000 });

  // Runs an admin action, then refreshes the list; a lost login sends the admin back to the login form
  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      setMessage(success ?? null);
      await mutate();
    } catch (error) {
      if ((error as { status?: number })?.status === HTTP_STATUS_CODE.UNAUTHORIZED) {
        onLoggedOut();
        return;
      }
      setMessage(errorMessage(error, t('common.somethingWentWrong')));
    } finally {
      setBusy(false);
    }
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    await run(() => adminApi.createSession(name.trim(), password), t('admin.sessionCreated'));
    setName('');
    setPassword('');
  };

  const remove = (session: SessionDto) => {
    if (window.confirm(t('admin.confirmDelete', { name: session.name, code: session.code }))) {
      void run(() => adminApi.deleteSession(session.id), t('admin.sessionDeleted'));
    }
  };

  const release = (session: SessionDto) => {
    if (window.confirm(t('admin.confirmRemoveHost', { host: session.hostName, name: session.name }))) {
      void run(() => adminApi.releaseHost(session.id), t('admin.hostRemoved'));
    }
  };

  // Only an admin can call off the deletion a guest asked for; the host's own way out is to delete at once
  const cancelDeletion = (session: SessionDto) => {
    if (window.confirm(t('admin.confirmCancelDeletion', { name: session.name }))) {
      void run(() => adminApi.cancelSessionDeletion(session.id), t('admin.deletionCancelled'));
    }
  };

  const logout = async () => {
    await accountApi.logout().catch(() => undefined);
    onLoggedOut();
  };

  const copyLink = async (session: SessionDto) => {
    await navigator.clipboard?.writeText(`${window.location.origin}${sessionPath(session.id)}`);
    setMessage(t('admin.linkCopied', { name: session.name }));
  };

  return (
    <>
      <form className="flex flex-wrap gap-2 mt-4 px-2" onSubmit={create}>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('admin.newSessionNamePlaceholder')}
          aria-label={t('admin.newSessionNameLabel')}
          maxLength={60}
        />
        <input
          className={inputClass}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t('admin.sessionPasswordPlaceholder')}
          autoComplete="new-password"
          aria-label={t('admin.newSessionPasswordLabel')}
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={100}
          required
        />
        <button
          type="submit"
          disabled={busy || password.length < MIN_PASSWORD_LENGTH}
          className={`${primaryButton} shrink-0`}
        >
          {t('admin.createSession')}
        </button>
      </form>

      {message && <p className="px-2 pt-2 text-sm text-amber-500">{message}</p>}

      <ul className="px-2 py-4 space-y-2">
        {(sessions ?? []).map((session) => (
          <li key={session.id} className="p-3 bg-slate-900 rounded-md">
            <div className="flex items-center justify-between gap-2">
              <Link to={sessionPath(session.id)} className="truncate text-lg text-slate-200 hover:underline">
                {session.name}
              </Link>
              <span className="font-mono text-amber-500">{session.code}</span>
            </div>
            <div className="text-sm text-slate-500">
              {session.hasHost ? t('common.hostName', { name: session.hostName }) : t('common.noHost')}
            </div>
            {session.deletionScheduledAt && (
              <div className="mt-1 text-sm text-amber-500">
                {t('admin.deletionScheduled', { date: formatDateTime(session.deletionScheduledAt, i18n.language) })}
              </div>
            )}
            <div className="flex flex-wrap gap-2 mt-2">
              <button className={secondaryButton} disabled={busy} onClick={() => copyLink(session)}>
                {t('admin.copyLink')}
              </button>
              <Link to={sessionGamesPath(session.id)} className={secondaryButton}>
                {t('admin.games')}
              </Link>
              {session.hasHost && (
                <button className={secondaryButton} disabled={busy} onClick={() => release(session)}>
                  {t('admin.removeHost')}
                </button>
              )}
              {session.deletionScheduledAt && (
                <button className={secondaryButton} disabled={busy} onClick={() => cancelDeletion(session)}>
                  {t('admin.cancelDeletion')}
                </button>
              )}
              <button className={`${secondaryButton} text-red-400`} disabled={busy} onClick={() => remove(session)}>
                {t('admin.delete')}
              </button>
            </div>
          </li>
        ))}
        {sessions?.length === 0 && <li>{t('common.noSessionsYet')}</li>}
      </ul>

      <div className="flex flex-wrap gap-2 px-2 pb-4">
        <a className={secondaryButton} href={identityLinks.adminUsers()}>
          {t('admin.registeredUsers')}
        </a>
        <button className={secondaryButton} onClick={logout}>
          {t('admin.logOut')}
        </button>
      </div>
    </>
  );
};
