# Resistance lobby summary: later extensions

The v1 summary shows, per player, the games played, the times they were Resistance or Spy (initial and final side) and the win rate per side. This file collects what can be added afterwards.

## What v1 stores (the base for everything below)

- One `ResistanceGameRecord` row per finished game, appended in `ResistanceFlow.EndGame` under the session write lock: a Guid `Id`, the start time, the winner, the modules played. Full plan: `docs/plans/resistance-summary.md`.
- There is **no end time and no sequence number** in v1. `EndGame` has no clock and its callers take no time, so game duration needs `now` plumbed through the vote, mission card, Assassin and plot card methods first. Games are ordered by `StartedAt`.
- One `ResistanceGameRecordPlayer` row per player per game: `PlayerId`, `Name` (snapshot), `InitialRole`, `FinalRole`, `Character`, `Won`.
- Only games that reached GameOver are recorded. Aborted games, and games restarted from Assassination without a winner, leave no record.
- Players are keyed by `PlayerId`. A kicked player who rejoins gets a new `PlayerId`, so their history starts again.
- Records live and die with the game row (per lobby).

## Group 1: derivable from the v1 snapshot (small additions)

No new capture is needed, only new aggregation and UI.

- Win streak (current and best) per player.
- How often each player was the Assassin or the Commander (`Character` is already stored).
- Assassin hit rate: how often the Assassin guessed the Commander.
- Games that ended by 5 rejected teams, as a lobby-wide count.
- Average and longest game duration. Needs an `EndedAt` on the record, which v1 leaves out (see above), so it is a small Group 2 item rather than free.
- Win rate per module combination (Plot cards, Inquisitor, Reverser, Defector, Assassin and so on).
- Lobby totals: games played, Resistance wins versus Spy wins.

## Group 2: needs per-mission capture

Needs a new per-game child collection, written when a team is approved or rejected and when a mission resolves. Nothing below is stored today: `Vote` is overwritten each round, and neither the leader nor the rejected-team count per mission is kept.

Capture to add:
- The leader of each team proposal.
- Each player's vote on each proposal.
- The team that was proposed and whether it was approved.
- The rejected-team count per mission.

Stats this enables:
- **Leader count:** how often a player led.
- **Team approval rate:** how often a player's proposed team was approved.
- **Trusting versus suspicious voter:** each player's approval rate when voting.
- **Most mistrusted:** whose proposals were rejected most often.
- **Serial rejecter:** who voted against the most teams.
- **Teammate pairs:** which pairs were on the same team most often.
- **Spy-pair win rates:** which pairs of Spies won most often.
- **Mission results per team composition:** fail-count distribution and team-size distribution (public mission results and teams are already available).

## Group 3: awards

Computed from Groups 1 and 2, and shown as playful titles in the summary dialog.

- Master of Disguise: the best win rate as a Spy.
- Unluckiest Resistance: the most losses as Resistance.
- Serial Rejecter: from the vote capture.
- Most Trusted: from the team approval rate.
- Defector of the Night: the most side switches.

## Out of scope

- **Who played Fail.** It is secret by design, and the mission result only exposes counts. Storing it would reveal who voted which way, even after the game.
- **Cross-lobby or per-account stats.** Guests have no account and the stats are per lobby. That would be a different feature.

## Open decisions when picking this up

- **Row growth:** one lobby that replays for hours accumulates rows. Per-vote capture multiplies this by the number of players and rounds. Decide on a cap (for example the last N games) or on pre-aggregated counters for the old games.
- **Privacy:** Group 2 stats expose how each player voted. Votes are public once everyone has voted, so this is probably fine, but check it against `ResistanceGameViewBuilder`.
- **Existing lobbies:** games finished before the v1 migration have no records, so the extensions start empty for them too.

## Docs to update when implemented

`docs/games/resistance-implementation.md`, `docs/architecture/persistence-and-concurrency.md`, `docs/frontend.md`. A new column or table also needs a migration and an update to the pinned column tests.
