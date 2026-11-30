import { describe, expect, it } from 'vitest';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { awaitsYourConfirmation, formatCountdown, holdsHandCard, plotWindowKey, windowProgress } from './plotWindow';

const game = (overrides: Partial<ResistanceGameDto>): ResistanceGameDto =>
  ({ yourPlotCards: [], plotCardCounts: [], leaderWindowPassedPlayerIds: [], ...overrides }) as unknown as ResistanceGameDto;

describe('holdsHandCard', () => {
  it('is true for a card in the hand', () => {
    expect(holdsHandCard(game({ yourPlotCards: [{ id: 1, type: 'NoConfidence', toDeal: false, inPlay: false }] }))).toBe(true);
  });

  it.each([
    ['nothing', []],
    ['a face-up Opinion Maker', [{ id: 1, type: 'OpinionMaker', toDeal: false, inPlay: true }]],
    ['a card still to be dealt', [{ id: 1, type: 'NoConfidence', toDeal: true, inPlay: false }]],
  ] as const)('is false for %s', (_name, cards) => {
    expect(holdsHandCard(game({ yourPlotCards: [...cards] }))).toBe(false);
  });
});

describe('windowProgress', () => {
  it('counts only the holders of a card, whoever the server counts as confirmed', () => {
    const progress = windowProgress(
      game({
        plotCardCounts: [
          { playerId: 'a', count: 1 },
          { playerId: 'b', count: 0 },
          { playerId: 'c', count: 2 },
        ],
        leaderWindowPassedPlayerIds: ['a', 'b'],
      }),
    );

    expect(progress).toEqual({ passed: 1, count: 2 });
  });
});

describe('formatCountdown', () => {
  it.each([
    [0, '0:00'],
    [9, '0:09'],
    [60, '1:00'],
    [605, '10:05'],
  ])('writes %i seconds as %s', (seconds, text) => {
    expect(formatCountdown(seconds)).toBe(text);
  });
});

const HAND = [{ id: 1, type: 'NoConfidence', toDeal: false, inPlay: false }] as unknown as ResistanceGameDto['yourPlotCards'];

describe('awaitsYourConfirmation', () => {
  const waiting = { yourPlayerId: 'me', phase: 'LeaderWindow', yourPlotCards: HAND, leaderWindowPassedPlayerIds: [] } as unknown as Partial<ResistanceGameDto>;

  it('is true for a player with a card who has not confirmed in a window', () => {
    expect(awaitsYourConfirmation(game({ ...waiting }))).toBe(true);
  });

  it.each(['LeaderWindow', 'ConfidenceWindow', 'PeekWindow'] as const)('is true in the %s', (phase) => {
    expect(awaitsYourConfirmation(game({ ...waiting, phase } as Partial<ResistanceGameDto>))).toBe(true);
  });

  it.each([
    ['has confirmed', { leaderWindowPassedPlayerIds: ['me'] }],
    ['holds no card', { yourPlotCards: [] }],
    ['is an observer', { yourPlayerId: null }],
    ['is outside a window', { phase: 'SelectingTeam' }],
  ] as const)('is false for a player who %s', (_name, change) => {
    expect(awaitsYourConfirmation(game({ ...waiting, ...(change as unknown as Partial<ResistanceGameDto>) }))).toBe(false);
  });
});

describe('plotWindowKey', () => {
  const key = (missionNumber: number, rejectedTeams: number, phase: string) =>
    plotWindowKey(game({ missionNumber, rejectedTeams, phase } as Partial<ResistanceGameDto>));

  it('is the same for the same window however often the game is refetched', () => {
    expect(key(2, 0, 'LeaderWindow')).toBe(key(2, 0, 'LeaderWindow'));
  });

  it.each([
    ['the next mission', key(3, 0, 'LeaderWindow')],
    ['the leader window after a rejected team', key(2, 1, 'LeaderWindow')],
    ['the confidence window of the same mission', key(2, 0, 'ConfidenceWindow')],
    ['the peek window of the same mission', key(2, 0, 'PeekWindow')],
  ])('differs from %s', (_name, other) => {
    expect(key(2, 0, 'LeaderWindow')).not.toBe(other);
  });

  it('differs for the confidence window retaken after No Confidence cancelled the first', () => {
    expect(key(2, 0, 'ConfidenceWindow')).not.toBe(key(2, 1, 'ConfidenceWindow'));
  });
});
