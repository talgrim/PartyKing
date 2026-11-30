import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { ResistancePlotLog } from './ResistancePlotLog';
import { ResistanceCloseEye } from './ResistanceCloseEye';
import { ResistanceLeaderWindow } from './ResistanceLeaderWindow';
import { ResistanceSpotlightPlayer } from './ResistanceSpotlightPlayer';
import { ResistanceTakeResponsibility } from './ResistanceTakeResponsibility';
import { ResistancePlotPlayer } from './ResistancePlotPlayer';
import { resistancePhaseDescription } from './resistancePhase';
import { ResistancePlayerView } from './ResistancePlayerView';
import { ResistanceWindowTimer } from './ResistanceWindowTimer';

const players = ['Ala', 'Bartek', 'Celina', 'Darek', 'Ewa'].map((name, i) => ({ id: `p${i}`, name, isSeatReleased: false, isManagerSeat: false }));

const game = (overrides: Partial<ResistanceGameDto> = {}): ResistanceGameDto =>
  ({
    createdAt: '2026-01-01T00:00:00Z',
    isOpen: true,
    players,
    yourPlayerId: 'p0',
    startedAt: '2026-01-01T00:00:00Z',
    leaderPlayerId: 'p1',
    missionNumber: 1,
    requiredTeamSize: 2,
    teamPlayerIds: [],
    phase: 'ResolvingCards',
    rejectedTeams: 0,
    votedPlayerIds: [],
    playedMissionPlayerIds: [],
    missionResults: [],
    yourPlotCards: [],
    plotCardCounts: [],
    opinionMakerPlayerIds: [],
    opinionMakerVotes: [],
    playedPlotCards: [],
    yourReveals: [],
    openMissionPlayerId: null,
    openMissionCard: null,
    leaderWindowPassedPlayerIds: [],
    plotWindowSecondsLeft: null,
    yourPeeks: [],
    inquisitorPlayerId: null,
    pastInquisitorPlayerIds: [],
    inquisitionExaminerPlayerId: null,
    inquisitionExaminedPlayerId: null,
    yourInquisition: null,
    assassinationTargetPlayerId: null,
    ...overrides,
  }) as unknown as ResistanceGameDto;

