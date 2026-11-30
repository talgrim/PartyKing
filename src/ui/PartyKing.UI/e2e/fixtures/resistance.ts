import { Page } from '@playwright/test';
import { API_URL } from '../constants';
import { CreatedSession, expect } from './test';

export const PLAYER_NAMES = [
  'Anna',
  'Bartek',
  'Celina',
  'Darek',
  'Ela',
  'Franek',
  'Grażyna',
  'Henryk',
  'Irena',
  'Janusz',
];

export type ResistanceGameSetup = {
  session: CreatedSession;
  admin: Page;
  /** The players' pages by name (each its own browser context). */
  guests: Map<string, Page>;
};

type Openers = {
  openAdmin: (session: CreatedSession) => Promise<Page>;
  openGuest: (session: CreatedSession) => Promise<Page>;
};

/** The optional characters of the Assassin module, as the checkboxes of the "Game settings" dialog call them. */
export type AssassinCharacter = 'Body Guard' | 'Deep Cover' | 'Blind Spy' | 'False Commander';

type StartOptions = {
  /** How many guests join before the admin starts the game (5 to 10). */
  players?: number;
  /** Turns the Plot cards add-on on before the start (it cannot be changed afterwards). */
  plotCards?: boolean;
  /** Turns the Inquisitor module on before the start. */
  inquisitor?: boolean;
  /** Turns the Blind Spies variant on before the start. */
  blindSpies?: boolean;
  /** Turns the Reverser module on before the start. */
  reverser?: boolean;
  /** Turns the Defector module on before the start. */
  defector?: boolean;
  /** Turns the Assassin module on before the start. */
  assassin?: boolean;
  /** Turns these optional characters of the Assassin module on too (this also turns the module on). */
  assassinCharacters?: AssassinCharacter[];
  /** Switches the spy picking of the lobby to Karmic before the start. */
  karmicSpies?: boolean;
  /** The admin runs the game as its game master and chooses these players (by name) as the spies before the start. */
  gameMasterSpies?: string[];
};

/** The admin creates and opens a Resistance game, the guests join it and the admin starts it. */
export async function startResistanceGame(
  session: CreatedSession,
  { openAdmin, openGuest }: Openers,
  { players = 5, plotCards = false, inquisitor = false, blindSpies = false, reverser = false, defector = false, assassin = false, assassinCharacters = [], karmicSpies = false, gameMasterSpies }: StartOptions = {},
): Promise<ResistanceGameSetup> {
  const admin = await openAdmin(session);
  await admin.goto(`/s/${session.id}/games`);
  await admin.getByRole('button', { name: 'Create' }).click();
  await admin.getByRole('button', { name: 'Open the game' }).click();

  // Opening a page (new context, loading the app, unlocking, loading the join page) is the slow part, so all of them
  // open at once; the joining itself stays one by one, because the seats are taken in the order of joining
  const names = PLAYER_NAMES.slice(0, players);
  const pages = await Promise.all(
    names.map(async () => {
      const guest = await openGuest(session);
      await guest.goto(`/s/${session.id}/games/resistance/join`);
      await expect(guest.getByLabel('Your name')).toBeVisible();
      return guest;
    }),
  );
  const guests = new Map<string, Page>();
  for (const [index, name] of names.entries()) {
    const guest = pages[index];
    await guest.getByLabel('Your name').fill(name);
    // The seat is taken when the server has answered, which is quicker than the admin's lobby noticing it
    await Promise.all([
      guest.waitForResponse((response) => response.url().endsWith('/games/resistance/join') && response.request().method() === 'POST'),
      guest.getByRole('button', { name: 'Join' }).click(),
    ]);
    guests.set(name, guest);
  }
  await expect(admin.getByText(`${names.length}/10 players`)).toBeVisible();

  if (karmicSpies) {
    await chooseKarmicSpies(admin);
  }
  if (gameMasterSpies) {
    await chooseSpiesAsGameMaster(admin, gameMasterSpies);
  }
  if (plotCards) {
    await enableModule(admin, 'Plot cards');
  }
  if (inquisitor) {
    await enableModule(admin, 'Inquisitor');
  }
  if (blindSpies) {
    await enableModule(admin, 'Blind Spies');
  }
  if (reverser) {
    await enableModule(admin, 'Reverser');
  }
  if (defector) {
    await enableModule(admin, 'Defectors');
  }
  if (assassin || assassinCharacters.length > 0) {
    await enableModule(admin, 'Assassin');
  }
  if (assassinCharacters.length > 0) {
    await enableAssassinCharacters(admin, assassinCharacters);
  }
  await admin.getByRole('button', { name: 'Start game' }).click();
  for (const guest of guests.values()) {
    await expect(guest.getByRole('button', { name: 'Show your role' })).toBeVisible();
  }
  return { session, admin, guests };
}

