import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SWRConfig, useSWRConfig } from 'swr';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Resistance } from './Resistance';
import { useSessionMusicHub } from '@/service/realtime/useSessionMusicHub';
import { resistanceKey } from '@/service/realtime/sessionMusicEvents';
import { ApiError } from '@/service/ApiError';

const mocks = vi.hoisted(() => ({
  embedded: false,
  role: { isHost: false, isAdmin: true },
  getResistance: vi.fn(),
  getResistancePresence: vi.fn(),
  getResistanceSummary: vi.fn(),
  openResistance: vi.fn(),
  startResistance: vi.fn(),
  refreshResistanceRules: vi.fn(),
  setResistancePlotCards: vi.fn(),
  setResistanceInquisitor: vi.fn(),
  setResistanceBlindSpies: vi.fn(),
  setResistancePlotWindowTimeout: vi.fn(),
  setResistanceSpyPicking: vi.fn(),
  setResistanceGameMaster: vi.fn(),
  setResistanceSpies: vi.fn(),
  getResistanceGameMaster: vi.fn(),
  setResistanceReverser: vi.fn(),
  setResistanceDefector: vi.fn(),
  setResistanceAssassin: vi.fn(),
  assassinateResistancePlayer: vi.fn(),
  examineResistancePlayer: vi.fn(),
  confirmResistanceInquisition: vi.fn(),
  selectResistanceTeam: vi.fn(),
  voteResistanceTeam: vi.fn(),
  playResistanceMissionCard: vi.fn(),
  continueResistance: vi.fn(),
  restartResistance: vi.fn(),
  abortResistance: vi.fn(),
  endResistance: vi.fn(),
  setResistanceSeatReleased: vi.fn(),
}));

vi.mock('@/service/devPersona', () => ({
  devPersona: undefined,
  withDevPersona: (path: string) => path,
  get isDevEmbedded() {
    return mocks.embedded;
  },
}));
vi.mock('@/service/endpoints/sessions/useViewerRole', () => ({ useViewerRole: () => mocks.role }));
vi.mock('@/service/realtime/useSessionMusicHub', () => ({ useSessionMusicHub: vi.fn() }));
vi.mock('@/pages/Games/resistance/ResistanceQueuePanel', () => ({
  ResistanceQueuePanel: () => <section aria-label="Music queue panel">queue panel</section>,
}));
vi.mock('@/service/endpoints/site/siteApi', () => ({
  siteApi: { getSettings: () => Promise.resolve({ plotWindowTimeoutSeconds: 60 }) },
}));
vi.mock('@/service/endpoints/games/gamesApi', () => ({
  gamesApi: {
    getResistance: mocks.getResistance,
    getResistancePresence: mocks.getResistancePresence,
    getResistanceSummary: mocks.getResistanceSummary,
    openResistance: mocks.openResistance,
    startResistance: mocks.startResistance,
    refreshResistanceRules: mocks.refreshResistanceRules,
    setResistancePlotCards: mocks.setResistancePlotCards,
    setResistanceInquisitor: mocks.setResistanceInquisitor,
    setResistanceBlindSpies: mocks.setResistanceBlindSpies,
    setResistancePlotWindowTimeout: mocks.setResistancePlotWindowTimeout,
    setResistanceSpyPicking: mocks.setResistanceSpyPicking,
    setResistanceGameMaster: mocks.setResistanceGameMaster,
    setResistanceSpies: mocks.setResistanceSpies,
    getResistanceGameMaster: mocks.getResistanceGameMaster,
    setResistanceReverser: mocks.setResistanceReverser,
    setResistanceDefector: mocks.setResistanceDefector,
    setResistanceAssassin: mocks.setResistanceAssassin,
    assassinateResistancePlayer: mocks.assassinateResistancePlayer,
    examineResistancePlayer: mocks.examineResistancePlayer,
    confirmResistanceInquisition: mocks.confirmResistanceInquisition,
    selectResistanceTeam: mocks.selectResistanceTeam,
    voteResistanceTeam: mocks.voteResistanceTeam,
    playResistanceMissionCard: mocks.playResistanceMissionCard,
    continueResistance: mocks.continueResistance,
    restartResistance: mocks.restartResistance,
    abortResistance: mocks.abortResistance,
    endResistance: mocks.endResistance,
    setResistanceSeatReleased: mocks.setResistanceSeatReleased,
  },
}));

const lobby = (names: string[], isOpen = false) => ({
  createdAt: '2026-10-29T10:00:00Z',
  isOpen,
  gameMaster: null as 'Host' | 'Admin' | null,
  players: names.map((name, i) => ({ id: `p${i}`, name })),
  yourPlayerId: null,
  maxPlayers: 10,
  startedAt: null,
  leaderPlayerId: null,
  yourRole: null,
  yourCharacter: null,
  fellowDefectorId: null,
  defectorFlips: [] as boolean[],
  fellowSpies: null,
  missionNumber: 1,
  requiredTeamSize: null,
  teamPlayerIds: [] as string[],
  phase: null as string | null,
  rejectedTeams: 0,
  winner: null as string | null,
  votedPlayerIds: [] as string[],
  yourVote: null as boolean | null,
  votes: null as { playerId: string; approve: boolean }[] | null,
  voteApproved: null as boolean | null,
  revealedRoles: null as { playerId: string; role: string }[] | null,
  requiredFails: null as number | null,
  playedMissionPlayerIds: [] as string[],
  yourMissionCard: null as string | null,
  missionResults: [] as {
    missionNumber: number;
    succeeded: boolean;
    failCount: number;
    reverseCount: number;
    teamPlayerIds: string[];
  }[],
  yourPlotCards: [] as unknown[],
  plotCardCounts: [] as unknown[],
  opinionMakerPlayerIds: [] as string[],
  opinionMakerVotes: [] as unknown[],
  playedPlotCards: [] as unknown[],
  yourReveals: [] as unknown[],
  yourPeeks: [] as unknown[],
  inquisitorPlayerId: null,
  pastInquisitorPlayerIds: [] as unknown[],
  inquisitionExaminerPlayerId: null,
  inquisitionExaminedPlayerId: null,
  yourInquisition: null,
  assassinationTargetPlayerId: null,
  leaderWindowPassedPlayerIds: [] as unknown[],
  plotWindowSecondsLeft: null,
  rules: {
    playerCounts: [5, 6, 7, 8, 9, 10].map((playerCount) => ({
      playerCount,
      spies: Math.ceil(playerCount / 3),
      teamSizes: ({ 5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4] } as Record<number, number[]>)[
        playerCount
      ] ?? [3, 4, 4, 5, 5],
      requiredFails: [1, 1, 1, playerCount >= 7 ? 2 : 1, 1],
    })),
    plotCardsEnabled: false,
    plotCardsPerRound: 1,
    inquisitorEnabled: false,
    blindSpiesEnabled: false,
    reverserEnabled: false,
    reverserSides: 'Both',
    reverserSpyKnowsSpies: true,
    defectorEnabled: false,
    defectorsKnowEachOther: false,
    assassinEnabled: false,
    bodyGuardEnabled: false,
    deepCoverEnabled: false,
    blindSpyEnabled: false,
    falseCommanderEnabled: false,
    plotWindowTimeoutSeconds: null,
    spyPicking: 'Default',
  },
});

const started = (names: string[], extra: object = {}) => ({
  ...lobby(names, true),
  startedAt: '2026-10-29T11:00:00Z',
  leaderPlayerId: 'p1',
  requiredTeamSize: 2,
  phase: 'SelectingTeam',
  ...extra,
});

const renderPage = (path = '/s/session-1/games/resistance') =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/s/:sessionId/games/resistance" element={<Resistance />} />
          <Route path="/s/:sessionId/games/resistance/icons" element={<p>Icon guide page</p>} />
          <Route path="/s/:sessionId/games" element={<p>Games page</p>} />
          <Route path="/s/:sessionId" element={<p>Session page</p>} />
        </Routes>
      </MemoryRouter>
    </SWRConfig>,
  );

