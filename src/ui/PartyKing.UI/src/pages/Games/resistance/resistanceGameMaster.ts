import { ResistanceGameDto, ResistanceGameMasterCapacity } from '@/service/endpoints/games/types';

type ViewerRole = { isHost: boolean; isAdmin: boolean };

/**
 * In which capacity the viewer would run a game: the session host as the host (also when they are an admin too, as on
 * the server), any other admin as an admin, a guest in none.
 */
export const viewerCapacity = ({ isHost, isAdmin }: ViewerRole): ResistanceGameMasterCapacity | null => {
  if (isHost) return 'Host';

  return isAdmin ? 'Admin' : null;
};

/** Whether the viewer runs this game: they are the game master and so do not take a seat. */
export const isGameMasterViewer = (game: Pick<ResistanceGameDto, 'gameMaster'> | undefined, role: ViewerRole): boolean =>
  game?.gameMaster != null && game.gameMaster === viewerCapacity(role);

/** The chosen spies cannot be saved: none of them, or every player. */
export type SpiesProblem = 'none' | 'all';

/** Why this many spies don't make a game among this many players, or null when they do (at least one spy and one non-spy). */
export const spiesProblem = (spyCount: number, playerCount: number): SpiesProblem | null => {
  if (spyCount < 1) return 'none';

  return spyCount >= playerCount ? 'all' : null;
};

/**
 * The missions (from 1) whose Fail cards the spies can never reach with this many spies, so they can never fail it: the
 * mission needs more Fail cards (two on the fourth mission with 7 or more players) than there are spies. Empty when
 * the spies can fail every mission. The rules come from the server's table for the player count (clamped to 5-10).
 */
export const unfailableMissions = (game: Pick<ResistanceGameDto, 'rules' | 'players'>, spyCount: number): number[] => {
  const counts = game.rules.playerCounts;
  const rules = counts.find((x) => x.playerCount === Math.min(Math.max(game.players.length, 5), 10));
  if (!rules) return [];

  return rules.requiredFails.flatMap((fails, index) => (fails > spyCount ? [index + 1] : []));
};
