import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ResistanceSummaryDto, ResistanceSummaryPlayerDto } from '@/service/endpoints/games/types';
import { ResistanceSummaryDialog } from './ResistanceSummaryDialog';
import { winRate } from './resistanceSummary';

const mocks = vi.hoisted(() => ({ summary: vi.fn() }));

vi.mock('@/service/endpoints/games/useResistanceSummary', () => ({ useResistanceSummary: mocks.summary }));

const player = (name: string, extra: Partial<ResistanceSummaryPlayerDto> = {}): ResistanceSummaryPlayerDto => ({
  playerId: name,
  name,
  isSeated: true,
  games: 0,
  asResistance: 0,
  asSpy: 0,
  endedAsResistance: 0,
  endedAsSpy: 0,
  winsAsResistance: 0,
  winsAsSpy: 0,
  switchedSides: 0,
  ...extra,
});

const summary = (
  players: ResistanceSummaryPlayerDto[],
  extra: Partial<ResistanceSummaryDto> = {},
): ResistanceSummaryDto => ({
  gamesPlayed: 4,
  resistanceWins: 3,
  spyWins: 1,
  players,
  ...extra,
});

const renderDialog = (onClose = vi.fn(), open = true) => {
  render(<ResistanceSummaryDialog sessionId="s1" open={open} onClose={onClose} />);

  return onClose;
};

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(`^${name}\\b`) });

describe('winRate', () => {
  it('is a whole percent of the games on that side', () => {
    expect(winRate(1, 3)).toBe('33%');
    expect(winRate(2, 3)).toBe('67%');
    expect(winRate(4, 4)).toBe('100%');
  });

  it('is a dash when the player never ended on that side', () => {
    expect(winRate(0, 0)).toBe('–');
  });
});

describe('ResistanceSummaryDialog', () => {
  beforeEach(() => {
    mocks.summary.mockReset();
    mocks.summary.mockReturnValue({ data: undefined, error: undefined });
  });

  it('only asks for the summary while it is open', () => {
    renderDialog(vi.fn(), false);

    expect(mocks.summary).toHaveBeenCalledWith('s1', false);
  });

  it('says it is loading until the first answer', () => {
    renderDialog();

    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('says so when the summary could not be loaded', () => {
    mocks.summary.mockReturnValue({ data: undefined, error: new Error('boom') });
    renderDialog();

    expect(screen.getByText('Could not load the summary.')).toBeInTheDocument();
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
  });

  it('says that no game was finished yet, with no table', () => {
    mocks.summary.mockReturnValue({
      data: summary([player('Ola')], { gamesPlayed: 0, resistanceWins: 0, spyWins: 0 }),
    });
    renderDialog();

    expect(screen.getByText(/No game has been finished in this lobby yet/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the totals and a row per player with the sides and the win rates', () => {
    mocks.summary.mockReturnValue({
      data: summary([
        player('Ola', {
          games: 4,
          asResistance: 3,
          asSpy: 1,
          endedAsResistance: 3,
          endedAsSpy: 1,
          winsAsResistance: 2,
          winsAsSpy: 1,
        }),
        player('Bartek', { games: 1, asResistance: 1, endedAsResistance: 1, winsAsResistance: 0 }),
      ]),
    });
    renderDialog();

    expect(screen.getByText('4 games finished: the resistance won 3, the spies won 1.')).toBeInTheDocument();
    expect(
      within(rowOf('Ola'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['4', '3', '1', '67%', '100%']);
    expect(
      within(rowOf('Bartek'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['1', '1', '0', '0%', '–']);
  });

  it('says "1 game" for a single game', () => {
    mocks.summary.mockReturnValue({
      data: summary([player('Ola', { games: 1 })], { gamesPlayed: 1, resistanceWins: 0, spyWins: 1 }),
    });
    renderDialog();

    expect(screen.getByText('1 game finished: the resistance won 0, the spies won 1.')).toBeInTheDocument();
  });

  it('shows the Switched column only once somebody switched sides', () => {
    mocks.summary.mockReturnValue({ data: summary([player('Ola', { games: 1, asResistance: 1 })]) });
    const { unmount } = render(<ResistanceSummaryDialog sessionId="s1" open onClose={vi.fn()} />);
    expect(screen.queryByRole('columnheader', { name: 'Switched' })).not.toBeInTheDocument();
    unmount();

    mocks.summary.mockReturnValue({
      data: summary([
        player('Ola', { games: 2, asResistance: 2, endedAsResistance: 1, endedAsSpy: 1, switchedSides: 1 }),
        player('Bartek'),
      ]),
    });
    renderDialog();

    expect(screen.getByRole('columnheader', { name: 'Switched' })).toBeInTheDocument();
    expect(within(rowOf('Ola')).getAllByRole('cell')[3]).toHaveTextContent('1');
    expect(within(rowOf('Bartek')).getAllByRole('cell')[3]).toHaveTextContent('–');
  });

  it('dims the players who left the lobby', () => {
    mocks.summary.mockReturnValue({ data: summary([player('Ola'), player('Kasia', { isSeated: false })]) });
    renderDialog();

    expect(rowOf('Kasia')).toHaveClass('text-slate-400');
    expect(rowOf('Ola')).not.toHaveClass('text-slate-400');
  });

  it('closes with the button', async () => {
    const onClose = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });
});
