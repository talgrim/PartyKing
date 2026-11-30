import { describe, expect, it } from 'vitest';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { formatCountdown, holdsHandCard, windowProgress } from './plotWindow';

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
