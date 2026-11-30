import { ResistanceGameDto } from '@/service/endpoints/games/types';
import { isGameMasterViewer, spiesProblem, unfailableMissions, viewerCapacity } from './resistanceGameMaster';

const guest = { isHost: false, isAdmin: false };
const host = { isHost: true, isAdmin: false };
const admin = { isHost: false, isAdmin: true };
const hostWhoIsAnAdmin = { isHost: true, isAdmin: true };

const gameOf = (playerCount: number) =>
  ({
    players: Array.from({ length: playerCount }, (_, i) => ({ id: `p${i}`, name: `P${i}` })),
    rules: {
      playerCounts: [5, 6, 7, 8, 9, 10].map((count) => ({
        playerCount: count,
        spies: Math.ceil(count / 3),
        teamSizes: [2, 3, 2, 3, 3],
        requiredFails: [1, 1, 1, count >= 7 ? 2 : 1, 1],
      })),
    },
  }) as unknown as ResistanceGameDto;

describe('viewerCapacity', () => {
  it('is the host for the host, also when they are an admin too', () => {
    expect(viewerCapacity(host)).toBe('Host');
    expect(viewerCapacity(hostWhoIsAnAdmin)).toBe('Host');
  });

  it('is admin for any other admin, and none for a guest', () => {
    expect(viewerCapacity(admin)).toBe('Admin');
    expect(viewerCapacity(guest)).toBeNull();
  });
});

describe('isGameMasterViewer', () => {
  it('is true only for the capacity that runs the game', () => {
    expect(isGameMasterViewer({ gameMaster: 'Host' }, host)).toBe(true);
    expect(isGameMasterViewer({ gameMaster: 'Host' }, admin)).toBe(false);
    expect(isGameMasterViewer({ gameMaster: 'Admin' }, admin)).toBe(true);
    expect(isGameMasterViewer({ gameMaster: 'Admin' }, host)).toBe(false);
  });

  it('is false for a guest, for a game nobody runs and before the game is known', () => {
    expect(isGameMasterViewer({ gameMaster: 'Host' }, guest)).toBe(false);
    expect(isGameMasterViewer({ gameMaster: null }, host)).toBe(false);
    expect(isGameMasterViewer(undefined, host)).toBe(false);
  });
});

describe('spiesProblem', () => {
  it('needs at least one spy and at least one player who is not one', () => {
    expect(spiesProblem(0, 5)).toBe('none');
    expect(spiesProblem(5, 5)).toBe('all');
    expect(spiesProblem(1, 5)).toBeNull();
    expect(spiesProblem(4, 5)).toBeNull();
  });
});

describe('unfailableMissions', () => {
  it('lists the missions that need more Fail cards than there are spies', () => {
    expect(unfailableMissions(gameOf(7), 1)).toEqual([4]);
  });

  it('is empty when the spies can fail every mission', () => {
    expect(unfailableMissions(gameOf(7), 2)).toEqual([]);
    expect(unfailableMissions(gameOf(5), 1)).toEqual([]);
  });

  it('reads the rules of the nearest player count', () => {
    expect(unfailableMissions(gameOf(3), 1)).toEqual([]);
    expect(unfailableMissions(gameOf(12), 1)).toEqual([4]);
  });
});
