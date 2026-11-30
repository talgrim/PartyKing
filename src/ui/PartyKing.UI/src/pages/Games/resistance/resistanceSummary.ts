/** The share of `games` that `wins` is, as a whole percent; a dash when the player never ended on that side. */
export const winRate = (wins: number, games: number): string =>
  games === 0 ? '–' : `${Math.round((wins / games) * 100)}%`;
