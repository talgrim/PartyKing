import { ResistanceGameDto } from '@/service/endpoints/games/types';

/**
 * Whether the viewer holds a plot card in their hand, which is what a confirmation window waits for. A card still to
 * be dealt is the leader's to hand out and a face-up Opinion Maker is already in play, so neither counts. Observers and
 * the TV tab get no cards, so for them it is false.
 */
export const holdsHandCard = (game: ResistanceGameDto): boolean =>
  game.yourPlotCards.some((card) => !card.toDeal && !card.inPlay);

/**
 * How far a confirmation window is: the holders of a card in a hand (the hand sizes are public) and how many of them
 * confirmed. The server counts everybody else as confirmed from the start, so they are left out here.
 */
export const windowProgress = (game: ResistanceGameDto): { passed: number; count: number } => {
  const holders = game.plotCardCounts.filter((entry) => entry.count > 0).map((entry) => entry.playerId);

  return {
    passed: holders.filter((id) => game.leaderWindowPassedPlayerIds.includes(id)).length,
    count: holders.length,
  };
};

/** Seconds as m:ss, for the countdown. */
export const formatCountdown = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);

  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Whether the viewer is a player in a confirmation window who holds a card and has not answered yet. */
export const awaitsYourConfirmation = (game: ResistanceGameDto): boolean =>
  game.yourPlayerId != null &&
  (game.phase === 'LeaderWindow' || game.phase === 'ConfidenceWindow' || game.phase === 'PeekWindow') &&
  holdsHandCard(game) &&
  !game.leaderWindowPassedPlayerIds.includes(game.yourPlayerId);

/**
 * Names the window the game is in, so one window is told to the player once however often the view is refetched. The
 * server opens a window at a new mission, after a rejected team (the count of rejected teams goes up, also when No
 * Confidence cancels an approval) or after the mission cards, and never twice at the same count in the same phase.
 */
export const plotWindowKey = (game: ResistanceGameDto): string =>
  `${game.missionNumber}:${game.rejectedTeams}:${game.phase}`;
