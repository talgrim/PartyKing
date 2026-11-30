# Resistance gamemaster mode: the host or an admin runs a custom game instead of playing

Status: **implemented** on `feat/resistance-gamemaster` (2026-11-30), not committed or merged yet. The "Decisions" section is what was agreed in the analysis interview, "Assumptions to confirm" is what the analysis added on top; "As built" at the end lists where the code differs from the design below. The behaviour is documented in `games/resistance-implementation.md` ("Game master mode").

## Goal

A host or an admin can take the **gamemaster** role of a Resistance game: they do not take a seat, and instead define a
custom game. For now the only thing they define is **who the spies are**, picked by hand from the seated players, in
any number from 1 to n-1. The rest of the game (teams, votes, missions, modules) plays as today.

The mode is built so that later custom setup (missions, characters, ...) is added to the same setup object, not to
`ResistanceSpyPicking`.

## Decisions

- **Model:** a separate game mode with its own setup value object. `ResistanceSpyPicking` (`Default`, `Karmic`) stays as it is.
- **View:** the gamemaster sees nothing extra during the game (the normal TV board, as a manager who does not play does today). They see and edit their choice only in the game settings, before the start.
- **Seat:** only the gamemaster is barred from taking a seat. If the admin is the gamemaster the host may join, and the other way round.
- **Spy count:** any number from 1 to n-1, not the `PlayerCounts` table value. Team sizes and the required fails stay table-driven by the player count.
- **Karmic counters:** a gamemaster game does not update `GamesSinceSpy`.
- **Modules:** all stay available. They deal their characters at random within the chosen sides.
- **Restart:** the mode stays on, the chosen spies are cleared. Kicking a chosen player drops that id from the choice.

## Assumptions to confirm (the analysis added these)

- **A1. The gamemaster is a capacity, not an account.** `SessionCaller` is `(ProfileId, IsAdmin)`: `ProfileId` is the host's Spotify profile and an admin is an account of the identity service that the caller does not carry. A seated admin is stored with `IsAdminSeat` and no `ProfileId`. So "whoever enables the mode" is recorded as a `ResistanceGameMasterCapacity { Host, Admin }`: `Host` when the enabler is the session host (also when they are an admin too), otherwise `Admin`. `Host` bars the seat with a `ProfileId` (the host's), `Admin` bars the seats with `IsAdminSeat` and no `ProfileId`. With several admins they are all barred. The alternative is to add an account id to `SessionCaller`, which touches every session endpoint; not recommended for this feature.
- **A2. Any manager may switch the mode on or off,** and switching it on as the other capacity takes the role over (the spies are cleared). Enabling is refused while a seat of the capacity exists, so nobody is silently unseated.
- **A3. The chosen ids never go into the polled or pushed game view.** They are a secret even before the start (a guest can read an open game). The public `ResistanceGameDto` only says which capacity is the gamemaster (null when the mode is off); the ids come from a manager-only `GET`.
- **A4. A 1-spy game with a mission that needs 2 fails is unwinnable for the spies.** It is allowed, the checklist only shows a warning.

## Design

### 1. Domain (`PartyKing.Domain/Entities/Games/Resistance`)

New partial `ResistanceGame.GameMaster.cs`, in the style of `ResistanceGame.SpyPicking.cs`.

- **`ResistanceGameMaster`** (value object, immutable): `Capacity` and `SpyPlayerIds` (a `IReadOnlyList<Guid>`). `ResistanceGame.GameMaster` is null while the mode is off.
- **Actions** (each returns `ResistanceOutcome`, none touches the clock or `Random`):
  - `EnableGameMaster(capacity)`: `AlreadyStarted` after the start; `GameMasterHasSeat` when a seat of the capacity exists; the same capacity again is a no-op (not `Changed`); a different capacity replaces the mode and clears the spies.
  - `DisableGameMaster()`: refused after the start; a no-op when the mode is off.
  - `SetSpies(ids)`: `GameMasterOff`, `AlreadyStarted`, `UnknownSpy` (an id that is no seated player or a duplicate), `InvalidSpyCount` (not in 1..n-1, n = seated players).
