import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { usePlotWindowAlert } from './usePlotWindowAlert';

const HAND = [{ id: 1, type: 'NoConfidence', toDeal: false, inPlay: false }];

const game = (overrides: Partial<ResistanceGameDto> = {}): ResistanceGameDto =>
  ({
    yourPlayerId: 'me',
    phase: 'LeaderWindow',
    missionNumber: 1,
    rejectedTeams: 0,
    yourPlotCards: HAND,
    plotCardCounts: [],
    leaderWindowPassedPlayerIds: [],
    ...overrides,
  }) as unknown as ResistanceGameDto;

describe('usePlotWindowAlert', () => {
  const vibrateSpy = vi.fn(() => true);

  beforeEach(() => {
    vibrateSpy.mockClear();
    Object.defineProperty(navigator, 'vibrate', { value: vibrateSpy, configurable: true, writable: true });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'vibrate');
    vi.restoreAllMocks();
  });

  it('vibrates when a window opens for a player who holds a card', () => {
    renderHook(() => usePlotWindowAlert(game(), true));

    expect(vibrateSpy).toHaveBeenCalledTimes(1);
  });

  it('vibrates once for a window however often the game is refetched', () => {
    const { rerender } = renderHook(({ g }) => usePlotWindowAlert(g, true), { initialProps: { g: game() } });

    rerender({ g: game() });
    rerender({ g: game({ plotWindowSecondsLeft: 20 }) });

    expect(vibrateSpy).toHaveBeenCalledTimes(1);
  });

  it('vibrates again for the next window', () => {
    const { rerender } = renderHook(({ g }) => usePlotWindowAlert(g, true), { initialProps: { g: game() } });

    rerender({ g: game({ phase: 'ConfidenceWindow' }) });
    rerender({ g: game({ phase: 'ConfidenceWindow', rejectedTeams: 1 }) });

    expect(vibrateSpy).toHaveBeenCalledTimes(3);
  });

  it('vibrates again for the same window key in a later game, once no window waited in between', () => {
    const { rerender } = renderHook(({ g }) => usePlotWindowAlert(g, true), { initialProps: { g: game() } });

    rerender({ g: game({ phase: 'GameOver' }) });
    rerender({ g: game() });

    expect(vibrateSpy).toHaveBeenCalledTimes(2);
  });

  it('does not vibrate once the player confirmed, held no card or was not asked', () => {
    renderHook(() => usePlotWindowAlert(game({ leaderWindowPassedPlayerIds: ['me'] }), true));
    renderHook(() => usePlotWindowAlert(game({ yourPlotCards: [] }), true));
    renderHook(() => usePlotWindowAlert(game({ phase: 'SelectingTeam' }), true));
    renderHook(() => usePlotWindowAlert(undefined, true));

    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('does not vibrate when the player turned it off, and does not make up for it when turned on mid-window', () => {
    const { rerender } = renderHook(({ on }) => usePlotWindowAlert(game(), on), { initialProps: { on: false } });

    rerender({ on: true });

    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('does nothing on a device that cannot vibrate', () => {
    Reflect.deleteProperty(navigator, 'vibrate');

    expect(() => renderHook(() => usePlotWindowAlert(game(), true))).not.toThrow();
  });

  it('does not vibrate a page that is hidden', () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    renderHook(() => usePlotWindowAlert(game(), true));

    expect(vibrateSpy).not.toHaveBeenCalled();
  });
});
