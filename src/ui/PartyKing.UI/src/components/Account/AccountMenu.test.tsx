import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SWRConfig } from 'swr';
import { AccountMenu } from './AccountMenu';
import { ACCOUNT_HINT_KEY, IDENTITY_HINT_COOKIE } from '@/service/endpoints/account/useAccount';
import envVariables from '@/envVariables';
import { VIEWPORT_READOUT_KEY } from '@/components/Layout/useViewportReadout';
import { COMPAT_VIEW_KEY } from '@/compat/compatView';

const mocks = vi.hoisted(() => ({ me: vi.fn(), logout: vi.fn(), reload: vi.fn() }));

vi.mock('@/service/endpoints/account/accountApi', () => ({ accountApi: { me: mocks.me, logout: mocks.logout } }));
vi.mock('@/utils/reloadPage', () => ({ reloadPage: mocks.reload }));

const IDENTITY = envVariables.identityUrl;

const ann = { id: 'u1', username: 'ann', role: 'User', createdAt: '2026-11-09T12:00:00Z' };

const renderMenu = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <AccountMenu />
    </SWRConfig>,
  );

describe('AccountMenu', () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = `${IDENTITY_HINT_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    mocks.me.mockReset();
    mocks.logout.mockReset();
    mocks.reload.mockReset();
    // jsdom has no cascade layers, which would make it an old TV browser with the compatibility view on by default
    vi.stubGlobal('CSSLayerBlockRule', class {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('for a visitor', () => {
    it('offers to log in without asking who is signed in', () => {
      renderMenu();

      expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
      expect(mocks.me).not.toHaveBeenCalled();
    });

    it('links to the identity service, which brings the visitor back to this page', () => {
      renderMenu();

      const next = encodeURIComponent(window.location.href);
      expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', `${IDENTITY}/login?next=${next}`);
    });

    it('has no menu and no dialog', () => {
      renderMenu();

      expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('notices a login made on the identity service, whose cookie says to ask', async () => {
      document.cookie = `${IDENTITY_HINT_COOKIE}=1`;
      mocks.me.mockResolvedValue(ann);

      renderMenu();

      expect(await screen.findByRole('button', { name: 'ann' })).toBeInTheDocument();
      expect(mocks.me).toHaveBeenCalledTimes(1);
    });
  });

  describe('for a signed-in account', () => {
    beforeEach(() => {
      localStorage.setItem(ACCOUNT_HINT_KEY, 'true');
      mocks.me.mockResolvedValue(ann);
    });

    it('names the account on the button and drops "Account settings" and "Log out"', async () => {
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));

      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'Account settings',
        'Use old TV compatibility view',
        'Log out',
      ]);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('opens the account settings of the identity service from "Account settings"', async () => {
      const assign = vi.fn();
      vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign } as Location);
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Account settings' }));

      expect(assign).toHaveBeenCalledWith(`${IDENTITY}/account`);
      vi.restoreAllMocks();
    });

    it('logs out from "Log out" and offers to log in again', async () => {
      mocks.logout.mockResolvedValue(undefined);
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));

      expect(mocks.logout).toHaveBeenCalledTimes(1);
      expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    });

    it('stays signed in when logging out failed', async () => {
      mocks.logout.mockRejectedValue({ status: 500, message: 'boom' });
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));

      await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
      expect(screen.getByRole('button', { name: 'ann' })).toBeInTheDocument();
    });

    it('has no viewport toggle for a user who is not an admin', async () => {
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));

      expect(screen.queryByRole('menuitem', { name: /viewport size/ })).not.toBeInTheDocument();
    });

    it('switches the compatibility view on, keeps the choice and reloads the page', async () => {
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Use old TV compatibility view' }));

      expect(localStorage.getItem(COMPAT_VIEW_KEY)).toBe('true');
      expect(mocks.reload).toHaveBeenCalledTimes(1);
    });

    it('offers the standard view while the compatibility view is on, and switches back to it', async () => {
      localStorage.setItem(COMPAT_VIEW_KEY, 'true');
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));
      expect(screen.queryByRole('menuitem', { name: 'Use old TV compatibility view' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('menuitem', { name: 'Use standard view' }));

      expect(localStorage.getItem(COMPAT_VIEW_KEY)).toBe('false');
      expect(mocks.reload).toHaveBeenCalledTimes(1);
    });

    it('starts with the compatibility view on in a browser without cascade layers', async () => {
      vi.stubGlobal('CSSLayerBlockRule', undefined);
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'ann' }));

      expect(screen.getByRole('menuitem', { name: 'Use standard view' })).toBeInTheDocument();
    });

    it('offers to log in once the login has expired', async () => {
      mocks.me.mockRejectedValue({ status: 401, message: 'Unauthorized' });
      renderMenu();

      expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    });
  });

  describe('for an admin', () => {
    beforeEach(() => {
      localStorage.setItem(ACCOUNT_HINT_KEY, 'true');
      mocks.me.mockResolvedValue({ ...ann, username: 'boss', role: 'Admin' });
    });

    it('adds the viewport toggle after "Account settings"', async () => {
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'boss' }));

      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'Account settings',
        'Use old TV compatibility view',
        'Show viewport size',
        'Log out',
      ]);
    });

    it('turns the readout on and then off again', async () => {
      renderMenu();

      await userEvent.click(await screen.findByRole('button', { name: 'boss' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Show viewport size' }));
      expect(localStorage.getItem(VIEWPORT_READOUT_KEY)).toBe('true');

      await userEvent.click(screen.getByRole('button', { name: 'boss' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Hide viewport size' }));
      expect(localStorage.getItem(VIEWPORT_READOUT_KEY)).toBe('false');
    });
  });
});