- **Rules the aggregate owns:**
  - `Join` refuses the capacity's own seat through a new generic hook on `LobbyGame`, `protected virtual bool CanSeat(TPlayer player)` (default true; `ResistanceGame` overrides). A refusal is a new `LobbyStatus.Refused`, mapped in `LobbyErrors` (Conflict). The hook keeps the lobby base closed for change and Ringo unaffected.
  - `OnPlayerKicking` removes the kicked id from the spies.
  - `ResistanceDealer.Reset` clears the spies and keeps the mode.
- **Dealing:**
  - `ResistanceGame.SpyCount` is the one accessor: the number of chosen spies in a gamemaster game, else `Rules.SpyCount(Players.Count)`. `ResistanceDealer.Deal` (`:46`) and `AssassinModuleBehavior.StartFailure` (`:43`) switch to it. These are the only two readers of `SpyCount` besides the rules table itself.
  - `ResistanceGame.SpyPicker` (what `Deal` asks for) returns a `ChosenSpyPicker` in a gamemaster game, else `SpyPickers.For(Rules.SpyPicking)`. `ChosenSpyPicker` returns the chosen spies first, then the others in their order, because the character dealers take "the first standard player of a side" from the picked order. It draws nothing from `Random`, and the default path draws exactly as before, so `ResistanceFlowTrace` and `ResistanceKnowledgeMatrix` stay green.
  - `Start` fails with `SpiesNotChosen` when the mode is on and the choice is not valid (checked in `Start`, next to `ResistanceModules.StartFailure`, so a kick after the choice cannot slip through).
  - `MinPlayers` (5) and `MaxPlayers` (10) count seated players only; the gamemaster has no seat.
- **`EndGame`** skips `CountFinishedGame` for a gamemaster game (`ResistanceFlow.cs:63-70`). The finished-game record is written as always.
- **Failures** (append-only enum, golden rows in `ResistanceFailureErrorsTests`): `GameMasterHasSeat`, `GameMasterOff`, `UnknownSpy`, `InvalidSpyCount`, `SpiesNotChosen`. Events: the actions end in `Succeeded()` (`ResistanceChanged`, payload-free); no new event, no event carries the ids.

### 2. Persistence (`PartyKing.Persistence`)

- `ResistanceGameConfiguration`: map `GameMaster` as a complex property with pinned column names (the pattern of `Inquisition` and `DefectorDeck`), `GameMasterCapacity` (nullable int) and `GameMasterSpies` (JSON of the ids, like `DefectorDeck`). Not in `Rules`: `Rules` is re-read from server config on refresh and its default JSON is baked into the model, which would force an `AlterColumn` migration and could wipe the choice.
- Migration `AddResistanceGameMaster` (`WriterDbContext`; two nullable columns, so no default and no backfill), plus the updated snapshot and designer.
- `ResistanceGameColumnsTests` pins the two new column names.

### 3. Application, Contract and API

- **Contract (`V1/Games/Resistance`):**
  - `ResistanceGameMasterCapacityDto` (`Host`, `Admin`, string-serialized like `ResistanceSpyPickingDto`).
  - `ResistanceGameMasterRequestDto(bool Enabled)`, `ResistanceSpiesRequestDto(IReadOnlyList<Guid> PlayerIds)`.
  - `ResistanceGameMasterDto(Capacity, SpyPlayerIds)`, the manager-only reading.
  - `ResistanceGameDto` gets `GameMaster` (`ResistanceGameMasterCapacityDto?`, public: only who runs the game).