/** Chooses the Karmic spy picking in the "Game settings" dialog. It has to happen before the game starts. */
export async function chooseKarmicSpies(admin: Page): Promise<void> {
  await admin.getByRole('button', { name: 'Game settings' }).click();
  const dialog = admin.getByRole('dialog', { name: 'Game settings' });
  const select = dialog.getByRole('combobox', { name: 'How the spies are picked' });
  await select.selectOption({ label: 'Karmic (a bit more likely after a long time as the Resistance)' });
  // Controlled by the server state, so it only changes after the round trip
  await expect(select).toHaveValue('Karmic');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
}

/** The admin runs the game instead of playing it and ticks these players as the spies in the "Game settings" dialog. It has to happen before the game starts. */
export async function chooseSpiesAsGameMaster(admin: Page, spies: string[]): Promise<void> {
  await admin.getByRole('button', { name: 'Game settings' }).click();
  const dialog = admin.getByRole('dialog', { name: 'Game settings' });
  const toggle = dialog.getByRole('checkbox', { name: "I run this game and don't play" });
  // Controlled by the server state, so it only ticks after the round trip
  await toggle.click();
  await expect(toggle).toBeChecked();
  for (const name of spies) {
    const player = dialog.getByRole('checkbox', { name, exact: true });
    await player.click();
    await expect(player).toBeChecked();
  }
  await expect(dialog.getByText(`Chosen: ${spies.length}`)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
}

/** Turns an add-on on in the "Game settings" dialog. It has to happen before the game starts. */
export async function enableModule(admin: Page, module: 'Plot cards' | 'Inquisitor' | 'Blind Spies' | 'Reverser' | 'Defectors' | 'Assassin'): Promise<void> {
  await admin.getByRole('button', { name: 'Game settings' }).click();
  const dialog = admin.getByRole('dialog', { name: 'Game settings' });
  const checkbox = dialog.getByRole('checkbox', { name: `Enable ${module}` });
  // Controlled by the server state, so it only ticks after the round trip (`check()` would not wait for that)
  await checkbox.click();
  await expect(checkbox).toBeChecked();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
}

/** Turns optional characters of the Assassin module on in the "Game settings" dialog (the module itself has to be on). */
export async function enableAssassinCharacters(admin: Page, characters: AssassinCharacter[]): Promise<void> {
  await admin.getByRole('button', { name: 'Game settings' }).click();
  const dialog = admin.getByRole('dialog', { name: 'Game settings' });
  for (const character of characters) {
    const checkbox = dialog.getByRole('checkbox', { name: character, exact: true });
    await checkbox.click();
    await expect(checkbox).toBeChecked();
  }
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
}

// ---------------------------------------------------------------------------------------------------------------------
// What a player may know, read from the API with that player's own cookies
//
// Roles and the first leader are random, so the helpers need to know who is who. The game endpoint answers with the
// view of the caller, so asking it through a player's browser context gives exactly what that player's screen is built
// from (and, for the hidden-information specs, what it must not contain). It is only used to find who has to act: the
// acting itself always goes through the UI.
// ---------------------------------------------------------------------------------------------------------------------

type Phase =
  | 'SelectingTeam'
  | 'Voting'
  | 'VoteResult'
  | 'GameOver'
  | 'PlayingMission'
  | 'MissionResult'
  | 'DealingCards'
  | 'ResolvingCards'
  | 'LeaderWindow'
  | 'ConfidenceWindow'
  | 'PeekWindow'
  | 'Inquisition'
  | 'Assassination';

type Role = 'Resistance' | 'Spy';

export type PlotCardType =
  | 'OverheardConversation'
  | 'OpinionMaker'
  | 'EstablishConfidence'
  | 'OpenUp'
  | 'NoConfidence'
  | 'KeepingCloseEye'
  | 'StrongLeader'
  | 'InTheSpotlight'
  | 'TakeResponsibility';

/** What the cards are called on screen. */
export const PLOT_CARD_NAMES: Record<PlotCardType, string> = {
  OverheardConversation: 'Overheard Conversation',
  OpinionMaker: 'Opinion Maker',
  EstablishConfidence: 'Establish Confidence',
  OpenUp: 'Open Up',
  NoConfidence: 'No Confidence',
  KeepingCloseEye: 'Keeping a Close Eye on You',
  StrongLeader: 'Strong Leader',
  InTheSpotlight: 'In the Spotlight',
  TakeResponsibility: 'Take Responsibility',
};

/** The part of `ResistanceGameDto` the specs look at. */
export type ResistanceView = {
  phase: Phase | null;
  startedAt: string | null;
  players: { id: string; name: string }[];
  yourPlayerId: string | null;
  leaderPlayerId: string | null;
  yourRole: Role | null;
  /** Reverser, Defector and Assassin modules: this player's own character; null when all are off. */
  yourCharacter: 'Standard' | 'Reverser' | 'Defector' | 'Commander' | 'Assassin' | 'BodyGuard' | 'DeepCover' | 'BlindSpy' | 'FalseCommander' | null;
  /** Defector module: the switch cards flipped so far (public), true for Change Allegiance. */
  defectorFlips: boolean[];
  fellowSpies: string[] | null;
  /** Assassin module: the Body Guard's possible Commanders; null for everybody else. */
  yourCommanderCandidates: string[] | null;
  missionNumber: number;
  requiredTeamSize: number | null;
  requiredFails: number | null;
  teamPlayerIds: string[];
  rejectedTeams: number;
  winner: Role | null;
  votedPlayerIds: string[];
  yourVote: boolean | null;
  votes: { playerId: string; approve: boolean }[] | null;
  revealedRoles: { playerId: string; role: Role; character: 'Standard' | 'Reverser' | 'Defector' | 'Commander' | 'Assassin' | 'BodyGuard' | 'DeepCover' | 'BlindSpy' | 'FalseCommander' }[] | null;
  missionResults: { missionNumber: number; succeeded: boolean; failCount: number; reverseCount: number }[];
  /** The cards this player holds (the leader's `toDeal` ones are drawn and still have to be dealt). */
  yourPlotCards: { id: number; type: PlotCardType; toDeal: boolean; inPlay: boolean }[];
  /** Public: how many cards each player holds (an Opinion Maker in play is not counted). */
  plotCardCounts: { playerId: string; count: number }[];
  opinionMakerPlayerIds: string[];
  playedPlotCards: { id: number; type: PlotCardType; holderPlayerId: string; targetPlayerId: string | null }[];
  leaderWindowPassedPlayerIds: string[];
  inquisitorPlayerId: string | null;
  pastInquisitorPlayerIds: string[];
  inquisitionExaminerPlayerId: string | null;
  inquisitionExaminedPlayerId: string | null;
  /** The loyalty the examiner saw, private to them until they confirm. */
  yourInquisition: { playerId: string; role: Role } | null;
  /** Assassin module: the player the Assassin named, public once the game is over. */
  assassinationTargetPlayerId: string | null;
};

/** The game as this player's page sees it. */
export async function viewOf(page: Page, session: CreatedSession): Promise<ResistanceView> {
  const response = await page.request.get(`${API_URL}/sessions/${session.id}/games/resistance`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as ResistanceView;
}

/** The game as one of the players sees it. */
export const viewOfPlayer = (setup: ResistanceGameSetup, name: string) =>
  viewOf(setup.guests.get(name)!, setup.session);

export const nameOf = (view: ResistanceView, id: string) => view.players.find((player) => player.id === id)!.name;

/** Waits until the game is in `phase` (it may still be on its way after the last click) and returns the view. */
export async function waitForPhase(setup: ResistanceGameSetup, phase: Phase): Promise<ResistanceView> {
  const [, page] = [...setup.guests][0];
  let view!: ResistanceView;
  await expect
    .poll(async () => {
      view = await viewOf(page, setup.session);
      return view.phase;
    })
    .toBe(phase);
  return view;
}

/** Waits for the next team selection and returns who leads it. */
export async function waitForLeader(setup: ResistanceGameSetup): Promise<[string, Page]> {
  const view = await waitForPhase(setup, 'SelectingTeam');
  const name = nameOf(view, view.leaderPlayerId!);
  return [name, setup.guests.get(name)!];
}

/** The names of the spies (every player is asked, so a wrong view of one of them would show). */
export async function spyNames(setup: ResistanceGameSetup): Promise<string[]> {
  const spies: string[] = [];
  for (const name of setup.guests.keys()) {
    if ((await viewOfPlayer(setup, name)).yourRole === 'Spy') {
      spies.push(name);
    }
  }
  return spies;
}

// ---------------------------------------------------------------------------------------------------------------------
// Playing a round through the UI
// ---------------------------------------------------------------------------------------------------------------------

/** The leader taps the given players in the team picker and submits the team. */
export async function submitTeam(leader: Page, names: string[]): Promise<void> {
  const picker = leader.getByRole('group', { name: 'Pick the team' });
  for (const name of names) {
    // The checkbox itself is visually hidden under a tick; the label text is what a person taps
    await picker.getByText(name, { exact: true }).click();
    await expect(picker.getByRole('checkbox', { name, exact: true })).toBeChecked();
  }
  await leader.getByRole('button', { name: 'Submit the team for a vote' }).click();
}

export const vote = (page: Page, choice: 'Approve' | 'Reject') =>
  page.getByRole('region', { name: 'Voting' }).getByRole('button', { name: choice }).click();

/**
 * Every player casts the same vote. An Opinion Maker has to vote first, so they go one by one before everybody else,
 * who vote at once.
 */
export async function voteAll(setup: ResistanceGameSetup, choice: 'Approve' | 'Reject'): Promise<void> {
  const [, page] = [...setup.guests][0];
  const view = await viewOf(page, setup.session);
  const makers = view.opinionMakerPlayerIds.map((id) => nameOf(view, id));
  for (const name of makers) {
    await vote(setup.guests.get(name)!, choice);
  }
  const others = [...setup.guests].filter(([name]) => !makers.includes(name));
  await Promise.all(others.map(([, guest]) => vote(guest, choice)));
}

/** The leader of a finished mission starts the next one. */
export async function continueMission(leader: Page): Promise<void> {
  const next = leader.getByRole('button', { name: 'Next', exact: true });
  await expect(next).toBeVisible();
  await next.click();
  await expect(next).toBeHidden();
}

/** The approved team plays its cards: the `failers` play Fail, the rest Success. */
export async function playMissionCards(setup: ResistanceGameSetup, team: string[], failers: string[]): Promise<void> {
  await Promise.all(
    team.map((name) => {
      const mission = setup.guests.get(name)!.getByRole('region', { name: 'Mission' });
      // The panel goes away with the last card (it resolves the mission), so only the clicks are made here
      return mission.getByRole('button', { name: failers.includes(name) ? 'Fail' : 'Success' }).click();
    }),
  );
}

/**
 * The team a leader should pick for a mission to end as `outcome`: a failed mission needs the required number of spies
 * on it (or `fails`), a successful one has none. Also returns the leader's page and the spies who play Fail.
 */
export async function pickTeam(setup: ResistanceGameSetup, outcome: 'success' | 'fail', fails?: number) {
  const [, leader] = await waitForLeader(setup);
  const view = await viewOf(leader, setup.session);
  const spies = await spyNames(setup);
  const resistance = [...setup.guests.keys()].filter((name) => !spies.includes(name));

  const failers = outcome === 'fail' ? spies.slice(0, fails ?? view.requiredFails!) : [];
  const team = [...failers, ...resistance].slice(0, view.requiredTeamSize!);
  return { leader, team, failers };
}

/**
 * Plays one whole mission: the leader picks a team that gets the outcome (see `pickTeam`), everybody approves and the
 * team plays its cards. The leader then continues unless that was the last mission. Returns the view once the mission
 * is resolved. It does not know the windows; see `playMissionThroughWindows`.
 */
export async function playMission(
  setup: ResistanceGameSetup,
  outcome: 'success' | 'fail',
  fails?: number,
): Promise<ResistanceView> {
  const { leader, team, failers } = await pickTeam(setup, outcome, fails);
  await submitTeam(leader, team);
  await voteAll(setup, 'Approve');
  await playMissionCards(setup, team, failers);

  await expect.poll(async () => (await viewOf(leader, setup.session)).phase).toMatch(/MissionResult|GameOver|Assassination/);
  const resolved = await viewOf(leader, setup.session);
  if (resolved.phase === 'MissionResult') {
    await continueMission(leader);
  }
  return resolved;
}

/**
 * Like `playMission` for a mission in which a playable card is in a hand: the Confidence window after the approved
 * vote and the Peek window after the last mission card are opened, and everybody passes both. The window that opens at
 * the start of the next mission is the caller's (`passWindow` after `waitForPhase(setup, 'LeaderWindow')`).
 */
export async function playMissionThroughWindows(
  setup: ResistanceGameSetup,
  outcome: 'success' | 'fail',
): Promise<void> {
  const { leader, team, failers } = await pickTeam(setup, outcome);
  await submitTeam(leader, team);
  await voteAll(setup, 'Approve');
  await waitForPhase(setup, 'ConfidenceWindow');
  await passWindow(setup);
  await waitForPhase(setup, 'PlayingMission');
  await playMissionCards(setup, team, failers);
  await waitForPhase(setup, 'PeekWindow');
  await passWindow(setup);
  await waitForPhase(setup, 'MissionResult');
  await continueMission(leader);
}

/** Every player but the leader keeps turning teams down until the game is lost. */
export async function rejectTeams(setup: ResistanceGameSetup, count: number): Promise<void> {
  for (let rejected = 0; rejected < count; rejected++) {
    const [leaderName, leader] = await waitForLeader(setup);
    const view = await viewOf(leader, setup.session);
    const others = [...setup.guests.keys()].filter((name) => name !== leaderName);
    await submitTeam(leader, others.slice(0, view.requiredTeamSize!));
    await voteAll(setup, 'Reject');
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Plot cards
//
// The e2e API is seeded (`Resistance__Seed`), so the same number of players gets the same cards in the same order. The
// specs still ask the leader's view what was drawn and fail loudly when it is not what they were written for, instead
// of hard-coding who holds what.
// ---------------------------------------------------------------------------------------------------------------------

/** Waits for the leader to have to deal the drawn cards and returns who the leader is and what was drawn. */
export async function waitForDealing(
  setup: ResistanceGameSetup,
): Promise<{ name: string; page: Page; drawn: PlotCardType[] }> {
  const view = await waitForPhase(setup, 'DealingCards');
  const name = nameOf(view, view.leaderPlayerId!);
  const page = setup.guests.get(name)!;
  const mine = await viewOf(page, setup.session);
  return { name, page, drawn: mine.yourPlotCards.filter((card) => card.toDeal).map((card) => card.type) };
}

/**
 * The leader gives each drawn card to a player (card type to the name of the receiver) and deals them. A type that was
 * drawn twice takes one name for each copy.
 */
export async function dealPlotCards(
  leader: Page,
  gifts: Partial<Record<PlotCardType, string | string[]>>,
): Promise<void> {
  const dealer = leader.getByRole('region', { name: 'Deal the Plot cards' });
  for (const [type, receivers] of Object.entries(gifts) as [PlotCardType, string | string[]][]) {
    const pickers = dealer.getByLabel(`Who gets the “${PLOT_CARD_NAMES[type]}” card`);
    for (const [index, receiver] of [receivers].flat().entries()) {
      await pickers.nth(index).selectOption({ label: receiver });
    }
  }
  await dealer.getByRole('button', { name: 'Deal the cards' }).click();
  await expect(dealer).toBeHidden();
}

/** The holder of an immediate card (Overheard Conversation, Establish Confidence, Open Up) plays it on `targetName`. */
export async function playImmediateCard(holder: Page, type: PlotCardType, targetName: string): Promise<void> {
  const region = holder.getByRole('region', { name: 'Immediate cards' });
  await region.getByLabel(`Who do you play the “${PLOT_CARD_NAMES[type]}” card on`).selectOption({ label: targetName });
  await region.getByRole('button', { name: 'Play the card' }).click();
}

/** The viewer of an identity card reads who it belongs to and which role it shows, then confirms having seen it. */
export async function confirmIdentityCard(viewer: Page): Promise<{ name: string; role: Role }> {
  const region = viewer.getByRole('region', { name: 'Immediate cards' });
  const identity = region.getByText(/Identity card of .+: (Spy|Resistance)\./);
  await expect(identity).toBeVisible();
  const [, name, role] = (await identity.innerText()).match(/Identity card of (.+): (Spy|Resistance)\./)!;
  await region.getByRole('button', { name: "I've seen it" }).click();
  return { name, role: role as Role };
}

/** The holder of Take Responsibility takes a card from `targetName`. */
export async function takeResponsibility(holder: Page, targetName: string): Promise<void> {
  const section = holder.getByRole('region', { name: 'Take Responsibility', exact: true });
  await section.getByLabel('Which player do you take a card from').selectOption({ label: targetName });
  await section.getByRole('button', { name: 'Take the card' }).click();
  await expect(section).toBeHidden();
}

/**
 * Every player who holds a card in a hand confirms in the open Leader, Confidence or Peek window that they play none (the
 * others are counted as confirmed from the start and are not offered the button). The window closes with the last
 * confirmation, so the caller waits for the phase that follows.
 */
export async function passWindow(setup: ResistanceGameSetup): Promise<void> {
  const holders: Page[] = [];
  for (const page of setup.guests.values()) {
    const view = await viewOf(page, setup.session);
    if (view.yourPlotCards.some((card) => !card.toDeal && !card.inPlay)) {
      holders.push(page);
    }
  }
  expect(holders.length).toBeGreaterThan(0);

  await Promise.all(
    holders.map((page) =>
      page
        .getByRole('region', { name: 'Playing cards' })
        .getByRole('button', { name: "I'm not playing a card" })
        .click(),
    ),
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Inquisitor
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Plays a mission up to the Inquisition (the module is on and the mission is the 2nd to 4th): the team is picked and
 * approved, its cards are played, and the game waits for the holder of the token. Returns the leader's page.
 */
export async function playMissionToInquisition(
  setup: ResistanceGameSetup,
  outcome: 'success' | 'fail',
): Promise<Page> {
  const { leader, team, failers } = await pickTeam(setup, outcome);
  await submitTeam(leader, team);
  await voteAll(setup, 'Approve');
  await playMissionCards(setup, team, failers);
  await waitForPhase(setup, 'Inquisition');
  return leader;
}

/** The names the token holder may pick, as the picker lists them. */
export async function examineOptions(holder: Page): Promise<string[]> {
  const region = holder.getByRole('region', { name: 'Inquisitor' });
  // The panel appears after the page fetched its view; reading the options before that would see none
  await expect(region.getByLabel('Player to examine')).toBeVisible();
  const options = region.getByLabel('Player to examine').locator('option');
  return (await options.allInnerTexts()).filter((text) => text !== 'Pick a player');
}

/** The holder examines `targetName` and reads the loyalty they are shown. */
export async function examinePlayer(holder: Page, targetName: string): Promise<{ name: string; role: Role }> {
  const region = holder.getByRole('region', { name: 'Inquisitor' });
  await region.getByLabel('Player to examine').selectOption({ label: targetName });
  await region.getByRole('button', { name: 'Examine' }).click();
  const result = region.getByText(/.+ is (Spy|Resistance)\./);
  await expect(result).toBeVisible();
  const [, name, role] = (await result.innerText()).match(/(.+) is (Spy|Resistance)\./)!;
  return { name, role: role as Role };
}

/** The examiner confirms having seen the loyalty, which ends the Inquisition. */
export async function confirmInquisition(holder: Page): Promise<void> {
  const region = holder.getByRole('region', { name: 'Inquisitor' });
  await region.getByRole('button', { name: "I've seen it" }).click();
  await expect(region).toBeHidden();
}
