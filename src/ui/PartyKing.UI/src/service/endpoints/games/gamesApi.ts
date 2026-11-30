import { axios } from '@/service/request';
import {
  GameDto,
  GameSuggestionsDto,
  ResistanceAssassinOptions,
  ResistanceClaimableSeatDto,
  ResistanceGameDto,
  ResistanceLobbyDto,
  ResistanceSummaryDto,
  ResistanceMissionCardKind,
  ResistancePresenceDto,
  ResistanceReverserOptions,
  ResistanceGameMasterDto,
  ResistanceSpyPicking,
  RingoGameDto,
  RingoLobbyDto,
} from './types';

/** Development only (the multi-player Resistance page): acts as another dev persona than this tab's, see `devPersona`. */
const personaHeaders = (persona?: string) => (persona ? { 'X-Dev-Persona': persona } : undefined);

// The axios response interceptor unwraps `response.data`, so this resolves to the payload itself.
export const gamesApi = {
  /** Host or admin: the games available in the session; rejects with status 403 for guests. */
  getGames: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games`, { withCredentials: true }) as unknown as Promise<GameDto[]>,

  /** Host or admin: spicy "Never have I ever" statements; rejects with status 429 when asked too often. */
  getNeverHaveIEverSuggestions: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/never-have-i-ever/suggestions`, {
      withCredentials: true,
    }) as unknown as Promise<GameSuggestionsDto>,

  /** The session's Ringo game as host, admin or player; rejects with status 404 when there is none, 403 for anyone else. */
  getRingo: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/ringo`, { withCredentials: true }) as unknown as Promise<RingoGameDto>,

  /** Anyone in the session: whether the Ringo game is open to join and whether the caller did; 404 without a game. */
  getRingoLobby: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/ringo/lobby`, {
      withCredentials: true,
    }) as unknown as Promise<RingoLobbyDto>,

  /** Host or admin: opens the Ringo game to guests. */
  openRingo: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/ringo/open`, null, {
      withCredentials: true,
    }) as unknown as Promise<RingoGameDto>,

  /** The host or an admin starts the finished game over with the same players: roles are dealt again; 409 unless the game is over. */
  restartResistance: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/resistance/restart`, null, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Joins the open game as a player; rejects with 409 when the name is taken, 400 for a bad name. The host's name is taken from Spotify. */
  joinRingo: (sessionId: string, name: string) =>
    axios.post(
      `/sessions/${sessionId}/games/ringo/join`,
      { name },
      { withCredentials: true },
    ) as unknown as Promise<void>,

  /** Host or admin: removes a player. */
  kickRingoPlayer: (sessionId: string, playerId: string) =>
    axios.delete(`/sessions/${sessionId}/games/ringo/players/${playerId}`, {
      withCredentials: true,
    }) as unknown as Promise<RingoGameDto>,

  /** Host or admin: sets the turn order; rejects with 409 when the players changed meanwhile. */
  reorderRingoPlayers: (sessionId: string, playerIds: string[]) =>
    axios.put(
      `/sessions/${sessionId}/games/ringo/players/order`,
      { playerIds },
      { withCredentials: true },
    ) as unknown as Promise<RingoGameDto>,

  /** Host or admin: starts a Ringo game; rejects with status 409 when the session already has one. */
  startRingo: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/ringo`, null, {
      withCredentials: true,
    }) as unknown as Promise<RingoGameDto>,

  /** Flips a card (0-51), as host or admin any time and as a player on their turn; 409 while another card is pending. */
  flipRingoCard: (sessionId: string, cardId: number) =>
    axios.post(`/sessions/${sessionId}/games/ringo/cards/${cardId}/flip`, null, {
      withCredentials: true,
    }) as unknown as Promise<RingoGameDto>,

  /** Continues past the pending card, which then leaves the table, and passes the turn. Host, admin or the player on turn. */
  continueRingo: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/ringo/continue`, null, {
      withCredentials: true,
    }) as unknown as Promise<RingoGameDto>,

  /** Host or admin: new rules for a flipped ace, none of them among `previousRules`; rejects with status 429 when asked too often. */
  getRingoRuleSuggestions: (sessionId: string, previousRules: string[]) =>
    axios.post(
      `/sessions/${sessionId}/games/ringo/rule-suggestions`,
      { previousRules },
      { withCredentials: true },
    ) as unknown as Promise<GameSuggestionsDto>,

  /** Host or admin: ends the session's Ringo game. */
  endRingo: (sessionId: string) =>
    axios.delete(`/sessions/${sessionId}/games/ringo`, { withCredentials: true }) as unknown as Promise<void>,

  /** The session's Resistance lobby as host, admin or player (guests who unlocked the session observe once it is open); 404 when there is none or it is closed to them. */
  getResistance: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/resistance`, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Anyone in the session: whether the Resistance game is open to join and whether the caller did; 404 without a game. */
  getResistanceLobby: (sessionId: string, persona?: string) =>
    axios.get(`/sessions/${sessionId}/games/resistance/lobby`, {
      withCredentials: true,
      headers: personaHeaders(persona),
    }) as unknown as Promise<ResistanceLobbyDto>,

  /** Anyone in the session: the finished games of the Resistance lobby per player; 404 without a game. */
  getResistanceSummary: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/resistance/summary`, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceSummaryDto>,

  /** Host or admin: the players who have the Resistance page open right now (the TV view's start and refetch). */
  getResistancePresence: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/resistance/presence`, {
      withCredentials: true,
    }) as unknown as Promise<ResistancePresenceDto>,

  /** Anyone in the session: the seats of the started game a guest may take over (released and with nobody connected). */
  getResistanceClaimableSeats: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/resistance/claimable-seats`, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceClaimableSeatDto[]>,

  /** Takes over a released seat; 409 when it is not released (any more) or its player is connected. The cookie moves to this device. */
  claimResistanceSeat: (sessionId: string, playerId: string) =>
    axios.post(
      `/sessions/${sessionId}/games/resistance/claim`,
      { playerId },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<void>,

  /** Host or admin: releases the seat of an offline player for a guest to take over, or takes the release back; 409 for an online player. */
  setResistanceSeatReleased: (sessionId: string, playerId: string, released: boolean) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/players/${playerId}/release`,
      { released },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: creates the Resistance lobby; rejects with status 409 when the session already has one. */
  createResistance: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/resistance`, null, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: opens the Resistance game to guests. */
  openResistance: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/resistance/open`, null, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: starts the open game with at least 5 players (roles, first leader); 409 when it is closed, started or short of players. */
  startResistance: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/resistance/start`, null, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: replaces the game's rules with the server's current configuration; 409 once the game is open or started. */
  refreshResistanceRules: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/resistance/rules/refresh`, null, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: switches the plot cards add-on on or off; 409 once the game has started. */
  setResistancePlotCards: (sessionId: string, enabled: boolean) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/plot-cards`,
      { enabled },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The leader hands the drawn plot cards to the other players (one assignment per card to deal); 403 for anyone else, 409 outside the dealing phase, 400 for a wrong deal. */
  dealResistancePlotCards: (sessionId: string, assignments: { cardId: number; playerId: string }[]) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/cards/deal`,
      { assignments },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: switches the Inquisitor module on or off; 409 once the game has started. */
  setResistanceInquisitor: (sessionId: string, enabled: boolean) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/inquisitor`,
      { enabled },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: switches the Blind Spies variant on or off; 409 once the game has started. */
  setResistanceBlindSpies: (sessionId: string, enabled: boolean) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/blind-spies`,
      { enabled },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: sets how long the plot card windows wait for the players who hold a card (null takes the site-wide value, 0 never times out); 409 once the game has started, 400 out of range. */
  setResistancePlotWindowTimeout: (sessionId: string, seconds: number | null) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/plot-window-timeout`,
      { seconds },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: sets how the spies are picked when the game starts; 409 once the game has started. */
  setResistanceSpyPicking: (sessionId: string, spyPicking: ResistanceSpyPicking) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/spy-picking`,
      { spyPicking },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: switches the game master mode on or off; on, the caller runs the game in their own capacity and takes no seat. 409 once the game has started or while their seat is held. */
  setResistanceGameMaster: (sessionId: string, enabled: boolean) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/game-master`,
      { enabled },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The game master: chooses the spies. 403 for anyone else, 409 once the game has started, 400 for none or all of the players. */
  setResistanceSpies: (sessionId: string, playerIds: string[]) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/game-master/spies`,
      { playerIds },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The game master: the spies they chose, which no view of the game carries. 403 for anyone else, 404 without a game master. */
  getResistanceGameMaster: (sessionId: string) =>
    axios.get(`/sessions/${sessionId}/games/resistance/game-master`, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameMasterDto>,

  /** Host or admin: switches the Reverser module on or off and optionally chooses which sides get a Reverser and whether a spy Reverser knows the other spies (omitted keeps the choice); 409 once the game has started. */
  setResistanceReverser: (sessionId: string, enabled: boolean, options: ResistanceReverserOptions = {}) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/reverser`,
      { enabled, ...options },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: switches the Defector module on or off and optionally whether the two Defectors know each other (omitted keeps the choice); 409 once the game has started. */
  setResistanceDefector: (sessionId: string, enabled: boolean, knowEachOther?: boolean) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/defector`,
      { enabled, knowEachOther },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: switches the Assassin module on or off and, while it is on, its optional characters (omitted keeps the choice); 409 once the game has started or while the Defector, the Reverser or Blind Spies are on. */
  setResistanceAssassin: (sessionId: string, enabled: boolean, options: ResistanceAssassinOptions = {}) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/rules/assassin`,
      { enabled, ...options },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The Assassin names the player they take for the Commander, which ends the game. 403 for anyone else, 409 outside the Assassination, 400 for a player who can't be named. */
  assassinateResistancePlayer: (sessionId: string, targetPlayerId: string) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/assassin/target`,
      { targetPlayerId },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The Inquisitor token holder picks a player who never held it; the token passes to them. 403 for anyone else, 409 outside the Inquisition, 400 for a player who can't be examined. */
  examineResistancePlayer: (sessionId: string, targetPlayerId: string) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/inquisitor/examine`,
      { targetPlayerId },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The examiner confirms having seen the loyalty, which ends the Inquisition. 403 for anyone else, 409 before a player was picked. */
  confirmResistanceInquisition: (sessionId: string) =>
    axios.put(`/sessions/${sessionId}/games/resistance/inquisitor/confirm`, undefined, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** The holder plays an immediate plot card on a player (a neighbour for Overheard Conversation); 403 for anyone else, 409 outside the playing phase or once played, 400 for a wrong target. */
  playResistancePlotCard: (sessionId: string, cardId: number, targetPlayerId: string) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/cards/${cardId}/play`,
      { targetPlayerId },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The holder of Take Responsibility takes a card from a player; takeOpinionMaker is needed only when the target has a face-up Opinion Maker and cards in hand. 403 for anyone else, 409 while a team is voted on or once played, 400 for a bad target or a missing choice. */
  takeResistanceResponsibility: (
    sessionId: string,
    cardId: number,
    targetPlayerId: string,
    takeOpinionMaker: boolean | null,
  ) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/cards/${cardId}/take`,
      { targetPlayerId, takeOpinionMaker },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The holder of Strong Leader takes the lead in the leader window. 403 for anyone else, 409 outside the window or once played. */
  takeResistanceLead: (sessionId: string, cardId: number) =>
    axios.put(`/sessions/${sessionId}/games/resistance/cards/${cardId}/take-lead`, undefined, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** The holder of Keeping a Close Eye looks at a team member's mission card after the mission (until "Dalej"). 403 for anyone else, 409 outside that step or once played, 400 for your own card, a player off the team or a card already looked at. */
  peekResistanceMissionCard: (sessionId: string, cardId: number, targetPlayerId: string) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/cards/${cardId}/peek`,
      { targetPlayerId },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The holder of No Confidence cancels the approved team in the confidence window; it counts as a rejected team. 403 for anyone else, 409 outside the window or once played. */
  playResistanceNoConfidence: (sessionId: string, cardId: number) =>
    axios.put(`/sessions/${sessionId}/games/resistance/cards/${cardId}/no-confidence`, undefined, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** A player confirms in the leader or confidence window that they play no card; the last confirmation ends it. 403 for a non-player, 409 outside the window. */
  passResistanceLeaderWindow: (sessionId: string) =>
    axios.put(`/sessions/${sessionId}/games/resistance/leader-window/pass`, undefined, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** The player who saw the identity card confirms it; the last confirmation moves on to the team. 403 for anyone else, 409 when not played or confirmed already. */
  confirmResistancePlotCard: (sessionId: string, cardId: number) =>
    axios.put(`/sessions/${sessionId}/games/resistance/cards/${cardId}/confirm`, undefined, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** The mission leader submits the team (exactly `requiredTeamSize` distinct players), which locks it; 403 for anyone else, 409 once submitted, 400 for a wrong team. */
  selectResistanceTeam: (sessionId: string, playerIds: string[]) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/team`,
      { playerIds },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** A player votes on the submitted team and may change the vote until the last player has voted; 403 for non-players, 409 when no team is up for a vote. */
  voteResistanceTeam: (sessionId: string, approve: boolean) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/vote`,
      { approve },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** A team member plays a mission card (Success, Fail or Reverse); 403 unless on the team (a Resistance member can only succeed, only a Reverser reverses and a spy Reverser never fails), 409 when played already or no mission is on. */
  playResistanceMissionCard: (sessionId: string, card: ResistanceMissionCardKind) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/mission`,
      { card },
      {
        withCredentials: true,
      },
    ) as unknown as Promise<ResistanceGameDto>,

  /** The leader, the host or an admin moves on after a rejected team (next leader picks); 409 unless the team was rejected. */
  continueResistance: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/resistance/continue`, null, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Joins the open game as a player; 409 when the name is taken, the lobby is full or the game started, 400 for a bad name. An admin may omit the name ("admin"). */
  joinResistance: (sessionId: string, name: string, persona?: string) =>
    axios.post(
      `/sessions/${sessionId}/games/resistance/join`,
      { name },
      {
        withCredentials: true,
        headers: personaHeaders(persona),
      },
    ) as unknown as Promise<void>,

  /** Host or admin: removes a player. */
  kickResistancePlayer: (sessionId: string, playerId: string) =>
    axios.delete(`/sessions/${sessionId}/games/resistance/players/${playerId}`, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: sets the seat order; rejects with 409 when the players changed meanwhile. */
  reorderResistancePlayers: (sessionId: string, playerIds: string[]) =>
    axios.put(
      `/sessions/${sessionId}/games/resistance/players/order`,
      { playerIds },
      { withCredentials: true },
    ) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: drops the game being played and returns to the open lobby with the same players, rules and modules; 409 before the start. */
  abortResistance: (sessionId: string) =>
    axios.post(`/sessions/${sessionId}/games/resistance/abort`, null, {
      withCredentials: true,
    }) as unknown as Promise<ResistanceGameDto>,

  /** Host or admin: closes the lobby, deleting the session's Resistance game with its players. */
  endResistance: (sessionId: string) =>
    axios.delete(`/sessions/${sessionId}/games/resistance`, { withCredentials: true }) as unknown as Promise<void>,
};