- **Application:**
  - `IResistanceLobbyService`: `SetGameMasterAsync(sessionId, enabled, caller)`, `SetSpiesAsync(sessionId, ids, caller)` and `GetGameMasterAsync(sessionId, caller)`. The first two go through `ResistanceActionGate.RunAsManagerAsync` and `UpdateAsync` (the write lock). The capacity of the enabler comes from `session.IsHostedBy(caller.ProfileId)`.
  - `GetGameMasterAsync` answers Forbidden unless the caller matches the stored capacity (`Host`: `session.IsHostedBy`; `Admin`: `caller.IsAdmin` and not the host) and NotFound when the mode is off. The check sits in one small class (`ResistanceGameMasterPolicy`), so the service stays SRP and the policy is unit-testable.
  - `ResistanceErrors`: a message per new failure (the UI shows the message, not the code) and the `LobbyStatus.Refused` mapping.
  - `ResistanceGameViewBuilder`: `BuildRules`/`WithLobby` fill `GameMaster` (the capacity only). `ResistanceRulesDto` is not touched (it is a positional record and the setup is not a rule).
  - Mapperly: `ResistanceEnumMappings` gets the capacity enum pair.
- **API (`ResistanceController`):** `PUT game-master`, `PUT game-master/spies`, `GET game-master`, all `[RequireSessionAccess]` and ending in `result.Match(Ok, Problem)`.

### 4. Frontend (`src/ui/PartyKing.UI`)

- `types.ts`: `ResistanceGameMasterCapacity`, `ResistanceGameDto.gameMaster`, `ResistanceGameMasterDto`; `gamesApi.ts`: `setResistanceGameMaster`, `setResistanceSpies`, `getResistanceGameMaster`.
- `ResistanceGameSettings.tsx`: a "Game master" `SettingsSection` (the shape of the spy-picking one, `:210-226`): a switch, and while it is on a player checklist (the seated players, spies ticked) with the count and the warning of A4. Both are disabled once `started`. The ids are read with `getResistanceGameMaster` when the dialog opens and written from the `PUT` answer, never from the shared game view. Failure keys: `resistance.settings.gameMasterFailed`, `spiesFailed`.
- `Resistance.tsx`:
  - Hide the "Join as a player" link (`:487-491`) when the viewer is in the gamemaster's capacity (`game.gameMaster` against `isHost`/`isAdmin`, in a small helper next to `useViewerRole`).
  - `startGame` (`:196-212`) and the manager controls' Start (`ResistanceManagerControls.tsx:50`) are blocked with a reason while the mode is on and the choice is not valid. The check is a pure function in `resistance/` (like `assassinCharactersProblem`) next to the server rule, which stays the authority.
- `GameJoin.tsx`: the host and admin join forms and `HostRejoin` show the refusal message (409) instead of a form for the gamemaster.
- `resistancePhase.ts`: the lobby line says the game master has picked the spies / is picking them, so the guests know why the host does not play. The text goes into `en.json` and `pl.json`; `i18n.test.ts` keeps them in sync.
- No change to the presence announcement or to `shownGame`: the gamemaster has no seat, so there is nothing private to blank.

### 5. Docs (same change, as `.claude/rules/*.md` ask)

- `docs/games/resistance-implementation.md`: the mode, the capacity, `SpyCount`/`SpyPicker`, the endpoints, the secrecy of the ids, the Karmic exception, the lifecycle.
- `docs/testing-e2e.md`: the new e2e step.
- `docs/games/games-lobby.md` if `LobbyStatus.Refused` / `CanSeat` is described there.

## Work order (Conventional Commits; the build must pass after the last commit, tests in their own commit)

Branch `feat/resistance-gamemaster` from `develop` (or from `feat/karmic-spy-picking` if it is still unmerged: both change `ResistanceDealer` and `ResistanceGame.SpyPicking.cs`).

1. `feat(domain): ...` the `LobbyGame` hook and `LobbyStatus.Refused`; `ResistanceGameMaster`, the partial with the actions, `SpyCount`, `SpyPicker`, `ChosenSpyPicker`, the failures, `Reset`, kick and `EndGame` changes.
2. `feat(persistence): ...` the configuration, the migration, the snapshot.
3. `feat(resistance): ...` Contract, service, policy, errors, view builder, controller, Mapperly.
4. `feat(ui): ...` types, api, settings section, join gating, start gating, phase text, i18n.
5. `test(resistance): ...` everything under "Tests".
6. `docs(resistance): ...` the docs above.

## Tests