describe('Resistance', () => {
  beforeEach(() => {
    mocks.embedded = false;
    mocks.role = { isHost: false, isAdmin: true };
    mocks.getResistance.mockReset();
    mocks.getResistancePresence.mockReset();
    mocks.getResistancePresence.mockResolvedValue({ onlinePlayerIds: [] });
    vi.mocked(useSessionMusicHub).mockClear();
    mocks.restartResistance.mockReset();
    mocks.abortResistance.mockReset();
    mocks.openResistance.mockReset();
    mocks.startResistance.mockReset();
    mocks.refreshResistanceRules.mockReset();
    mocks.setResistancePlotCards.mockReset();
    mocks.setResistanceInquisitor.mockReset();
    mocks.setResistanceBlindSpies.mockReset();
    mocks.setResistancePlotWindowTimeout.mockReset();
    mocks.setResistanceSpyPicking.mockReset();
    mocks.setResistanceGameMaster.mockReset();
    mocks.setResistanceSpies.mockReset();
    mocks.getResistanceGameMaster.mockReset();
    mocks.setResistanceReverser.mockReset();
    mocks.examineResistancePlayer.mockReset();
    mocks.confirmResistanceInquisition.mockReset();
    mocks.selectResistanceTeam.mockReset();
    mocks.endResistance.mockReset();
    mocks.getResistance.mockResolvedValue(lobby([]));
    localStorage.clear();
  });

  it('shows the mission board', async () => {
    renderPage();

    expect(await screen.findByRole('img', { name: 'Mission board' })).toBeInTheDocument();
  });

  it('opens the rules from the info button', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Rules' }));

    expect(await screen.findByText('Resistance rules')).toBeInTheDocument();
  });

  it('opens the summary of the finished games from its button, and fetches it only then', async () => {
    mocks.getResistanceSummary.mockResolvedValue({
      gamesPlayed: 2,
      resistanceWins: 1,
      spyWins: 1,
      players: [],
    });
    renderPage();

    const button = await screen.findByRole('button', { name: 'Summary of the games' });
    expect(mocks.getResistanceSummary).not.toHaveBeenCalled();
    await userEvent.click(button);

    expect(await screen.findByText('2 games finished: the resistance won 1, the spies won 1.')).toBeInTheDocument();
    expect(mocks.getResistanceSummary).toHaveBeenCalledWith('session-1');
  });

  it('opens the icon guide from the rules dialog', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Rules' }));
    const dialog = await screen.findByRole('dialog');
    const buttons = within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(buttons.indexOf('Icon guide')).toBe(buttons.indexOf('Close') - 1);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Icon guide' }));

    expect(await screen.findByText('Icon guide page')).toBeInTheDocument();
  });

  it('seats the players who joined and counts them', async () => {
    mocks.getResistance.mockResolvedValue(lobby(['Ala', 'Ola', 'Ela']));
    renderPage();

    const seats = await screen.findByRole('list', { name: 'Players' });
    expect(seats).toHaveTextContent('Ala');
    expect(seats).toHaveTextContent('Ela');
    expect(screen.getByText('3/10 players')).toBeInTheDocument();
    expect(screen.getByText(/At least 5 players are needed/)).toBeInTheDocument();
  });

  it('drops the under-5 notice once five players joined', async () => {
    mocks.getResistance.mockResolvedValue(lobby(['A', 'B', 'C', 'D', 'E']));
    renderPage();

    await screen.findByText('5/10 players');
    expect(screen.queryByText(/At least 5 players are needed/)).not.toBeInTheDocument();
  });

  it('lets an admin open the game once', async () => {
    mocks.openResistance.mockResolvedValue(lobby([], true));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Open the game' }));

    expect(mocks.openResistance).toHaveBeenCalledWith('session-1');
    expect(await screen.findByRole('button', { name: 'Open the game' })).toBeDisabled();
  });

  it('lets the host open the game too', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.openResistance.mockResolvedValue(lobby([], true));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Open the game' }));

    expect(mocks.openResistance).toHaveBeenCalledWith('session-1');
  });

  it('refreshes the rules while the lobby is closed, for the host too', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.refreshResistanceRules.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Refresh rules' }));

    expect(mocks.refreshResistanceRules).toHaveBeenCalledWith('session-1');
  });

  it('disables Refresh rules once the game is open and hides it after the start', async () => {
    mocks.getResistance.mockResolvedValue(lobby(['Ala'], true));
    const { unmount } = renderPage();

    expect(await screen.findByRole('button', { name: 'Refresh rules' })).toBeDisabled();
    unmount();

    mocks.getResistance.mockResolvedValue(started(['Ala', 'Ola', 'Ela', 'Ula', 'Ewa']));
    renderPage();

    await screen.findByRole('img', { name: 'Leader' });
    expect(screen.queryByRole('button', { name: 'Refresh rules' })).not.toBeInTheDocument();
  });

  it('switches the plot cards on before the game is opened', async () => {
    mocks.setResistancePlotCards.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    expect(within(dialog).getByRole('region', { name: 'Plot cards' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Enable Plot cards' }));

    expect(mocks.setResistancePlotCards).toHaveBeenCalledWith('session-1', true);
  });

  it('shows a message when the plot cards cannot be switched', async () => {
    mocks.setResistancePlotCards.mockRejectedValue(new Error('boom'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Enable Plot cards' }));

    expect(await screen.findByText('Could not change the Plot cards setting.')).toBeInTheDocument();
  });

  it('switches the Inquisitor on before the game starts', async () => {
    mocks.setResistanceInquisitor.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    expect(within(dialog).getByRole('region', { name: 'Inquisitor' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Enable Inquisitor' }));

    expect(mocks.setResistanceInquisitor).toHaveBeenCalledWith('session-1', true);
  });

  it('shows a message when the Inquisitor cannot be switched', async () => {
    mocks.setResistanceInquisitor.mockRejectedValue(new Error('boom'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Enable Inquisitor' }));

    expect(await screen.findByText('Could not change the Inquisitor setting.')).toBeInTheDocument();
  });

  it('switches Blind Spies on before the game starts', async () => {
    mocks.setResistanceBlindSpies.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    expect(within(dialog).getByRole('region', { name: 'Blind Spies' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Enable Blind Spies' }));

    expect(mocks.setResistanceBlindSpies).toHaveBeenCalledWith('session-1', true);
  });

  it('shows a message when Blind Spies cannot be switched', async () => {
    mocks.setResistanceBlindSpies.mockRejectedValue(new Error('boom'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Enable Blind Spies' }));

    expect(await screen.findByText('Could not change the Blind Spies setting.')).toBeInTheDocument();
  });

  describe('the plot card timeout', () => {
    const openSettings = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));

      return within(await screen.findByRole('dialog', { name: 'Game settings' }));
    };

    it('inherits the site setting by default and shows its value', async () => {
      renderPage();

      const dialog = await openSettings();

      const select = await dialog.findByRole('combobox', { name: 'Time for the players who hold a card to decide' });
      expect(select).toHaveValue('inherit');
      expect(await dialog.findByRole('option', { name: 'Site setting (60 s)' })).toBeInTheDocument();
    });

    it.each([
      ['No limit', 0],
      ['Custom time', 60],
    ])('chooses "%s" for this game', async (option, seconds) => {
      mocks.setResistancePlotWindowTimeout.mockResolvedValue(lobby([]));
      renderPage();

      const dialog = await openSettings();
      await userEvent.selectOptions(
        await dialog.findByRole('combobox', { name: 'Time for the players who hold a card to decide' }),
        option,
      );

      expect(mocks.setResistancePlotWindowTimeout).toHaveBeenCalledWith('session-1', seconds);
    });

    it('does not send a time out of range', async () => {
      mocks.getResistance.mockResolvedValue({
        ...lobby([]),
        rules: { ...lobby([]).rules, plotWindowTimeoutSeconds: 30 },
      });
      renderPage();

      const dialog = await openSettings();
      const seconds = await dialog.findByRole('spinbutton');
      await userEvent.clear(seconds);
      await userEvent.type(seconds, '5');
      await userEvent.tab();

      expect(mocks.setResistancePlotWindowTimeout).not.toHaveBeenCalled();
      expect(await screen.findByText('The time must be between 10 and 600 seconds.')).toBeInTheDocument();
    });

    it('shows a message when the time cannot be changed', async () => {
      mocks.setResistancePlotWindowTimeout.mockRejectedValue(new Error('boom'));
      renderPage();

      const dialog = await openSettings();
      await userEvent.selectOptions(
        await dialog.findByRole('combobox', { name: 'Time for the players who hold a card to decide' }),
        'No limit',
      );

      expect(await screen.findByText('Could not change the Plot card window time.')).toBeInTheDocument();
    });
  });

  describe('picking the spies', () => {
    const openSettings = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));

      return within(await screen.findByRole('dialog', { name: 'Game settings' }));
    };

    it('is the default one until the host chooses another', async () => {
      renderPage();

      const dialog = await openSettings();

      expect(await dialog.findByRole('combobox', { name: 'How the spies are picked' })).toHaveValue('Default');
    });

    it('chooses the Karmic picking for this game', async () => {
      mocks.setResistanceSpyPicking.mockResolvedValue(lobby([]));
      renderPage();

      const dialog = await openSettings();
      await userEvent.selectOptions(
        await dialog.findByRole('combobox', { name: 'How the spies are picked' }),
        'Karmic (a bit more likely after a long time as the Resistance)',
      );

      expect(mocks.setResistanceSpyPicking).toHaveBeenCalledWith('session-1', 'Karmic');
    });

    it('shows the picking the game has', async () => {
      const game = lobby([]);
      mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, spyPicking: 'Karmic' } });
      renderPage();

      const dialog = await openSettings();

      expect(await dialog.findByRole('combobox', { name: 'How the spies are picked' })).toHaveValue('Karmic');
    });

    it('shows a message when the picking cannot be changed', async () => {
      mocks.setResistanceSpyPicking.mockRejectedValue(new Error('boom'));
      renderPage();

      const dialog = await openSettings();
      await userEvent.selectOptions(
        await dialog.findByRole('combobox', { name: 'How the spies are picked' }),
        'Karmic (a bit more likely after a long time as the Resistance)',
      );

      expect(await screen.findByText('Could not change how the spies are picked.')).toBeInTheDocument();
    });
  });

  describe('the game master', () => {
    const names = ['Ann', 'Bob', 'Cy', 'Di', 'Ed'];
    const seven = ['Ann', 'Bob', 'Cy', 'Di', 'Ed', 'Flo', 'Gus'];

    const openSettings = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));

      return within(await screen.findByRole('dialog', { name: 'Game settings' }));
    };

    const runByTheAdmin = (players = names, spyPlayerIds: string[] = ['p1']) => {
      const game = { ...lobby(players), gameMaster: 'Admin' as const };
      mocks.getResistance.mockResolvedValue(game);
      mocks.getResistanceGameMaster.mockResolvedValue({ capacity: 'Admin', spyPlayerIds });

      return game;
    };

    it('is off until the host or an admin switches it on', async () => {
      renderPage();

      const dialog = await openSettings();

      expect(await dialog.findByRole('checkbox', { name: "I run this game and don't play" })).not.toBeChecked();
      expect(dialog.queryByRole('checkbox', { name: 'Ann' })).not.toBeInTheDocument();
      expect(mocks.getResistanceGameMaster).not.toHaveBeenCalled();
    });

    it('switches the mode on for the viewer', async () => {
      mocks.setResistanceGameMaster.mockResolvedValue({ ...lobby(names), gameMaster: 'Admin' });
      mocks.getResistanceGameMaster.mockResolvedValue({ capacity: 'Admin', spyPlayerIds: [] });
      renderPage();

      const dialog = await openSettings();
      await userEvent.click(await dialog.findByRole('checkbox', { name: "I run this game and don't play" }));

      expect(mocks.setResistanceGameMaster).toHaveBeenCalledWith('session-1', true);
      expect(await dialog.findByRole('checkbox', { name: 'Ann' })).toBeInTheDocument();
    });

    it('switches the mode off again', async () => {
      runByTheAdmin();
      mocks.setResistanceGameMaster.mockResolvedValue(lobby(names));
      renderPage();

      const dialog = await openSettings();
      await userEvent.click(await dialog.findByRole('checkbox', { name: "I run this game and don't play" }));

      expect(mocks.setResistanceGameMaster).toHaveBeenCalledWith('session-1', false);
    });

    it('shows a message when the mode cannot be switched', async () => {
      mocks.setResistanceGameMaster.mockRejectedValue(new Error('boom'));
      renderPage();

      const dialog = await openSettings();
      await userEvent.click(await dialog.findByRole('checkbox', { name: "I run this game and don't play" }));

      expect(await screen.findByText('Could not change the game master.')).toBeInTheDocument();
    });

    it('lists the players and ticks the spies the game master chose', async () => {
      runByTheAdmin(names, ['p1', 'p3']);
      renderPage();

      const dialog = await openSettings();

      expect(await dialog.findByRole('checkbox', { name: 'Bob' })).toBeChecked();
      expect(dialog.getByRole('checkbox', { name: 'Di' })).toBeChecked();
      expect(dialog.getByRole('checkbox', { name: 'Ann' })).not.toBeChecked();
      expect(dialog.getByText(/Chosen: 2/)).toBeInTheDocument();
    });

    it('saves the choice as soon as it is valid', async () => {
      runByTheAdmin();
      mocks.setResistanceSpies.mockResolvedValue({ ...lobby(names), gameMaster: 'Admin' });
      renderPage();

      const dialog = await openSettings();
      await userEvent.click(await dialog.findByRole('checkbox', { name: 'Cy' }));

      expect(mocks.setResistanceSpies).toHaveBeenCalledWith('session-1', ['p1', 'p2']);
    });

    it('does not save a choice with no spy and says why', async () => {
      runByTheAdmin();
      renderPage();

      const dialog = await openSettings();
      await userEvent.click(await dialog.findByRole('checkbox', { name: 'Bob' }));

      expect(mocks.setResistanceSpies).not.toHaveBeenCalled();
      expect(await dialog.findByRole('alert')).toHaveTextContent('Choose at least one spy.');
    });

    it('does not save a choice of every player and says why', async () => {
      runByTheAdmin(names, ['p0', 'p1', 'p2', 'p3']);
      renderPage();

      const dialog = await openSettings();
      await userEvent.click(await dialog.findByRole('checkbox', { name: 'Ed' }));

      expect(mocks.setResistanceSpies).not.toHaveBeenCalled();
      expect(await dialog.findByRole('alert')).toHaveTextContent('Leave at least one player who is not a spy.');
    });

    it('puts a choice back and says so when it cannot be saved', async () => {
      runByTheAdmin();
      mocks.setResistanceSpies.mockRejectedValue(new Error('boom'));
      renderPage();

      const dialog = await openSettings();
      await userEvent.click(await dialog.findByRole('checkbox', { name: 'Cy' }));

      expect(await screen.findByText('Could not save the chosen spies.')).toBeInTheDocument();
      await waitFor(() => expect(dialog.getByRole('checkbox', { name: 'Cy' })).not.toBeChecked());
    });

    it('warns when the spies can never fail a mission', async () => {
      runByTheAdmin(seven, ['p1']);
      renderPage();

      const dialog = await openSettings();

      expect(await dialog.findByText(/can never fail mission 4/)).toBeInTheDocument();
    });

    it('does not warn when the spies can fail every mission', async () => {
      runByTheAdmin(seven, ['p1', 'p2']);
      renderPage();

      const dialog = await openSettings();
      await dialog.findByRole('checkbox', { name: 'Bob' });

      expect(dialog.queryByText(/can never fail/)).not.toBeInTheDocument();
    });

    it('says who runs the game when it is the other capacity, and lets the viewer take over', async () => {
      mocks.getResistance.mockResolvedValue({ ...lobby(names), gameMaster: 'Host' });
      mocks.setResistanceGameMaster.mockResolvedValue({ ...lobby(names), gameMaster: 'Admin' });
      renderPage();

      const dialog = await openSettings();

      expect(await dialog.findByText('The host runs this game.')).toBeInTheDocument();
      expect(dialog.queryByRole('checkbox', { name: 'Ann' })).not.toBeInTheDocument();
      expect(mocks.getResistanceGameMaster).not.toHaveBeenCalled();

      await userEvent.click(dialog.getByRole('button', { name: 'Run it myself instead' }));

      expect(mocks.setResistanceGameMaster).toHaveBeenCalledWith('session-1', true);
    });

    it('offers the host a way in as a player, but not to the game master', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue({ ...lobby(names, true), gameMaster: 'Host' });
      const { unmount } = renderPage();

      await screen.findByText('Ann');
      expect(screen.queryByRole('link', { name: 'Join as a player' })).not.toBeInTheDocument();
      unmount();

      mocks.getResistance.mockResolvedValue({ ...lobby(names, true), gameMaster: 'Admin' });
      renderPage();

      expect(await screen.findByRole('link', { name: 'Join as a player' })).toBeInTheDocument();
    });

    it('offers an admin a way in as a player until the admin runs the game', async () => {
      mocks.getResistance.mockResolvedValue({ ...lobby(names, true), gameMaster: null });
      const { unmount } = renderPage();

      expect(await screen.findByRole('link', { name: 'Join as a player' })).toBeInTheDocument();
      unmount();

      mocks.getResistance.mockResolvedValue({ ...lobby(names, true), gameMaster: 'Admin' });
      renderPage();

      await screen.findByText('Ann');
      expect(screen.queryByRole('link', { name: 'Join as a player' })).not.toBeInTheDocument();
    });
  });

  it('switches the Reverser on before the game starts', async () => {
    mocks.setResistanceReverser.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    expect(within(dialog).getByRole('region', { name: 'Reverser' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Enable Reverser' }));

    expect(mocks.setResistanceReverser).toHaveBeenCalledWith('session-1', true, undefined);
  });

  it('shows a message when the Reverser cannot be switched', async () => {
    mocks.setResistanceReverser.mockRejectedValue(new Error('boom'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Enable Reverser' }));

    expect(await screen.findByText('Could not change the Reverser setting.')).toBeInTheDocument();
  });

  it('chooses which sides get a Reverser, once the module is on', async () => {
    const game = lobby([]);
    mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, reverserEnabled: true } });
    mocks.setResistanceReverser.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: 'Who gets a Reverser' }), 'Spy');

    expect(mocks.setResistanceReverser).toHaveBeenCalledWith('session-1', true, { sides: 'Spy' });
  });

  it('chooses whether a spy Reverser knows the other spies, once the module is on', async () => {
    const game = lobby([]);
    mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, reverserEnabled: true } });
    mocks.setResistanceReverser.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    const knows = within(dialog).getByRole('checkbox', { name: 'Spy Reverser knows the other spies' });
    expect(knows).toBeChecked();
    await userEvent.click(knows);

    expect(mocks.setResistanceReverser).toHaveBeenCalledWith('session-1', true, { spyKnowsSpies: false });
  });

  it('switches the Defectors on before the game starts, with the variant off until then', async () => {
    mocks.setResistanceDefector.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    expect(within(dialog).getByRole('region', { name: 'Defector' })).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: 'The Defectors know each other' })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Enable Defectors' }));

    expect(mocks.setResistanceDefector).toHaveBeenCalledWith('session-1', true, undefined);
  });

  it('chooses whether the Defectors know each other, once the module is on', async () => {
    const game = lobby([]);
    mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, defectorEnabled: true } });
    mocks.setResistanceDefector.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    const knows = within(dialog).getByRole('checkbox', { name: 'The Defectors know each other' });
    expect(knows).not.toBeChecked();
    await userEvent.click(knows);

    expect(mocks.setResistanceDefector).toHaveBeenCalledWith('session-1', true, true);
  });

  it('shows a message when the Defectors cannot be switched', async () => {
    mocks.setResistanceDefector.mockRejectedValue(new Error('boom'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Enable Defectors' }));

    expect(await screen.findByText('Could not change the Defector setting.')).toBeInTheDocument();
  });

  it('switches the Assassin on before the game starts', async () => {
    mocks.setResistanceAssassin.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    expect(within(dialog).getByRole('region', { name: 'Assassin' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Enable Assassin' }));

    expect(mocks.setResistanceAssassin).toHaveBeenCalledWith('session-1', true, undefined);
  });

  it('warns in the settings and does not start when the Body Guard has no cover at five players', async () => {
    const game = lobby(['A', 'B', 'C', 'D', 'E'], true);
    mocks.role = { isHost: true, isAdmin: false };
    mocks.getResistance.mockResolvedValue({
      ...game,
      rules: { ...game.rules, assassinEnabled: true, bodyGuardEnabled: true },
    });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    expect(
      await within(dialog).findByText('With 5 players the Body Guard needs Deep Cover or the False Commander.'),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Start game' }));

    expect(mocks.startResistance).not.toHaveBeenCalled();
    expect(
      await screen.findByText('With 5 players the Body Guard needs Deep Cover or the False Commander.'),
    ).toBeInTheDocument();
  });

  it('tells the host why the server refused to start, and keeps the plain message for other failures', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.getResistance.mockResolvedValue(lobby(['A', 'B', 'C', 'D', 'E'], true));
    mocks.startResistance.mockRejectedValueOnce(
      new ApiError({ message: 'With 5 players the Body Guard needs Deep Cover or the False Commander.', status: 409 }),
    );
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Start game' }));
    expect(
      await screen.findByText(
        'Could not start the game. With 5 players the Body Guard needs Deep Cover or the False Commander.',
      ),
    ).toBeInTheDocument();

    mocks.startResistance.mockRejectedValueOnce(new Error('boom'));
    await userEvent.click(screen.getByRole('button', { name: 'Start game' }));
    expect(await screen.findByText('Could not start the game.')).toBeInTheDocument();
  });

  it('keeps the optional Assassin characters disabled while the module is off', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });

    ['Body Guard', 'Deep Cover', 'Blind Spy', 'False Commander'].forEach((name) => {
      expect(within(dialog).getByRole('checkbox', { name })).toBeDisabled();
    });
  });

  it.each([
    ['Body Guard', { bodyGuard: true }],
    ['Deep Cover', { deepCover: true }],
    ['Blind Spy', { blindSpy: true }],
    ['False Commander', { falseCommander: true }],
  ])('switches the %s on once the module is on', async (name, options) => {
    const game = lobby([]);
    mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, assassinEnabled: true } });
    mocks.setResistanceAssassin.mockResolvedValue(lobby([]));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });
    await userEvent.click(await within(dialog).findByRole('checkbox', { name }));

    expect(mocks.setResistanceAssassin).toHaveBeenCalledWith('session-1', true, options);
  });

  it.each([
    ['Blind Spies', 'blindSpiesEnabled', 'Enable Blind Spies'],
    ['the Reverser', 'reverserEnabled', 'Enable Reverser'],
    ['the Defectors', 'defectorEnabled', 'Enable Defectors'],
  ])('greys the Assassin out while %s is on', async (_name, flag) => {
    const game = lobby([]);
    mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, [flag]: true } });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });

    expect(await within(dialog).findByRole('checkbox', { name: 'Enable Assassin' })).toBeDisabled();
  });

  it('greys Blind Spies, the Reverser and the Defectors out while the Assassin is on', async () => {
    const game = lobby([]);
    mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, assassinEnabled: true } });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });

    expect(await within(dialog).findByRole('checkbox', { name: 'Enable Assassin' })).toBeChecked();
    ['Enable Blind Spies', 'Enable Reverser', 'Enable Defectors'].forEach((name) => {
      expect(within(dialog).getByRole('checkbox', { name })).toBeDisabled();
    });
  });

  it('shows a message when the Assassin cannot be switched', async () => {
    mocks.setResistanceAssassin.mockRejectedValue(new Error('boom'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Enable Assassin' }));

    expect(await screen.findByText('Could not change the Assassin setting.')).toBeInTheDocument();
  });

  it('keeps the sides of the Reverser disabled while the module is off', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Game settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Game settings' });

    expect(within(dialog).getByRole('combobox', { name: 'Who gets a Reverser' })).toBeDisabled();
    expect(within(dialog).getByRole('checkbox', { name: 'Spy Reverser knows the other spies' })).toBeDisabled();
  });

  it('keeps the game settings usable in the open lobby and disables them after the start', async () => {
    mocks.getResistance.mockResolvedValue(lobby(['Ala'], true));
    const { unmount } = renderPage();

    expect(await screen.findByRole('button', { name: 'Game settings' })).toBeEnabled();
    unmount();

    mocks.getResistance.mockResolvedValue(started(['Ala', 'Ola', 'Ela', 'Ula', 'Ewa']));
    renderPage();

    await screen.findByRole('img', { name: 'Leader' });
    const gear = screen.getByRole('button', { name: 'Game settings' });
    expect(gear).toBeDisabled();
    expect(gear).toHaveAttribute('title', 'Settings are locked once the game starts');
  });

  it('offers the game settings to a host on the phone layout without opening the controls', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    renderPage();

    expect(await screen.findByRole('button', { name: 'Game settings' })).toBeEnabled();
  });

  it('gives guests no game settings', async () => {
    mocks.role = { isHost: false, isAdmin: false };
    renderPage();

    await screen.findByRole('img', { name: 'Mission board' });
    expect(screen.queryByRole('button', { name: 'Game settings' })).not.toBeInTheDocument();
  });

  it('gives the host the Open button and links back to the games', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    renderPage();

    await screen.findByRole('img', { name: 'Mission board' });
    expect(screen.getByRole('button', { name: 'Open the game' })).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Back to the games' })).toHaveAttribute('href', '/s/session-1/games');
  });

  it('lets a guest watch without any controls', async () => {
    mocks.role = { isHost: false, isAdmin: false };
    mocks.getResistance.mockResolvedValue(lobby(['Ala'], true));
    renderPage();

    await screen.findByRole('list', { name: 'Players' });
    expect(screen.queryByRole('button', { name: 'Open the game' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Players' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the session' })).toHaveAttribute('href', '/s/session-1');
  });

  it.each([
    [true, 'Games page'],
    [false, 'Session page'],
  ])('sends everyone back when there is no lobby (manager: %s)', async (manager, page) => {
    mocks.role = { isHost: manager, isAdmin: false };
    mocks.getResistance.mockRejectedValue({ status: 404 });
    renderPage();

    expect(await screen.findByText(page)).toBeInTheDocument();
  });

  it('lets the host close the lobby after confirming, then returns to the games', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.endResistance.mockResolvedValue(undefined);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Close lobby' }));
    expect(mocks.endResistance).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close lobby' }));

    expect(mocks.endResistance).toHaveBeenCalledWith('session-1');
    expect(await screen.findByText('Games page')).toBeInTheDocument();
  });

  it('keeps the lobby when closing it is cancelled', async () => {
    mocks.getResistance.mockResolvedValue(lobby(['Ala'], true));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Close lobby' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.endResistance).not.toHaveBeenCalled();
  });

  it('gives guests neither End game nor Close lobby', async () => {
    mocks.role = { isHost: false, isAdmin: false };
    mocks.getResistance.mockResolvedValue(lobby(['Ala'], true));
    renderPage();

    await screen.findByRole('list', { name: 'Players' });
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close lobby' })).not.toBeInTheDocument();
  });

  const five = ['Ala', 'Ola', 'Ela', 'Ula', 'Ewa'];

  it('ends a game being played after confirming and goes back to the lobby, which stays open', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: null, yourRole: null }));
    mocks.abortResistance.mockImplementation(async () => {
      // the server now answers with the open lobby, also to the refetch that follows
      mocks.getResistance.mockResolvedValue(lobby(five, true));
      return lobby(five, true);
    });
    renderPage('/s/session-1/games/resistance?tv=1');

    await userEvent.click(await screen.findByRole('button', { name: 'End game' }));
    expect(mocks.abortResistance).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('End the game?')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'End game' }));

    expect(mocks.abortResistance).toHaveBeenCalledWith('session-1');
    expect(mocks.endResistance).not.toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Start game' }, { timeout: 5000 })).toBeEnabled();
    expect(screen.queryByText('Games page')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Close lobby' })).toBeInTheDocument();
  });

  it('keeps the game being played when ending it is cancelled', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: null, yourRole: null }));
    renderPage('/s/session-1/games/resistance?tv=1');

    await userEvent.click(await screen.findByRole('button', { name: 'End game' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(mocks.abortResistance).not.toHaveBeenCalled();
  });

  it('offers no way to close the lobby while a game is being played', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: null, yourRole: null }));
    renderPage('/s/session-1/games/resistance?tv=1');

    await screen.findByRole('button', { name: 'End game' });
    expect(screen.queryByRole('button', { name: 'Close lobby' })).not.toBeInTheDocument();
  });

  it.each(['GameOver', 'Assassination'])(
    'offers to close the lobby, not to end the game, in the phase %s',
    async (phase) => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: null, yourRole: null, phase }));
      renderPage('/s/session-1/games/resistance?tv=1');

      expect(await screen.findByRole('button', { name: 'Close lobby' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    },
  );

  it('says so when the game could not be ended', async () => {
    mocks.role = { isHost: true, isAdmin: false };
    mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: null, yourRole: null }));
    mocks.abortResistance.mockRejectedValue(new Error('boom'));
    renderPage('/s/session-1/games/resistance?tv=1');

    await userEvent.click(await screen.findByRole('button', { name: 'End game' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'End game' }));

    expect(await screen.findByText('Could not end the game.')).toBeInTheDocument();
  });

  it('describes the phase above the board', async () => {
    mocks.getResistance.mockResolvedValue(lobby(['A', 'B'], true));
    renderPage();

    expect(await screen.findByText(/Waiting for players/)).toBeInTheDocument();
  });

  describe('hiding the chrome of the TV layout', () => {
    const five = ['A', 'B', 'C', 'D', 'E'];
    const tvPath = '/s/session-1/games/resistance?tv=1';

    afterEach(() => document.documentElement.removeAttribute('data-chrome-hidden'));

    it('hides the navigation and the site bar, keeps the toggle and remembers the choice', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: null, yourRole: null }));
      const view = renderPage(tvPath);

      expect(await screen.findByRole('button', { name: 'End game' })).toBeInTheDocument();
      expect(document.documentElement).not.toHaveAttribute('data-chrome-hidden');

      await userEvent.click(screen.getByRole('button', { name: 'Hide the menu' }));

      expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Rules' })).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Show the menu' })).toHaveAttribute('aria-pressed', 'true');
      expect(document.documentElement).toHaveAttribute('data-chrome-hidden');
      expect(localStorage.getItem('partyking.chromeHidden')).toBe('true');

      view.unmount();
      expect(document.documentElement).not.toHaveAttribute('data-chrome-hidden');
      renderPage(tvPath);
      await screen.findByRole('button', { name: 'Show the menu' });
      expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Show the menu' }));
      expect(await screen.findByRole('button', { name: 'End game' })).toBeInTheDocument();
      expect(document.documentElement).not.toHaveAttribute('data-chrome-hidden');
    });

    it('is available in the lobby too', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(lobby(five, true));
      renderPage(tvPath);

      await userEvent.click(await screen.findByRole('button', { name: 'Hide the menu' }));

      expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument();
    });

    it('still shows a failed action while the navigation is hidden', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(lobby(five, true));
      mocks.startResistance.mockRejectedValueOnce(new Error('boom'));
      renderPage(tvPath);
      await userEvent.click(await screen.findByRole('button', { name: 'Start game' }));
      expect(await screen.findByText('Could not start the game.')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Hide the menu' }));

      expect(screen.getByText('Could not start the game.')).toBeInTheDocument();
    });

    it('leaves the navigation of a player alone, even when the browser has the chrome hidden', async () => {
      localStorage.setItem('partyking.chromeHidden', 'true');
      mocks.role = { isHost: false, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: 'p1' }));
      renderPage();

      await screen.findByRole('button', { name: 'Rules' });

      expect(screen.queryByRole('button', { name: /the menu$/ })).not.toBeInTheDocument();
      expect(document.documentElement).not.toHaveAttribute('data-chrome-hidden');
    });
  });

  describe('starting', () => {
    const five = ['A', 'B', 'C', 'D', 'E'];

    it('disables Start below five players and starts at five', async () => {
      mocks.getResistance.mockResolvedValue(lobby(['A', 'B', 'C', 'D'], true));
      const view = renderPage();
      expect(await screen.findByRole('button', { name: 'Start game' })).toBeDisabled();
      view.unmount();

      mocks.getResistance.mockResolvedValue(lobby(five, true));
      mocks.startResistance.mockResolvedValue(started(five));
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: 'Start game' }));

      expect(mocks.startResistance).toHaveBeenCalledWith('session-1');
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument());
    });

    it('offers no Start to guests or before the game is open', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      mocks.getResistance.mockResolvedValue(lobby(five, true));
      const view = renderPage();
      await screen.findByRole('list', { name: 'Players' });
      expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument();
      view.unmount();

      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(lobby(five, false));
      renderPage();
      await screen.findByRole('list', { name: 'Players' });
      expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument();
    });

    it('locks the player management and shows the leader once started', async () => {
      mocks.getResistance.mockResolvedValue(started(five));
      renderPage();

      await screen.findByRole('img', { name: 'Leader' });
      expect(screen.queryByRole('button', { name: 'Players' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Open the game' })).not.toBeInTheDocument();
    });

    it('shows a player their card face-down and reveals it on a tap', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: 'p0', yourRole: 'Resistance' }));
      renderPage();

      const card = await screen.findByRole('button', { name: 'Show your role' });
      expect(screen.queryByRole('img', { name: 'Resistance' })).not.toBeInTheDocument();

      await userEvent.click(card);
      expect(await screen.findByRole('img', { name: 'Resistance' })).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Hide your role' }));
      expect(screen.queryByRole('img', { name: 'Resistance' })).not.toBeInTheDocument();
    });

    it('shows a spy the other spies only while the card is face up', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      mocks.getResistance.mockResolvedValue(
        started(five, { yourPlayerId: 'p0', yourRole: 'Spy', fellowSpies: ['p3'] }),
      );
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByRole('img', { name: 'Spy' })).toBeInTheDocument();
      expect(within(screen.getByRole('list', { name: 'Fellow spies' })).getByText('D')).toBeInTheDocument();
    });

    it('tells a Reverser so on the role card, and nobody else', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, { yourPlayerId: 'p2', yourRole: 'Resistance', yourCharacter: 'Reverser' });
      mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, reverserEnabled: true } });
      renderPage();

      expect(screen.queryByText(/You are a Reverser/)).not.toBeInTheDocument();
      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByText(/You are a Reverser/)).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Reverser' })).toBeInTheDocument();
    });

    it('tells a Defector so on the role card, with the other Defector only when the variant gives them', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, { yourPlayerId: 'p2', yourRole: 'Resistance', yourCharacter: 'Defector' });
      mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, defectorEnabled: true } });
      renderPage();

      expect(screen.queryByText(/You are a Defector/)).not.toBeInTheDocument();
      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByText(/You are a Defector/)).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Defector' })).toBeInTheDocument();
      expect(screen.queryByText(/The other Defector is/)).not.toBeInTheDocument();
    });

    it('names the other Defector when the Defectors know each other', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, {
        yourPlayerId: 'p2',
        yourRole: 'Resistance',
        yourCharacter: 'Defector',
        fellowDefectorId: 'p4',
      });
      mocks.getResistance.mockResolvedValue({
        ...game,
        rules: { ...game.rules, defectorEnabled: true, defectorsKnowEachOther: true },
      });
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByText(`The other Defector is ${five[4]}.`)).toBeInTheDocument();
    });

    it('tells a spy Defector that they know no spy, instead of listing spies', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, { yourPlayerId: 'p0', yourRole: 'Spy', yourCharacter: 'Defector', fellowSpies: [] });
      mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, defectorEnabled: true } });
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByText('As a Defector you do not know who the other spies are.')).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Fellow spies' })).not.toBeInTheDocument();
    });

    it('shows the flipped switch cards to everybody', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, {
        yourPlayerId: 'p2',
        yourRole: 'Resistance',
        yourCharacter: 'Defector',
        fellowDefectorId: 'p4',
        defectorFlips: [false, true],
      });
      mocks.getResistance.mockResolvedValue({
        ...game,
        rules: { ...game.rules, defectorEnabled: true, defectorsKnowEachOther: true },
      });
      renderPage();

      // The latest card is beside the phase banner, so it is there without opening the board
      expect(
        await screen.findByRole('img', { name: 'Latest switch card (mission 4): Change Allegiance' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: 'Mission 4: Change Allegiance' })).not.toBeInTheDocument();

      await userEvent.click(await screen.findByRole('button', { name: 'Board' }));

      expect(await screen.findByRole('img', { name: 'Mission 3: No Change' })).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Mission 4: Change Allegiance' })).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: /Mission 5: / })).not.toBeInTheDocument();
    });

    it('tells a spy of the Blind Spies variant that they know no one, instead of listing spies', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, { yourPlayerId: 'p0', yourRole: 'Spy', fellowSpies: [] });
      mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, blindSpiesEnabled: true } });
      renderPage();

      expect(screen.queryByText(/you do not know who the other spies are/)).not.toBeInTheDocument();
      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByRole('img', { name: 'Spy' })).toBeInTheDocument();
      expect(screen.getByText('Blind Spies: you do not know who the other spies are.')).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Fellow spies' })).not.toBeInTheDocument();
    });

    it('tells a spy Reverser who keeps their eyes closed that they know no one, instead of listing spies', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, { yourPlayerId: 'p0', yourRole: 'Spy', yourCharacter: 'Reverser', fellowSpies: [] });
      mocks.getResistance.mockResolvedValue({
        ...game,
        rules: { ...game.rules, reverserEnabled: true, reverserSpyKnowsSpies: false },
      });
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByText(/you keep your eyes closed in the reveal/)).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Fellow spies' })).not.toBeInTheDocument();
    });

    it('lists the spies for a spy Reverser who takes part in the reveal', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      const game = started(five, {
        yourPlayerId: 'p0',
        yourRole: 'Spy',
        yourCharacter: 'Reverser',
        fellowSpies: ['p3'],
      });
      mocks.getResistance.mockResolvedValue({ ...game, rules: { ...game.rules, reverserEnabled: true } });
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));

      expect(await screen.findByRole('list', { name: 'Fellow spies' })).toBeInTheDocument();
      expect(screen.queryByText(/you keep your eyes closed/)).not.toBeInTheDocument();
    });

    it('marks which seat is yours, and shows no stray "0" for the Resistance role', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: 'p2', yourRole: 'Resistance' }));
      const { container } = renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Board' }));
      const seats = await screen.findByRole('list', { name: 'Players' });
      const mine = within(seats)
        .getAllByRole('listitem')
        .find((item) => item.textContent?.includes('You'));
      expect(mine).toHaveTextContent('C');
      expect(container.textContent).not.toMatch(/^0/);
      expect(screen.queryByText('0')).not.toBeInTheDocument();
    });

    it('gives observers no card', async () => {
      mocks.role = { isHost: false, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five));
      renderPage();

      await screen.findByRole('img', { name: 'Leader' });
      expect(screen.queryByRole('button', { name: 'Show your role' })).not.toBeInTheDocument();
    });
  });
  describe('views', () => {
    const joined = (extra: object = {}) =>
      started(['A', 'B', 'C', 'D', 'E'], { yourPlayerId: 'p2', yourRole: 'Resistance', ...extra });

    beforeEach(() => {
      mocks.role = { isHost: false, isAdmin: false };
    });

    it('starts a player on their own view, without the player list', async () => {
      mocks.getResistance.mockResolvedValue(joined());
      renderPage();

      expect(await screen.findByRole('button', { name: 'Show your role' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Player', pressed: true })).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Players' })).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('switches to the board, keeps the phase line and remembers the choice', async () => {
      mocks.getResistance.mockResolvedValue(joined());
      const view = renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Board' }));

      expect(await screen.findByRole('img', { name: 'Mission board' })).toBeInTheDocument();
      expect(screen.getByRole('list', { name: 'Players' })).toBeInTheDocument();
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Show your role' })).not.toBeInTheDocument();

      view.unmount();
      renderPage();
      expect(await screen.findByRole('list', { name: 'Players' })).toBeInTheDocument();
    });

    const stubWideScreen = () =>
      vi.stubGlobal(
        'matchMedia',
        vi.fn().mockReturnValue({
          matches: true,
          media: '',
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
        }),
      );

    afterEach(() => vi.unstubAllGlobals());

    it('shows nothing but the player view in a frame of the dev page, even on a wide screen', async () => {
      stubWideScreen();
      mocks.embedded = true;
      mocks.getResistance.mockResolvedValue(joined());
      renderPage();

      expect(await screen.findByRole('button', { name: 'Show your role' })).toBeInTheDocument();
      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByRole('img', { name: 'Mission board' })).not.toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Players' })).not.toBeInTheDocument();
    });

    it('offers the multi-player dev page to the host and admins only', async () => {
      mocks.getResistance.mockResolvedValue(joined());
      const view = renderPage();
      await screen.findByRole('button', { name: 'Show your role' });
      expect(screen.queryByRole('link', { name: 'Dev: all players' })).not.toBeInTheDocument();
      view.unmount();

      mocks.role = { isHost: false, isAdmin: true };
      renderPage();
      expect(await screen.findByRole('link', { name: 'Dev: all players' })).toHaveAttribute(
        'href',
        '/dev/s/session-1/resistance',
      );
    });

    it('shows a player both views side by side on a wide screen, and the switch only picks the board or the queue', async () => {
      stubWideScreen();
      mocks.getResistance.mockResolvedValue(joined());
      renderPage();

      expect(await screen.findByRole('button', { name: 'Show your role' })).toBeInTheDocument();
      expect(screen.getByRole('list', { name: 'Players' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Player' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Board', pressed: true })).toBeInTheDocument();
    });

    it('puts the queue next to the player view on a wide screen instead of the board', async () => {
      stubWideScreen();
      mocks.getResistance.mockResolvedValue(joined());
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Queue' }));

      expect(screen.getByRole('region', { name: 'Music queue panel' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Show your role' })).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Players' })).not.toBeInTheDocument();
    });

    it('offers a player the queue as a third view, and remembers the choice', async () => {
      mocks.getResistance.mockResolvedValue(joined());
      const view = renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Queue' }));

      expect(screen.getByRole('region', { name: 'Music queue panel' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Queue', pressed: true })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Show your role' })).not.toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Players' })).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toBeInTheDocument();

      view.unmount();
      renderPage();
      expect(await screen.findByRole('region', { name: 'Music queue panel' })).toBeInTheDocument();
    });

    it('keeps the board choice of the time before the queue existed', async () => {
      localStorage.setItem('partyking.resistanceBoardView', 'true');
      mocks.getResistance.mockResolvedValue(joined());
      renderPage();

      expect(await screen.findByRole('list', { name: 'Players' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Board', pressed: true })).toBeInTheDocument();
    });

    it('gives observers no queue', async () => {
      mocks.getResistance.mockResolvedValue(started(['A', 'B', 'C', 'D', 'E']));
      renderPage();

      await screen.findByRole('list', { name: 'Players' });
      expect(screen.queryByRole('button', { name: 'Queue' })).not.toBeInTheDocument();
      expect(useSessionMusicHub).toHaveBeenLastCalledWith(
        'session-1',
        true,
        undefined,
        ['resistance', 'resistanceLobby'],
        {
          presence: true,
        },
      );
    });

    it('opens the queue in a dialog from the TV navigation of a manager who is not playing', async () => {
      mocks.role = { isHost: false, isAdmin: true };
      mocks.getResistance.mockResolvedValue(started(['A', 'B', 'C', 'D', 'E']));
      renderPage();

      expect(screen.queryByRole('region', { name: 'Music queue panel' })).not.toBeInTheDocument();
      await userEvent.click(await screen.findByRole('button', { name: 'Queue' }));

      const dialog = await screen.findByRole('dialog', { name: 'Music queue' });
      expect(within(dialog).getByRole('region', { name: 'Music queue panel' })).toBeInTheDocument();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Music queue' })).not.toBeInTheDocument());
    });

    it('offers observers the board only', async () => {
      mocks.getResistance.mockResolvedValue(started(['A', 'B', 'C', 'D', 'E']));
      renderPage();

      expect(await screen.findByRole('list', { name: 'Players' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Player' })).not.toBeInTheDocument();
    });

    const inquisition = (extra: object = {}) =>
      joined({
        phase: 'Inquisition',
        inquisitorPlayerId: 'p3',
        pastInquisitorPlayerIds: ['p2', 'p3'],
        inquisitionExaminerPlayerId: 'p2',
        inquisitionExaminedPlayerId: 'p3',
        yourInquisition: { playerId: 'p3', role: 'Spy' },
        ...extra,
      });

    it('shows the examiner the loyalty and lets them confirm having seen it', async () => {
      mocks.getResistance.mockResolvedValue(inquisition());
      mocks.confirmResistanceInquisition.mockResolvedValue(joined());
      renderPage();

      expect(await screen.findByText(/D is/)).toBeInTheDocument();
      expect(screen.getByText('Spy')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: "I've seen it" }));

      expect(mocks.confirmResistanceInquisition).toHaveBeenCalledWith('session-1');
    });

    it('lets the holder of the token examine a player who never held it', async () => {
      mocks.getResistance.mockResolvedValue(
        inquisition({
          inquisitorPlayerId: 'p2',
          pastInquisitorPlayerIds: ['p2'],
          inquisitionExaminerPlayerId: null,
          inquisitionExaminedPlayerId: null,
          yourInquisition: null,
        }),
      );
      mocks.examineResistancePlayer.mockResolvedValue(joined());
      renderPage();

      await userEvent.selectOptions(await screen.findByLabelText('Player to examine'), 'p4');
      await userEvent.click(screen.getByRole('button', { name: 'Examine' }));

      expect(mocks.examineResistancePlayer).toHaveBeenCalledWith('session-1', 'p4');
    });

    describe('Assassin module', () => {
      const assassination = (extra: object = {}) => {
        const game = started(['A', 'B', 'C', 'D', 'E'], {
          phase: 'Assassination',
          missionNumber: 3,
          yourPlayerId: 'p0',
          yourRole: 'Spy',
          yourCharacter: 'Assassin',
          fellowSpies: ['p3'],
          ...extra,
        });

        return { ...game, rules: { ...game.rules, assassinEnabled: true } };
      };

      it('lets the Assassin name a player, and nobody else', async () => {
        mocks.role = { isHost: false, isAdmin: false };
        mocks.assassinateResistancePlayer.mockResolvedValue(assassination());
        mocks.getResistance.mockResolvedValue(assassination());
        const view = renderPage();

        await userEvent.selectOptions(await screen.findByLabelText('Player to name'), 'p2');
        await userEvent.click(screen.getByRole('button', { name: 'Name the Commander' }));
        expect(mocks.assassinateResistancePlayer).toHaveBeenCalledWith('session-1', 'p2');
        view.unmount();

        mocks.getResistance.mockResolvedValue(assassination({ yourPlayerId: 'p4', yourCharacter: 'Standard' }));
        renderPage();
        await screen.findByText(/the Assassin is choosing/);
        expect(screen.queryByLabelText('Player to name')).not.toBeInTheDocument();
      });

      it('shows a message when the guess is refused', async () => {
        mocks.role = { isHost: false, isAdmin: false };
        mocks.assassinateResistancePlayer.mockRejectedValue(new Error('boom'));
        mocks.getResistance.mockResolvedValue(assassination());
        renderPage();

        await userEvent.selectOptions(await screen.findByLabelText('Player to name'), 'p2');
        await userEvent.click(screen.getByRole('button', { name: 'Name the Commander' }));

        expect(await screen.findByText('Could not name the player.')).toBeInTheDocument();
      });

      it("gives the TV tab neither the panel nor the Commander's spies", async () => {
        mocks.role = { isHost: true, isAdmin: false };
        mocks.getResistance.mockResolvedValue(
          assassination({ yourRole: 'Resistance', yourCharacter: 'Commander', fellowSpies: ['p0', 'p3'] }),
        );
        renderPage('/s/session-1/games/resistance?tv=1');

        await screen.findByRole('list', { name: 'Players' });
        expect(screen.queryByLabelText('Player to name')).not.toBeInTheDocument();
        expect(screen.queryByRole('list', { name: 'Spies you know' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Show your role' })).not.toBeInTheDocument();
      });

      it('gives the TV tab no Body Guard candidates, but gives the Body Guard theirs', async () => {
        mocks.role = { isHost: true, isAdmin: false };
        const body = assassination({
          phase: 'SelectingTeam',
          yourPlayerId: 'p1',
          yourRole: 'Resistance',
          yourCharacter: 'BodyGuard',
          fellowSpies: null,
          yourCommanderCandidates: ['p2', 'p4'],
        });
        mocks.getResistance.mockResolvedValue(body);
        const tv = renderPage('/s/session-1/games/resistance?tv=1');

        await screen.findByRole('list', { name: 'Players' });
        expect(screen.queryByRole('list', { name: 'Possible Commanders' })).not.toBeInTheDocument();
        tv.unmount();

        mocks.role = { isHost: false, isAdmin: false };
        renderPage();
        await userEvent.click(await screen.findByRole('button', { name: 'Show your role' }));
        const list = await screen.findByRole('list', { name: 'Possible Commanders' });
        expect(Array.from(list.querySelectorAll('li')).map((item) => item.textContent)).toEqual(['C', 'E']);
      });
    });

    it('gives the TV tab nothing of what the examiner saw', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(inquisition());
      renderPage('/s/session-1/games/resistance?tv=1');

      await screen.findByRole('list', { name: 'Players' });
      expect(screen.queryByRole('button', { name: "I've seen it" })).not.toBeInTheDocument();
      expect(screen.queryByText(/D is/)).not.toBeInTheDocument();
    });

    it('gives the TV tab no role, no "You" and no switch, even for a host who plays', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(joined());
      renderPage('/s/session-1/games/resistance?tv=1');

      const seats = await screen.findByRole('list', { name: 'Players' });
      expect(within(seats).queryByText('You')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Show your role' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Board' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'End game' })).toBeInTheDocument();
    });

    it('shows the TV who is connected, and follows the presence topic without announcing itself', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(joined());
      mocks.getResistancePresence.mockResolvedValue({ onlinePlayerIds: ['p0', 'p2'] });
      renderPage('/s/session-1/games/resistance?tv=1');

      const seats = await screen.findByRole('list', { name: 'Players' });
      await waitFor(() => expect(within(seats).getAllByText('Online')).toHaveLength(2));
      expect(within(seats).getAllByText('Offline')).toHaveLength(3);
      expect(mocks.getResistancePresence).toHaveBeenCalledWith('session-1');
      expect(useSessionMusicHub).toHaveBeenLastCalledWith(
        'session-1',
        true,
        undefined,
        ['resistance', 'resistanceLobby', 'resistancePresence', 'music'],
        { presence: false },
      );
    });

    it('counts a player page as the player being online and never asks for who is connected', async () => {
      mocks.getResistance.mockResolvedValue(joined());
      renderPage();

      await screen.findByRole('button', { name: 'Show your role' });
      expect(useSessionMusicHub).toHaveBeenLastCalledWith(
        'session-1',
        true,
        undefined,
        ['resistance', 'resistanceLobby', 'music'],
        { presence: true },
      );
      expect(mocks.getResistancePresence).not.toHaveBeenCalled();
    });

    it('keeps the manager controls of a playing host collapsed until asked for', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(
        joined({ startedAt: null, leaderPlayerId: null, yourRole: null, isOpen: true }),
      );
      renderPage();

      const toggle = await screen.findByRole('button', { name: 'Controls' });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('button', { name: 'Close lobby' })).not.toBeInTheDocument();

      await userEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('link', { name: 'Open TV view' })).toHaveAttribute(
        'href',
        '/s/session-1/games/resistance?tv=1',
      );
      expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Players' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Close lobby' })).toBeInTheDocument();
      // The game is open already
      expect(screen.getByRole('button', { name: 'Open the game' })).toBeDisabled();

      await userEvent.click(toggle);
      expect(screen.queryByRole('button', { name: 'Close lobby' })).not.toBeInTheDocument();
    });

    describe('plot card log', () => {
      const playedCard = {
        id: 1,
        type: 'OpenUp',
        holderPlayerId: 'p1',
        targetPlayerId: 'p2',
        missionNumber: 1,
        isConfirmed: true,
      };

      it('lets a host hide and show the log from the controls and remembers the choice', async () => {
        mocks.role = { isHost: true, isAdmin: false };
        mocks.getResistance.mockResolvedValue(joined({ playedPlotCards: [playedCard] }));
        const view = renderPage();

        expect(await screen.findByRole('region', { name: 'Plot cards played' })).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Controls' }));

        await userEvent.click(screen.getByRole('button', { name: 'Hide log' }));
        expect(screen.queryByRole('region', { name: 'Plot cards played' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Show log' })).toHaveAttribute('aria-pressed', 'true');
        expect(localStorage.getItem('partyking.resistanceLogHidden')).toBe('true');

        view.unmount();
        renderPage();
        await screen.findByRole('button', { name: 'Controls' });
        expect(screen.queryByRole('region', { name: 'Plot cards played' })).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Controls' }));
        await userEvent.click(screen.getByRole('button', { name: 'Show log' }));
        expect(screen.getByRole('region', { name: 'Plot cards played' })).toBeInTheDocument();
      });

      it('offers the toggle on the TV layout too', async () => {
        mocks.role = { isHost: true, isAdmin: false };
        mocks.getResistance.mockResolvedValue(joined({ playedPlotCards: [playedCard] }));
        renderPage('/s/session-1/games/resistance?tv=1');

        await userEvent.click(await screen.findByRole('button', { name: 'Hide log' }));

        expect(screen.queryByRole('region', { name: 'Plot cards played' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Show log' })).toBeInTheDocument();
      });

      it('shows the switch cards on the TV, but not the Defector character or the other Defector', async () => {
        mocks.role = { isHost: true, isAdmin: false };
        const game = started(['A', 'B', 'C', 'D', 'E'], {
          yourPlayerId: 'p2',
          yourRole: 'Resistance',
          yourCharacter: 'Defector',
          fellowDefectorId: 'p4',
          defectorFlips: [true],
        });
        mocks.getResistance.mockResolvedValue({
          ...game,
          rules: { ...game.rules, defectorEnabled: true, defectorsKnowEachOther: true },
        });
        renderPage('/s/session-1/games/resistance?tv=1');

        expect(await screen.findByRole('img', { name: 'Mission 3: Change Allegiance' })).toBeInTheDocument();
        expect(
          screen.getByRole('img', { name: 'Latest switch card (mission 3): Change Allegiance' }),
        ).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Show your role' })).not.toBeInTheDocument();
        expect(screen.queryByText(/The other Defector is/)).not.toBeInTheDocument();
      });

      it('has no toggle before a card is played', async () => {
        mocks.role = { isHost: true, isAdmin: false };
        mocks.getResistance.mockResolvedValue(joined());
        renderPage('/s/session-1/games/resistance?tv=1');

        await screen.findByRole('button', { name: 'End game' });
        expect(screen.queryByRole('button', { name: /log$/ })).not.toBeInTheDocument();
      });

      it('gives a guest the log but no way to hide it', async () => {
        mocks.getResistance.mockResolvedValue(joined({ playedPlotCards: [playedCard] }));
        renderPage();

        expect(await screen.findByRole('region', { name: 'Plot cards played' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Hide log' })).not.toBeInTheDocument();
      });
    });

    it('offers guests no controls', async () => {
      mocks.getResistance.mockResolvedValue(joined());
      renderPage();

      await screen.findByRole('button', { name: 'Show your role' });
      expect(screen.queryByRole('button', { name: 'Controls' })).not.toBeInTheDocument();
    });

    it('ignores the TV flag for a guest and keeps the TV tab out of the saved choice', async () => {
      mocks.getResistance.mockResolvedValue(joined());
      renderPage('/s/session-1/games/resistance?tv=1');

      expect(await screen.findByRole('button', { name: 'Show your role' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    });
  });
  describe('team selection', () => {
    const five = ['A', 'B', 'C', 'D', 'E'];
    const leading = (extra: object = {}) => started(five, { yourPlayerId: 'p1', yourRole: 'Resistance', ...extra });

    beforeEach(() => {
      mocks.role = { isHost: false, isAdmin: false };
    });

    it('gives the leader a picker that needs exactly the required number of players', async () => {
      mocks.getResistance.mockResolvedValue(leading());
      renderPage();

      const submit = await screen.findByRole('button', { name: 'Submit the team for a vote' });
      expect(submit).toBeDisabled();

      await userEvent.click(screen.getByRole('checkbox', { name: 'A' }));
      expect(submit).toBeDisabled();
      await userEvent.click(screen.getByRole('checkbox', { name: 'B' }));

      expect(submit).toBeEnabled();
      expect(screen.getByRole('checkbox', { name: 'C' })).toBeDisabled();
    });

    it('keeps the picks local and sends them only on submit', async () => {
      mocks.getResistance.mockResolvedValue(leading());
      mocks.selectResistanceTeam.mockResolvedValue(leading({ teamPlayerIds: ['p0', 'p1'], phase: 'Voting' }));
      renderPage();

      await userEvent.click(await screen.findByRole('checkbox', { name: 'A' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'B' }));
      expect(mocks.selectResistanceTeam).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Submit the team for a vote' }));

      expect(mocks.selectResistanceTeam).toHaveBeenCalledWith('session-1', ['p0', 'p1']);
      await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'A' })).not.toBeInTheDocument());
    });

    it('shows the picker to the leader only, and not once a team was submitted', async () => {
      mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: 'p2', yourRole: 'Resistance' }));
      const view = renderPage();
      await screen.findByRole('button', { name: 'Show your role' });
      expect(screen.queryByRole('checkbox', { name: 'A' })).not.toBeInTheDocument();
      view.unmount();

      mocks.getResistance.mockResolvedValue(leading({ teamPlayerIds: ['p0', 'p1'], phase: 'Voting' }));
      renderPage();
      await screen.findByRole('button', { name: 'Show your role' });
      expect(screen.queryByRole('checkbox', { name: 'A' })).not.toBeInTheDocument();
    });

    it('hides the picker in the TV tab even for the leader', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(leading());
      renderPage('/s/session-1/games/resistance?tv=1');

      await screen.findByRole('img', { name: 'Mission board' });
      expect(screen.queryByRole('checkbox', { name: 'A' })).not.toBeInTheDocument();
    });

    it('shows the submitted team as cards under the board in the TV view', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five, { teamPlayerIds: ['p0', 'p3'], phase: 'Voting' }));
      renderPage('/s/session-1/games/resistance?tv=1');

      const team = await screen.findByRole('region', { name: 'Team' });
      expect(
        within(team)
          .getAllByRole('listitem')
          .map((item) => item.getAttribute('title')),
      ).toEqual(['A', 'D']);
      expect(within(team).getByText('Team for mission 1')).toBeInTheDocument();
    });

    it('shows no team cards before a team was submitted', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five));
      renderPage('/s/session-1/games/resistance?tv=1');

      await screen.findByRole('img', { name: 'Mission board' });
      expect(screen.queryByRole('region', { name: 'Team' })).not.toBeInTheDocument();
    });

    it('shows the submitted team to everyone on the board', async () => {
      mocks.getResistance.mockResolvedValue(started(five, { teamPlayerIds: ['p0', 'p3'], phase: 'Voting' }));
      renderPage();

      const list = await screen.findByRole('list', { name: 'Players' });
      expect(within(list).getAllByText('On the team')).toHaveLength(2);
    });
  });

  describe('voting', () => {
    const five = ['A', 'B', 'C', 'D', 'E'];
    const voting = (extra: object = {}) =>
      started(five, {
        yourPlayerId: 'p2',
        yourRole: 'Resistance',
        teamPlayerIds: ['p0', 'p1'],
        phase: 'Voting',
        ...extra,
      });
    const rejected = (extra: object = {}) =>
      voting({
        phase: 'SelectingTeam',
        teamPlayerIds: [],
        leaderPlayerId: 'p2',
        voteApproved: false,
        rejectedTeams: 1,
        votedPlayerIds: ['p0', 'p1', 'p2', 'p3', 'p4'],
        votes: [
          { playerId: 'p0', approve: true },
          { playerId: 'p1', approve: false },
          { playerId: 'p2', approve: false },
          { playerId: 'p3', approve: false },
          { playerId: 'p4', approve: true },
        ],
        ...extra,
      });

    beforeEach(() => {
      mocks.role = { isHost: false, isAdmin: false };
    });

    it('gives a player the vote buttons, with their current choice pressed', async () => {
      mocks.getResistance.mockResolvedValue(voting({ yourVote: false, votedPlayerIds: ['p2'] }));
      renderPage();

      expect(await screen.findByRole('button', { name: 'Reject' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: 'Approve' })).toHaveAttribute('aria-pressed', 'false');
    });

    it('sends the vote and shows the answer', async () => {
      mocks.getResistance.mockResolvedValue(voting());
      mocks.voteResistanceTeam.mockResolvedValue(voting({ yourVote: true, votedPlayerIds: ['p2'] }));
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));

      expect(mocks.voteResistanceTeam).toHaveBeenCalledWith('session-1', true);
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Approve' })).toHaveAttribute('aria-pressed', 'true'),
      );
    });

    it('lets the vote be changed after it was cast', async () => {
      mocks.getResistance.mockResolvedValue(voting({ yourVote: true, votedPlayerIds: ['p2'] }));
      mocks.voteResistanceTeam.mockResolvedValue(voting({ yourVote: false, votedPlayerIds: ['p2'] }));
      renderPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));

      expect(mocks.voteResistanceTeam).toHaveBeenCalledWith('session-1', false);
    });

    it('gives observers and the TV tab no vote buttons', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(voting({ yourPlayerId: null, yourRole: null }));
      const view = renderPage();
      await screen.findByRole('img', { name: 'Mission board' });
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
      view.unmount();

      mocks.getResistance.mockResolvedValue(voting({ yourVote: true }));
      renderPage('/s/session-1/games/resistance?tv=1');
      await screen.findByRole('img', { name: 'Mission board' });
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    });

    it('marks who has voted without showing how', async () => {
      mocks.getResistance.mockResolvedValue(
        voting({ yourPlayerId: null, yourRole: null, votedPlayerIds: ['p0', 'p3'] }),
      );
      renderPage();

      const list = await screen.findByRole('list', { name: 'Players' });
      expect(within(list).getAllByText('Voted')).toHaveLength(2);
      expect(within(list).queryByText('For')).not.toBeInTheDocument();
      expect(within(list).queryByText('Against')).not.toBeInTheDocument();
    });

    it('shows how everybody voted once the votes are public', async () => {
      mocks.getResistance.mockResolvedValue(rejected({ yourPlayerId: null, yourRole: null }));
      renderPage();

      const list = await screen.findByRole('list', { name: 'Players' });
      expect(within(list).getAllByText('For')).toHaveLength(2);
      expect(within(list).getAllByText('Against')).toHaveLength(3);
      expect(screen.getByText(/was rejected \(for: 2, against: 3\)/)).toBeInTheDocument();
    });

    it("shows each voter's card with their name next to the team on the TV view", async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(rejected({ yourPlayerId: null, yourRole: null }));
      renderPage('/s/session-1/games/resistance?tv=1');

      const votes = await screen.findByRole('region', { name: 'Votes' });
      expect(within(votes).getAllByRole('img', { name: 'For' })).toHaveLength(2);
      expect(within(votes).getAllByRole('img', { name: 'Against' })).toHaveLength(3);
      expect(within(votes).getByText('A')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Team' })).not.toBeInTheDocument();
    });

    it('keeps the votes on the TV view while the mission is played and drops them once it is over', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(
        rejected({
          yourPlayerId: null,
          yourRole: null,
          voteApproved: true,
          phase: 'PlayingMission',
          teamPlayerIds: ['p0', 'p1'],
        }),
      );
      const view = renderPage('/s/session-1/games/resistance?tv=1');
      expect(await screen.findByRole('region', { name: 'Votes' })).toBeInTheDocument();
      view.unmount();

      mocks.getResistance.mockResolvedValue(
        rejected({
          yourPlayerId: null,
          yourRole: null,
          voteApproved: true,
          phase: 'MissionResult',
          teamPlayerIds: ['p0', 'p1'],
          missionResults: [{ missionNumber: 1, succeeded: false, failCount: 1, reverseCount: 0, teamPlayerIds: [] }],
        }),
      );
      renderPage('/s/session-1/games/resistance?tv=1');

      const cards = await screen.findByRole('region', { name: 'Mission cards' });
      expect(within(cards).getAllByRole('img', { name: 'Fail' })).toHaveLength(1);
      expect(within(cards).getAllByRole('img', { name: 'Success' })).toHaveLength(1);
      expect(within(cards).queryByText('A')).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Votes' })).not.toBeInTheDocument();
    });

    it('shows no vote cards on the TV view until the votes are public', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(voting({ yourPlayerId: null, yourRole: null, votedPlayerIds: ['p0'] }));
      renderPage('/s/session-1/games/resistance?tv=1');

      await screen.findByRole('region', { name: 'Team' });
      expect(screen.queryByRole('region', { name: 'Votes' })).not.toBeInTheDocument();
    });

    it('has no "Next" after a rejected team: the next leader just picks', async () => {
      mocks.getResistance.mockResolvedValue(rejected({ yourPlayerId: 'p2', leaderPlayerId: 'p2' }));
      renderPage();

      expect(await screen.findByRole('button', { name: 'Submit the team for a vote' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    });

    it('has no "Next" while the approved team plays its mission', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(
        rejected({ yourPlayerId: null, yourRole: null, voteApproved: true, rejectedTeams: 0, phase: 'PlayingMission' }),
      );
      renderPage('/s/session-1/games/resistance?tv=1');

      await screen.findByRole('img', { name: 'Mission board' });
      expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    });

    describe('mission', () => {
      const playing = (extra: object = {}) =>
        voting({ phase: 'PlayingMission', voteApproved: true, requiredFails: 1, yourPlayerId: 'p0', ...extra });

      it('gives a team member the cards, with Fail disabled for the Resistance', async () => {
        mocks.getResistance.mockResolvedValue(playing({ yourRole: 'Resistance' }));
        renderPage();

        expect(await screen.findByRole('button', { name: 'Success' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Fail' })).toHaveAttribute('aria-disabled', 'true');
      });

      it('sends the card a spy plays', async () => {
        mocks.getResistance.mockResolvedValue(playing({ yourRole: 'Spy', fellowSpies: [] }));
        mocks.playResistanceMissionCard.mockResolvedValue(playing({ yourRole: 'Spy', yourMissionCard: 'Fail' }));
        renderPage();

        await userEvent.click(await screen.findByRole('button', { name: 'Fail' }));

        expect(mocks.playResistanceMissionCard).toHaveBeenCalledWith('session-1', 'Fail');
        expect(await screen.findByText(/Card played: Fail/)).toBeInTheDocument();
      });

      const reversers = (extra: object) => {
        const game = playing(extra);

        return { ...game, rules: { ...game.rules, reverserEnabled: true } };
      };

      it('gives a Reverser of the Resistance the Reverse card, and still no Fail', async () => {
        mocks.getResistance.mockResolvedValue(reversers({ yourRole: 'Resistance', yourCharacter: 'Reverser' }));
        mocks.playResistanceMissionCard.mockResolvedValue(
          reversers({ yourRole: 'Resistance', yourCharacter: 'Reverser', yourMissionCard: 'Reverse' }),
        );
        renderPage();

        expect(await screen.findByRole('button', { name: 'Success' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Fail' })).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByText(/Only a Reverser can play the Reverse card/)).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Reverse' }));

        expect(mocks.playResistanceMissionCard).toHaveBeenCalledWith('session-1', 'Reverse');
        expect(await screen.findByText(/Card played: Reverse/)).toBeInTheDocument();
      });

      it('takes the Fail card from a spy who is a Reverser', async () => {
        mocks.getResistance.mockResolvedValue(
          reversers({ yourRole: 'Spy', yourCharacter: 'Reverser', fellowSpies: [] }),
        );
        renderPage();

        expect(await screen.findByRole('button', { name: 'Reverse' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Fail' })).toHaveAttribute('aria-disabled', 'true');
      });

      it('shows the Reverse card to the other players too, but disabled', async () => {
        mocks.getResistance.mockResolvedValue(
          reversers({ yourRole: 'Spy', yourCharacter: 'Standard', fellowSpies: [] }),
        );
        renderPage();

        expect(await screen.findByRole('button', { name: 'Fail' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Reverse' })).toHaveAttribute('aria-disabled', 'true');
      });

      it('shows no Reverse card at all without the module', async () => {
        mocks.getResistance.mockResolvedValue(playing({ yourRole: 'Resistance' }));
        renderPage();

        expect(await screen.findByRole('button', { name: 'Success' })).toBeEnabled();
        expect(screen.queryByRole('button', { name: 'Reverse' })).not.toBeInTheDocument();
      });

      it('shows no cards to a player outside the team', async () => {
        mocks.getResistance.mockResolvedValue(playing({ yourPlayerId: 'p3' }));
        renderPage();

        await screen.findByRole('img', { name: 'Mission board' });
        expect(screen.queryByRole('button', { name: 'Success' })).not.toBeInTheDocument();
      });

      it('lets the leader continue once the mission is over', async () => {
        mocks.getResistance.mockResolvedValue(
          playing({
            phase: 'MissionResult',
            yourPlayerId: 'p1',
            leaderPlayerId: 'p1',
            missionResults: [{ missionNumber: 1, succeeded: true, failCount: 0, reverseCount: 0, teamPlayerIds: [] }],
          }),
        );
        mocks.continueResistance.mockResolvedValue(started(five, { yourPlayerId: 'p1', missionNumber: 2 }));
        renderPage();

        await userEvent.click(await screen.findByRole('button', { name: 'Next' }));

        expect(mocks.continueResistance).toHaveBeenCalledWith('session-1');
      });
    });

    it('shows the picker again for the next leader after a rejection', async () => {
      mocks.getResistance.mockResolvedValue(
        started(five, { yourPlayerId: 'p2', yourRole: 'Resistance', leaderPlayerId: 'p2', rejectedTeams: 1 }),
      );
      renderPage();

      expect(await screen.findByRole('button', { name: 'Submit the team for a vote' })).toBeInTheDocument();
      expect(screen.getByText(/Rejected teams in a row: 1\/5/)).toBeInTheDocument();
    });

    it('announces the spies winning and reveals every role when the game is over', async () => {
      mocks.getResistance.mockResolvedValue(
        rejected({
          yourPlayerId: null,
          yourRole: null,
          phase: 'GameOver',
          winner: 'Spy',
          rejectedTeams: 5,
          revealedRoles: [
            { playerId: 'p0', role: 'Spy' },
            { playerId: 'p1', role: 'Resistance' },
            { playerId: 'p2', role: 'Resistance' },
            { playerId: 'p3', role: 'Spy' },
            { playerId: 'p4', role: 'Resistance' },
          ],
        }),
      );
      renderPage();

      const list = await screen.findByRole('list', { name: 'Players' });
      expect(within(list).getAllByText('Spy')).toHaveLength(2);
      expect(within(list).getAllByText('Resistance')).toHaveLength(3);
      expect(screen.getByText(/The spies won/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    });

    it('lets a manager restart the game once it is over', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(
        rejected({
          yourPlayerId: null,
          yourRole: null,
          phase: 'GameOver',
          winner: 'Spy',
          rejectedTeams: 5,
          revealedRoles: [],
        }),
      );
      mocks.restartResistance.mockImplementation(async () => {
        // the server now answers with the restarted lobby, also to the refetch that follows
        mocks.getResistance.mockResolvedValue(lobby(five, true));
        return lobby(five, true);
      });
      renderPage('/s/session-1/games/resistance?tv=1');

      await userEvent.click(await screen.findByRole('button', { name: 'Restart game' }));

      expect(mocks.restartResistance).toHaveBeenCalledWith('session-1');
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Restart game' })).not.toBeInTheDocument());
      expect(await screen.findByRole('button', { name: 'Start game' }, { timeout: 5000 })).toBeEnabled();
      expect(await screen.findByRole('button', { name: 'Game settings' }, { timeout: 5000 })).toBeEnabled();
    });

    it('lets a manager restart a game that waits for the Assassin', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(
        started(five, { yourPlayerId: null, yourRole: null, phase: 'Assassination' }),
      );
      renderPage('/s/session-1/games/resistance?tv=1');

      await userEvent.click(await screen.findByRole('button', { name: 'Restart game' }));

      expect(mocks.restartResistance).toHaveBeenCalledWith('session-1');
    });

    it('offers no restart while the game is on', async () => {
      mocks.role = { isHost: true, isAdmin: false };
      mocks.getResistance.mockResolvedValue(started(five, { yourPlayerId: null, yourRole: null }));
      renderPage('/s/session-1/games/resistance?tv=1');

      await screen.findByRole('button', { name: 'End game' });
      expect(screen.queryByRole('button', { name: 'Restart game' })).not.toBeInTheDocument();
    });
  });
});

/** Stands in for the hub: fetches the game again, as a push would. */
const Refetch = () => {
  const { mutate } = useSWRConfig();

  return (
    <button type="button" onClick={() => void mutate(resistanceKey('session-1'))}>
      refetch
    </button>
  );
};

describe('Resistance, returning to a started game', () => {
  const five = ['Ala', 'Ola', 'Ela', 'Ula', 'Ewa'];

  beforeEach(() => {
    mocks.role = { isHost: false, isAdmin: true };
    mocks.getResistance.mockReset();
    mocks.getResistancePresence.mockReset();
    mocks.getResistancePresence.mockResolvedValue({ onlinePlayerIds: ['p1'] });
    mocks.setResistanceSeatReleased.mockReset();
    localStorage.clear();
  });

  it('lets a manager free the seat of an offline player once the game started', async () => {
    mocks.getResistance.mockResolvedValue(started(five));
    mocks.setResistanceSeatReleased.mockResolvedValue(started(five));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Free a seat' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Release the seat of Ala' }));

    expect(mocks.setResistanceSeatReleased).toHaveBeenCalledWith('session-1', 'p0', true);
  });

  it('does not offer to free a seat before the game started, nor to a guest', async () => {
    mocks.getResistance.mockResolvedValue(lobby(five, true));
    const { unmount } = renderPage();

    await screen.findByRole('button', { name: 'Close lobby' });
    expect(screen.queryByRole('button', { name: 'Free a seat' })).not.toBeInTheDocument();
    unmount();

    mocks.role = { isHost: false, isAdmin: false };
    mocks.getResistance.mockResolvedValue(started(five));
    renderPage();

    await screen.findByText('Ala');
    expect(screen.queryByRole('button', { name: 'Free a seat' })).not.toBeInTheDocument();
  });

  it('tells a player whose seat was taken over on another device, with a way back', async () => {
    mocks.role = { isHost: false, isAdmin: false };
    mocks.getResistance
      .mockResolvedValueOnce(started(five, { yourPlayerId: 'p0', yourRole: 'Resistance' }))
      .mockResolvedValue(started(five));
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <MemoryRouter initialEntries={['/s/session-1/games/resistance']}>
          <Refetch />
          <Routes>
            <Route path="/s/:sessionId/games/resistance" element={<Resistance />} />
          </Routes>
        </MemoryRouter>
      </SWRConfig>,
    );
    await waitFor(() => expect(mocks.getResistance).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/no longer a player/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'refetch' }));

    expect(await screen.findByText(/no longer a player/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to the game' })).toHaveAttribute(
      'href',
      '/s/session-1/games/resistance/join',
    );
  });

  it('says nothing to a plain observer', async () => {
    mocks.role = { isHost: false, isAdmin: false };
    mocks.getResistance.mockResolvedValue(started(five));
    renderPage();

    await screen.findAllByText('Ala');
    expect(screen.queryByText(/no longer a player/)).not.toBeInTheDocument();
  });
});
