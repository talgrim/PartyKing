import { act, render, screen } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { ViewportReadout } from './ViewportReadout';
import { VIEWPORT_READOUT_KEY } from './useViewportReadout';
import { ACCOUNT_HINT_KEY } from '@/service/endpoints/account/useAccount';

const mocks = vi.hoisted(() => ({ me: vi.fn() }));

vi.mock('@/service/endpoints/account/accountApi', () => ({ accountApi: { me: mocks.me } }));

const signIn = (role: 'Admin' | 'User') => {
  localStorage.setItem(ACCOUNT_HINT_KEY, 'true');
  mocks.me.mockResolvedValue({ id: 'a1', username: 'boss', role, createdAt: '2026-11-09T12:00:00Z' });
};

const resizeTo = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
};

const renderReadout = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ViewportReadout />
    </SWRConfig>,
  );

describe('ViewportReadout', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.me.mockReset();
    resizeTo(1280, 720);
  });

  it('shows the size and the breakpoint to an admin who turned it on', async () => {
    signIn('Admin');
    localStorage.setItem(VIEWPORT_READOUT_KEY, 'true');

    renderReadout();

    expect(await screen.findByRole('status', { name: 'Viewport size' })).toHaveTextContent('1280 × 720 · xl');
  });

  it('follows the window when it is resized', async () => {
    signIn('Admin');
    localStorage.setItem(VIEWPORT_READOUT_KEY, 'true');
    renderReadout();
    await screen.findByRole('status');

    act(() => resizeTo(600, 900));

    expect(screen.getByRole('status')).toHaveTextContent('600 × 900 · base');
  });

  it('lets every click through', async () => {
    signIn('Admin');
    localStorage.setItem(VIEWPORT_READOUT_KEY, 'true');

    renderReadout();

    expect(await screen.findByRole('status')).toHaveClass('pointer-events-none');
  });

  it('stays hidden while it is off', async () => {
    signIn('Admin');

    renderReadout();

    await vi.waitFor(() => expect(mocks.me).toHaveBeenCalled());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('stays hidden for a user who is not an admin, even with the flag left on', async () => {
    signIn('User');
    localStorage.setItem(VIEWPORT_READOUT_KEY, 'true');

    renderReadout();

    await vi.waitFor(() => expect(mocks.me).toHaveBeenCalled());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('stays hidden for a visitor', () => {
    localStorage.setItem(VIEWPORT_READOUT_KEY, 'true');

    renderReadout();

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