- **Domain.Tests (`ResistanceGameMasterTests`, no fakes):** enable/disable (refused with a seat of the capacity, refused after the start, idempotent, switching capacity clears the spies); `SetSpies` (unknown, duplicate, 0, n, 1, n-1); the join guard per capacity (including a host who is an admin); kick drops the id; `Reset` clears the spies and keeps the mode; `Start` refused without a valid choice; the deal makes exactly the chosen players spies, for any count in 1..n-1, with characters dealt within the sides (Assassin optional spy characters against the custom count); the default and karmic deals are unchanged (the golden files); `GamesSinceSpy` not updated in a gamemaster game and still updated otherwise.
- **Application.Tests:** service tests on the repositories (manager-only, `RunAsManagerAsync`, the capacity from the caller); `ResistanceGameMasterPolicy` (host, admin, host-and-admin, guest, player); `ResistanceGameViewBuilderTests`: the shared view never has the ids, for the gamemaster, the other manager, a player and a watcher; golden failure rows; the enum mapping; `ResistanceGameColumnsTests`; a repository round-trip of the complex property.
- **Api.Tests:** `ResistanceControllerTests` for the three routes and the status mapping, with the new fakes in `ResistanceServiceFakes.cs` (and the `GameMaster` argument in its `ResistanceGameDto` fixtures).
- **Architecture.Tests:** unchanged, and must stay green (Domain gets no new reference; the value object is plain).
- **Frontend (vitest):** the settings section (enable, tick, count warning, locked after the start), Start blocked with a reason, the "Join as a player" link hidden for the gamemaster's capacity only and shown for the other one, the rejection message in `GameJoin`, Polish text in `resistanceLocale.test.tsx`. Add `gameMaster: null` to the DTO fixtures in `Resistance.test.tsx`, `assassinCharacters.test.ts`, `resistancePhase.test.ts` and `resistanceTeams.test.ts`.
- **E2E (`resistance-gamemaster.spec.ts`, one step added to an existing game where it can be, reusing `startResistanceGame`):** the admin enables the mode and picks the spies, 5 guests join, the admin has no seat and no join link, the guests' roles match the picks (`spyNames`), and a guest's API reading of the game and of `game-master` never shows the ids.

## Verification before the PR

`dotnet test PartyKing.sln`; in the UI `npm run lint`, `npm test`, `npm run build`; `npm run e2e` once at the end (about 6 minutes, stop the dev servers first). PRs go to `develop` (`gh pr create --base develop`).

## Risks and notes

- **Secret handling is the sharp edge** (A3): a leaked id list tells guests who the spies are. Keep the ids out of `ResistanceGameDto`, domain events and SignalR pushes; the view builder test pins it.
- **`LobbyStatus` is shared** with Ringo and Never have I ever: adding `Refused` needs the `LobbyErrors` mapping and its test, and no other game overrides the hook.
- **Enum and column stability:** `ResistanceFailure` and the capacity enum are stored or pinned, so append only.
- **Mission thresholds are not scaled** to the custom spy count (A4). Revisit with the "custom missions" feature.
- **No re-check after the start:** the gamemaster cannot look their choice up once the settings lock. If wanted later, the `GET game-master` reading can stay allowed after the start.

## As built (differences from the design above)

- The state is a never-null class (`ResistanceGameMaster`, like `ResistanceInquisition`), with `IsOn`, not a nullable value object; `ResistanceGame.GameMaster` is never null.
- `ChosenSpyPicker` shuffles the chosen spies and the others separately (a fixed order would make the first chosen spy always the Assassin). The default path draws exactly as before.
- Failure names: `GameMasterLocked` (not `AlreadyStarted`), `GameMasterHasSeat`, `GameMasterOff`, `NotGameMaster`, `UnknownSpy`, `InvalidSpyCount`, `SpiesNotChosen`. `SetSpies(by, ids)` takes the caller's capacity so "only the game master" is decided in the Domain, under the write lock.
- "Start game" is not blocked client-side: the 409 message of the server is shown by the existing `startGame` handler.
- The games-menu join tab (`OpenGamesMenu`) is not gated for a barred game master; the join page shows the generic conflict text.
- The pinned `useSessionMusicHub` tests now expect the game master key on `ResistanceChanged`.
