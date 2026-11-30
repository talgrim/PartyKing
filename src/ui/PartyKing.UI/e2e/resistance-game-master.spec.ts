import { API_URL } from './constants';
import { spyNames, startResistanceGame } from './fixtures/resistance';
import { expect, test } from './fixtures/test';

test('the admin runs the game as its game master: no seat, the chosen spies are dealt and nobody else reads them', async ({
  createSession,
  openAdmin,
  openGuest,
}) => {
  const session = await createSession();
  const setup = await startResistanceGame(session, { openAdmin, openGuest }, { gameMasterSpies: ['Celina'] });

  // One spy instead of the two the rules table gives for five players, and it is the one the game master chose
  expect(await spyNames(setup)).toEqual(['Celina']);

  // The game master plays no role and has no way in as a player
  await expect(setup.admin.getByRole('button', { name: 'Show your role' })).toBeHidden();
  await expect(setup.admin.getByRole('link', { name: 'Join as a player' })).toBeHidden();
  await expect(setup.admin.getByRole('button', { name: 'Game settings' })).toBeDisabled();

  // The chosen spies are read by the game master only
  const own = await setup.admin.request.get(`${API_URL}/sessions/${session.id}/games/resistance/game-master`);
  expect(own.ok()).toBeTruthy();
  expect(((await own.json()) as { spyPlayerIds: string[] }).spyPlayerIds).toHaveLength(1);
  for (const guest of setup.guests.values()) {
    const response = await guest.request.get(`${API_URL}/sessions/${session.id}/games/resistance/game-master`);
    expect(response.status()).toBe(403);
  }
});