describe('ResistancePlotPlayer', () => {
  it('lets Overheard Conversation be played only on the two neighbours, wrapping around the table', async () => {
    const user = userEvent.setup();
    const onPlay = vi.fn().mockResolvedValue(undefined);
    render(
      <ResistancePlotPlayer
        game={game({ yourPlotCards: [{ id: 3, type: 'OverheardConversation', toDeal: false, inPlay: false }] })}
        onPlay={onPlay}
        onConfirm={vi.fn()}
      />,
    );

    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Pick a player', 'Ewa', 'Bartek']);

    const button = screen.getByRole('button', { name: 'Play the card' });
    expect(button).toBeDisabled();
    await user.selectOptions(screen.getByLabelText(/Who do you play the/), 'p4');
    await user.click(button);

    expect(onPlay).toHaveBeenCalledWith(3, 'p4');
  });

  it('lets Open Up be played on anybody but yourself', () => {
    render(
      <ResistancePlotPlayer
        game={game({ yourPlotCards: [{ id: 4, type: 'OpenUp', toDeal: false, inPlay: false }] })}
        onPlay={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Pick a player',
      'Bartek',
      'Celina',
      'Darek',
      'Ewa',
    ]);
  });

  it('shows the identity card that was revealed and confirms having seen it', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <ResistancePlotPlayer
        game={game({ yourReveals: [{ cardId: 7, playerId: 'p2', role: 'Spy' }] })}
        onPlay={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText('Celina')).toBeInTheDocument();
    expect(screen.getByText('Spy')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: "I've seen it" }));

    expect(onConfirm).toHaveBeenCalledWith(7);
  });

  it('renders nothing without a card to play or an identity card to confirm', () => {
    const { container } = render(
      <ResistancePlotPlayer
        game={game({ yourPlotCards: [{ id: 1, type: 'NoConfidence', toDeal: false, inPlay: false }] })}
        onPlay={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe('ResistancePlotLog', () => {
  it('lists the plays in the given order without telling which identity was seen', () => {
    render(
      <ResistancePlotLog
        players={players}
        cards={[
          { id: 2, type: 'OpenUp', holderPlayerId: 'p2', targetPlayerId: 'p3', missionNumber: 2, isConfirmed: false },
          { id: 1, type: 'OverheardConversation', holderPlayerId: 'p0', targetPlayerId: 'p4', missionNumber: 1, isConfirmed: true },
        ]}
      />,
    );

    const items = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(items[0]).toContain('Celina played “Open Up”');
    expect(items[0]).toContain('awaiting confirmation');
    expect(items[1]).toContain('Ala played “Overheard Conversation”');
    expect(items[1]).not.toContain('awaiting confirmation');
    expect(items[1]).not.toMatch(/Spy|Resistance/);
  });

  it('logs a card without a target by its holder alone', () => {
    render(
      <ResistancePlotLog
        players={players}
        cards={[{ id: 3, type: 'NoConfidence', holderPlayerId: 'p1', targetPlayerId: null, missionNumber: 1, isConfirmed: false }]}
      />,
    );

    expect(screen.getByRole('listitem').textContent).toContain('Bartek played “No Confidence”');
  });

  it('scrolls once more than three rows are played', () => {
    const cards = [1, 2, 3, 4, 5].map((id) => ({
      id,
      type: 'OpenUp' as const,
      holderPlayerId: 'p1',
      targetPlayerId: 'p2',
      missionNumber: 1,
      isConfirmed: true,
    }));
    render(<ResistancePlotLog players={players} cards={cards} />);

    const list = screen.getByRole('list');
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(list).toHaveClass('max-h-[4.25rem]', 'overflow-y-auto');
  });

  it('renders nothing before any card is played', () => {
    const { container } = render(<ResistancePlotLog players={players} cards={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('resistancePhaseDescription while the immediate cards are played', () => {
  it('names who still has to confirm what they saw', () => {
    const text = resistancePhaseDescription(
      game({
        playedPlotCards: [
          { id: 2, type: 'OpenUp', holderPlayerId: 'p2', targetPlayerId: 'p3', missionNumber: 1, isConfirmed: false },
          { id: 1, type: 'OverheardConversation', holderPlayerId: 'p0', targetPlayerId: 'p4', missionNumber: 1, isConfirmed: false },
        ],
      }),
      { canManage: false, isAdmin: false },
      2,
    );

    expect(text).toContain('the immediate cards');
    expect(text).toContain('Waiting for confirmation: Darek, Ala.');
  });

  it('does not wait for a played card that shows no identity card', () => {
    const text = resistancePhaseDescription(
      game({
        playedPlotCards: [{ id: 3, type: 'NoConfidence', holderPlayerId: 'p1', targetPlayerId: null, missionNumber: 1, isConfirmed: false }],
      }),
      { canManage: false, isAdmin: false },
      2,
    );

    expect(text).not.toContain('Czekamy na potwierdzenie');
  });
});

describe('In the Spotlight', () => {
  const spotlight = { id: 7, type: 'InTheSpotlight', toDeal: false, inPlay: false } as const;
  const mission = (overrides: Partial<ResistanceGameDto> = {}) =>
    game({
      phase: 'PlayingMission',
      teamPlayerIds: ['p1', 'p2', 'p0'],
      playedMissionPlayerIds: ['p2'],
      yourPlotCards: [spotlight],
      ...overrides,
    });

  it('offers only the other team members who have not played their mission card', async () => {
    const user = userEvent.setup();
    const onPlay = vi.fn().mockResolvedValue(undefined);
    render(<ResistanceSpotlightPlayer game={mission()} onPlay={onPlay} />);

    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Pick a team member', 'Bartek']);

    await user.selectOptions(screen.getByLabelText('Who do you force to play an open mission card'), 'p1');
    await user.click(screen.getByRole('button', { name: 'Play the card' }));
    expect(onPlay).toHaveBeenCalledWith(7, 'p1');
  });

  it('renders nothing without the card or once a player is forced open', () => {
    const noCard = render(<ResistanceSpotlightPlayer game={mission({ yourPlotCards: [] })} onPlay={vi.fn()} />);
    expect(noCard.container).toBeEmptyDOMElement();

    const forced = render(<ResistanceSpotlightPlayer game={mission({ openMissionPlayerId: 'p1' })} onPlay={vi.fn()} />);
    expect(forced.container).toBeEmptyDOMElement();
  });

  it('names the forced player and then their open card in the phase line', () => {
    const viewer = { canManage: false, isAdmin: false };
    const before = resistancePhaseDescription(mission({ openMissionPlayerId: 'p1' }), viewer, 2);
    const after = resistancePhaseDescription(mission({ openMissionPlayerId: 'p1', openMissionCard: 'Fail' }), viewer, 2);

    expect(before).toContain('Bartek must play their mission card openly');
    expect(after).toContain('Bartek played their card openly: Fail');
  });
});

describe('Take Responsibility', () => {
  const take = { id: 9, type: 'TakeResponsibility', toDeal: false, inPlay: false } as const;
  const selecting = (overrides: Partial<ResistanceGameDto> = {}) =>
    game({ phase: 'SelectingTeam', yourPlotCards: [take], ...overrides });

  it('takes from a player without a choice when they have no Opinion Maker', async () => {
    const user = userEvent.setup();
    const onTake = vi.fn().mockResolvedValue(undefined);
    render(<ResistanceTakeResponsibility game={selecting()} onTake={onTake} />);

    await user.selectOptions(screen.getByLabelText('Which player do you take a card from'), 'p3');
    await user.click(screen.getByRole('button', { name: 'Take the card' }));

    expect(onTake).toHaveBeenCalledWith(9, 'p3', null);
  });

  it('asks which card to take when the target has an Opinion Maker and cards in hand', async () => {
    const user = userEvent.setup();
    const onTake = vi.fn().mockResolvedValue(undefined);
    render(
      <ResistanceTakeResponsibility
        game={selecting({ opinionMakerPlayerIds: ['p3'], plotCardCounts: [{ playerId: 'p3', count: 2 }] })}
        onTake={onTake}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Which player do you take a card from'), 'p3');
    expect(screen.getByRole('button', { name: 'Take the card' })).toBeDisabled();
    await user.click(screen.getByLabelText('A random card from the hand'));
    await user.click(screen.getByRole('button', { name: 'Take the card' }));

    expect(onTake).toHaveBeenCalledWith(9, 'p3', false);
  });

  it('sends true when the Opinion Maker is chosen', async () => {
    const user = userEvent.setup();
    const onTake = vi.fn().mockResolvedValue(undefined);
    render(
      <ResistanceTakeResponsibility
        game={selecting({ opinionMakerPlayerIds: ['p3'], plotCardCounts: [{ playerId: 'p3', count: 2 }] })}
        onTake={onTake}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Which player do you take a card from'), 'p3');
    await user.click(screen.getByLabelText(/Opinion Maker/));
    await user.click(screen.getByRole('button', { name: 'Take the card' }));

    expect(onTake).toHaveBeenCalledWith(9, 'p3', true);
  });

  it('asks for no choice when the target has only the Opinion Maker, and follows it to a new holder', async () => {
    const user = userEvent.setup();
    const onTake = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <ResistanceTakeResponsibility
        game={selecting({ opinionMakerPlayerIds: ['p3'], plotCardCounts: [{ playerId: 'p3', count: 0 }] })}
        onTake={onTake}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Which player do you take a card from'), 'p3');
    expect(screen.queryByLabelText('A random card from the hand')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Take the card' }));
    expect(onTake).toHaveBeenCalledWith(9, 'p3', null);

    // After the push the Opinion Maker is held by the taker, so the old target has nothing to choose between
    rerender(
      <ResistanceTakeResponsibility
        game={selecting({ opinionMakerPlayerIds: ['p0'], plotCardCounts: [{ playerId: 'p3', count: 2 }] })}
        onTake={onTake}
      />,
    );
    await user.selectOptions(screen.getByLabelText('Which player do you take a card from'), 'p3');
    expect(screen.queryByLabelText('A random card from the hand')).not.toBeInTheDocument();
  });

  it('is hidden while a team is voted on and without the card', () => {
    const voting = render(<ResistanceTakeResponsibility game={selecting({ phase: 'Voting' })} onTake={vi.fn()} />);
    expect(voting.container).toBeEmptyDOMElement();

    const none = render(<ResistanceTakeResponsibility game={selecting({ yourPlotCards: [] })} onTake={vi.fn()} />);
    expect(none.container).toBeEmptyDOMElement();
  });
});

describe('Strong Leader leader window', () => {
  const strong = { id: 5, type: 'StrongLeader', toDeal: false, inPlay: false } as const;
  const windowGame = (overrides: Partial<ResistanceGameDto> = {}) =>
    game({ phase: 'LeaderWindow', yourPlotCards: [strong], ...overrides });

  it('lets the holder take the lead', async () => {
    const user = userEvent.setup();
    const onTakeLead = vi.fn().mockResolvedValue(undefined);
    render(<ResistanceLeaderWindow game={windowGame()} onTakeLead={onTakeLead} onNoConfidence={vi.fn()} onPass={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Take the lead' }));

    expect(onTakeLead).toHaveBeenCalledWith(5);
  });

  it('offers the lead only to a holder who is not the leader, and the confirmation to whoever sees the window', async () => {
    const user = userEvent.setup();
    const onPass = vi.fn().mockResolvedValue(undefined);
    render(<ResistanceLeaderWindow game={windowGame({ yourPlotCards: [] })} onTakeLead={vi.fn()} onNoConfidence={vi.fn()} onPass={onPass} />);

    expect(screen.queryByRole('button', { name: 'Take the lead' })).toBeNull();
    await user.click(screen.getByRole('button', { name: "I'm not playing a card" }));

    expect(onPass).toHaveBeenCalled();
  });

  it('disables the confirmation once given and counts the confirmations of the holders in the phase line', () => {
    // Three players hold a card; the server counts everybody else as confirmed from the start, which the count leaves out
    const plotCardCounts = [
      { playerId: 'p0', count: 1 },
      { playerId: 'p2', count: 2 },
      { playerId: 'p3', count: 1 },
    ];
    const passed = windowGame({ plotCardCounts, leaderWindowPassedPlayerIds: ['p0', 'p1', 'p2', 'p4'] });
    render(<ResistanceLeaderWindow game={passed} onTakeLead={vi.fn()} onNoConfidence={vi.fn()} onPass={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Confirmed' })).toBeDisabled();
    expect(resistancePhaseDescription(passed, { canManage: false, isAdmin: false }, 2)).toContain('Confirmed by the players holding a card: 2/3');
  });

  it('lets the holder of No Confidence cancel the approval in the confidence window', async () => {
    const user = userEvent.setup();
    const onNoConfidence = vi.fn().mockResolvedValue(undefined);
    const noConfidence = { id: 7, type: 'NoConfidence', toDeal: false, inPlay: false } as const;
    const approved = windowGame({ phase: 'ConfidenceWindow', yourPlotCards: [noConfidence], teamPlayerIds: ['p0', 'p1'] });
    render(<ResistanceLeaderWindow game={approved} onTakeLead={vi.fn()} onNoConfidence={onNoConfidence} onPass={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Reject the approved team' }));

    expect(onNoConfidence).toHaveBeenCalledWith(7);
    expect(resistancePhaseDescription(approved, { canManage: false, isAdmin: false }, 2)).toContain('the players decide whether to play Plot cards');
  });
});

describe('Keeping a Close Eye', () => {
  const eye = { id: 4, type: 'KeepingCloseEye', toDeal: false, inPlay: false } as const;
  const afterMission = (overrides: Partial<ResistanceGameDto> = {}) =>
    game({ phase: 'PeekWindow', missionNumber: 1, teamPlayerIds: ['p0', 'p1', 'p2'], yourPlotCards: [eye], ...overrides });

  it('offers the other team members except the ones you already looked at', async () => {
    const user = userEvent.setup();
    const onPeek = vi.fn().mockResolvedValue(undefined);
    const looked = { id: 8, type: 'KeepingCloseEye', holderPlayerId: 'p0', targetPlayerId: 'p1', missionNumber: 1, isConfirmed: true } as const;
    render(<ResistanceCloseEye game={afterMission({ playedPlotCards: [looked] })} onPeek={onPeek} />);

    expect(screen.queryByRole('option', { name: 'Bartek' })).toBeNull();
    await user.selectOptions(screen.getByLabelText('Whose mission card are you looking at'), 'p2');
    await user.click(screen.getByRole('button', { name: 'Look at the card' }));

    expect(onPeek).toHaveBeenCalledWith(4, 'p2');
  });

  it('still offers a card that another player already looked at', () => {
    const looked = { id: 8, type: 'KeepingCloseEye', holderPlayerId: 'p3', targetPlayerId: 'p1', missionNumber: 1, isConfirmed: true } as const;
    render(<ResistanceCloseEye game={afterMission({ playedPlotCards: [looked] })} onPeek={vi.fn()} />);

    expect(screen.getByRole('option', { name: 'Bartek' })).toBeInTheDocument();
  });

  it('shows the card that was seen and hides the picker outside the mission result', () => {
    const seen = render(<ResistanceCloseEye game={afterMission({ yourPlotCards: [], yourPeeks: [{ playerId: 'p2', card: 'Fail' }] })} onPeek={vi.fn()} />);
    expect(seen.getByText('Celina played: Fail')).toBeInTheDocument();
    seen.unmount();

    const early = render(<ResistanceCloseEye game={afterMission({ phase: 'PlayingMission' })} onPeek={vi.fn()} />);
    expect(early.container).toBeEmptyDOMElement();
  });

  it('no longer offers the picker once the window is over', () => {
    render(<ResistanceCloseEye game={afterMission({ phase: 'MissionResult' })} onPeek={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Look at the card' })).toBeNull();
  });
});

describe('who is asked in a plot card window', () => {
  const strong = { id: 5, type: 'StrongLeader', toDeal: false, inPlay: false } as const;
  const opinionMaker = { id: 6, type: 'OpinionMaker', toDeal: false, inPlay: true } as const;
  const toDeal = { id: 7, type: 'NoConfidence', toDeal: true, inPlay: false } as const;

  const view = (overrides: Partial<ResistanceGameDto>) =>
    render(
      <ResistancePlayerView
        game={game({ phase: 'LeaderWindow', yourRole: null, ...overrides })}
        onSubmitTeam={vi.fn()}
        onVote={vi.fn()}
        onDealPlotCards={vi.fn()}
        onPlayPlotCard={vi.fn()}
        onTakeResponsibility={vi.fn()}
        onTakeLead={vi.fn()}
        onPeekMissionCard={vi.fn()}
        onNoConfidence={vi.fn()}
        onPassLeaderWindow={vi.fn()}
        onConfirmPlotCard={vi.fn()}
        onExaminePlayer={vi.fn()}
        onConfirmInquisition={vi.fn()}
        onAssassinate={vi.fn()}
        onPlayMissionCard={vi.fn()}
        onContinue={vi.fn()}
      />,
    );

  it('shows the window to a player with a card in their hand', () => {
    view({ yourPlotCards: [strong] });

    expect(screen.getByRole('region', { name: 'Playing cards' })).toBeInTheDocument();
  });

  it.each([
    ['no card', []],
    ['only a face-up Opinion Maker', [opinionMaker]],
    ['only a card still to be dealt', [toDeal]],
  ])('does not show the window to a player with %s', (_name, yourPlotCards) => {
    view({ yourPlotCards });

    expect(screen.queryByRole('region', { name: 'Playing cards' })).toBeNull();
    expect(screen.queryByRole('button', { name: "I'm not playing a card" })).toBeNull();
  });

  it('does not ask a player without a card to confirm in the phase line, but asks the holder', () => {
    const asked = (yourPlotCards: ResistanceGameDto['yourPlotCards']) =>
      resistancePhaseDescription(game({ phase: 'LeaderWindow', yourPlotCards }), { canManage: false, isAdmin: false }, 2);

    expect(asked([strong])).toContain('Confirm that you are not playing a card');
    expect(asked([])).not.toContain('Confirm that you are not playing a card');
  });
});

describe('ResistanceWindowTimer', () => {
  it('counts down from what the server reported', () => {
    vi.useFakeTimers();
    try {
      render(<ResistanceWindowTimer secondsLeft={65} />);

      expect(screen.getByRole('timer')).toHaveTextContent('Time to decide: 1:05');

      act(() => {
        vi.advanceTimersByTime(5000);
      });

      expect(screen.getByRole('timer')).toHaveTextContent('Time to decide: 1:00');
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops at zero', () => {
    vi.useFakeTimers();
    try {
      render(<ResistanceWindowTimer secondsLeft={2} />);

      act(() => {
        vi.advanceTimersByTime(10_000);
      });

      expect(screen.getByRole('timer')).toHaveTextContent('Time to decide: 0:00');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows nothing outside a window or without a timeout', () => {
    const { container } = render(<ResistanceWindowTimer secondsLeft={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
