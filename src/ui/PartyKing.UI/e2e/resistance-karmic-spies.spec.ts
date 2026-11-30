import { spyNames, startResistanceGame } from './fixtures/resistance';
import { expect, test } from './fixtures/test';

test('with Karmic spy picking the game is dealt as usual, and the choice is locked once it starts', async ({ createSession, openAdmin, openGuest }) => {
  const session = await createSession();
  const setup = await startResistanceGame(session, { openAdmin, openGuest }, { karmicSpies: true });

  expect(await spyNames(setup)).toHaveLength(2);
  await expect(setup.admin.getByRole('button', { name: 'Game settings' })).toBeDisabled();
});
