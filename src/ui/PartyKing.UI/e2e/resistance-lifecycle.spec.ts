import { rejectTeams, startResistanceGame, viewOf, waitForPhase } from './fixtures/resistance';
import { expect, test } from './fixtures/test';

test('a finished game can be restarted with the same players and a fresh deal', async ({
  createSession,
  openAdmin,
  openGuest,
}) => {
  const session = await createSession();
  const setup = await startResistanceGame(session, { openAdmin, openGuest });
  const { admin, guests } = setup;

  // Only a finished game offers a restart
  await expect(admin.getByRole('button', { name: 'Restart game' })).toBeHidden();
  await rejectTeams(setup, 5);
  await waitForPhase(setup, 'GameOver');
  await admin.getByRole('button', { name: 'Restart game' }).click();

  // Back in the lobby: nobody was removed and the admin deals again
  await expect(admin.getByText('5/10 players')).toBeVisible();
  await expect(admin.getByRole('button', { name: 'Restart game' })).toBeHidden();
  const lobby = await viewOf([...guests.values()][0], session);
  expect(lobby.startedAt).toBeNull();
  expect(lobby.players).toHaveLength(5);

  await admin.getByRole('button', { name: 'Start game' }).click();
  const view = await waitForPhase(setup, 'SelectingTeam');
  expect(view.winner).toBeNull();
  expect(view.rejectedTeams).toBe(0);
  expect(view.missionResults).toHaveLength(0);
  for (const guest of guests.values()) {
    await expect(guest.getByRole('button', { name: 'Show your role' })).toBeVisible();
  }
});

test('ending the game keeps the lobby, and closing the lobby asks first and then sends everybody away', async ({
  createSession,
  openAdmin,
  openGuest,
}) => {
  const session = await createSession();
  const { admin, guests } = await startResistanceGame(session, { openAdmin, openGuest });

  // A game being played cannot be closed with its lobby
  await expect(admin.getByRole('button', { name: 'Close lobby' })).toBeHidden();
  await admin.getByRole('button', { name: 'End game' }).click();
  const endDialog = admin.getByRole('dialog', { name: 'End the game?' });
  await expect(endDialog).toBeVisible();

  // Cancelling keeps the game
  await endDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(endDialog).toBeHidden();
  await expect(admin.getByRole('status')).toBeVisible();

  // Ending it returns to the lobby, which stays for everybody
  await admin.getByRole('button', { name: 'End game' }).click();
  await endDialog.getByRole('button', { name: 'End game' }).click();
  await expect(admin.getByRole('button', { name: 'Start game' })).toBeVisible();
  await expect(admin).toHaveURL(new RegExp(`/s/${session.id}/games/resistance`));

  await admin.getByRole('button', { name: 'Close lobby' }).click();
  const closeDialog = admin.getByRole('dialog', { name: 'Close the lobby?' });
  await expect(closeDialog).toBeVisible();
  await closeDialog.getByRole('button', { name: 'Close lobby' }).click();

  await expect(admin).toHaveURL(`/s/${session.id}/games`);
  for (const guest of guests.values()) {
    await expect(guest).toHaveURL(new RegExp(`/s/${session.id}$`));
  }
  await admin.getByRole('button', { name: 'Create' }).click();
  await expect(admin.getByText('0/10 players')).toBeVisible();
});

test('the summary counts the games the lobby finished, and not one that was ended early', async ({
  createSession,
  openAdmin,
  openGuest,
}) => {
  const session = await createSession();
  const setup = await startResistanceGame(session, { openAdmin, openGuest });
  const { admin } = setup;
  const summary = admin.getByRole('dialog', { name: 'Summary of the games' });
  const openSummary = async () => {
    await admin.getByRole('button', { name: 'Summary of the games' }).click();
    await expect(summary).toBeVisible();
  };
  const closeSummary = async () => {
    await summary.getByRole('button', { name: 'Close' }).click();
    await expect(summary).toBeHidden();
  };

  // Nothing is finished yet, and a game that is ended early does not count
  await openSummary();
  await expect(summary.getByText(/No game has been finished in this lobby yet/)).toBeVisible();
  await closeSummary();
  await admin.getByRole('button', { name: 'End game' }).click();
  await admin.getByRole('dialog', { name: 'End the game?' }).getByRole('button', { name: 'End game' }).click();
  await admin.getByRole('button', { name: 'Start game' }).click();
  await waitForPhase(setup, 'SelectingTeam');

  // The first finished game
  await rejectTeams(setup, 5);
  await waitForPhase(setup, 'GameOver');
  await openSummary();
  await expect(summary.getByText('1 game finished: the resistance won 0, the spies won 1.')).toBeVisible();
  await closeSummary();

  // The second one, after a restart with the same players
  await admin.getByRole('button', { name: 'Restart game' }).click();
  await admin.getByRole('button', { name: 'Start game' }).click();
  await waitForPhase(setup, 'SelectingTeam');
  await rejectTeams(setup, 5);
  await waitForPhase(setup, 'GameOver');
  await openSummary();
  await expect(summary.getByText('2 games finished: the resistance won 0, the spies won 2.')).toBeVisible();

  // Every player was in both games and was dealt one side each time; two of the five were spies each time
  const rows = summary.locator('tbody tr');
  await expect(rows).toHaveCount(setup.guests.size);
  let spyDeals = 0;
  for (const row of await rows.all()) {
    const [games, asResistance, asSpy] = (await row.getByRole('cell').allTextContents()).map(Number);
    expect(games).toBe(2);
    expect(asResistance + asSpy).toBe(2);
    spyDeals += asSpy;
  }
  expect(spyDeals).toBe(4);
});
