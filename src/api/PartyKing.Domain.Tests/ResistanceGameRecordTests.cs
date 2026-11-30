using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Domain.Tests;

/// <summary>The record <see cref="ResistanceGame"/> keeps of every game played to the end (the summary of the lobby), with no database.</summary>
public class ResistanceGameRecordTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 30, 20, 0, 0, TimeSpan.Zero);

    public enum Ending
    {
        FiveRejections,
        ThreeSuccesses,
        ThreeFails,
    }

    private static ResistanceGame StartedGame(Action<ResistanceRules>? configure = null, int seed = 1, int players = 5)
    {
        var rules = ResistanceRules.Default();
        configure?.Invoke(rules);
        var game = new ResistanceGame { SessionId = Guid.NewGuid(), IsOpen = true, Rules = rules };
        for (var i = 0; i < players; i++)
        {
            game.Players.Add(new ResistancePlayer { PlayerId = Guid.NewGuid(), Order = i, Name = $"Player {i}" });
        }

        Assert.Null(game.Start(Now, new Random(seed)).Failure);

        return game;
    }

    /// <summary>Plays the game with the public actions until it is over (or, with the Assassin, waits for the guess).</summary>
    private static void Play(ResistanceGame game, Ending ending)
    {
        for (var guard = 0; guard < 200; guard++)
        {
            switch (game.Phase)
            {
                case ResistancePhase.GameOver or ResistancePhase.Assassination:
                    return;
                case ResistancePhase.SelectingTeam:
                    var size = game.Rules.TeamSize(game.Players.Count, game.MissionNumber);
                    var ordered = game.Players
                        .OrderBy(x => (x.Role == ResistanceRole.Spy) == (ending == Ending.ThreeFails) ? 0 : 1)
                        .Take(size)
                        .Select(x => x.PlayerId)
                        .ToList();
                    Assert.Null(game.SelectTeam(game.LeaderPlayerId, ordered).Failure);
                    break;
                case ResistancePhase.Voting:
                    foreach (var player in game.Players.Where(x => x.Vote is null).ToList())
                    {
                        game.Vote(player.PlayerId, ending != Ending.FiveRejections);
                    }

                    break;
                case ResistancePhase.PlayingMission:
                    foreach (var player in game.Players.Where(x => x.IsOnTeam).ToList())
                    {
                        var card = ending == Ending.ThreeFails && player.Role == ResistanceRole.Spy
                            ? ResistanceMissionCardKind.Fail
                            : ResistanceMissionCardKind.Success;
                        game.PlayMissionCard(player.PlayerId, card);
                    }

                    break;
                default:
                    Assert.Null(game.Continue(null, isManager: true).Failure);
                    break;
            }
        }

        Assert.Fail($"The game did not end, it is in {game.Phase}");
    }

    [Theory]
    [InlineData(Ending.FiveRejections, ResistanceRole.Spy)]
    [InlineData(Ending.ThreeSuccesses, ResistanceRole.Resistance)]
    [InlineData(Ending.ThreeFails, ResistanceRole.Spy)]
    public void AGameThatEnds_LeavesARecordWithTheWinnerAndEveryPlayer(Ending ending, ResistanceRole winner)
    {
        var game = StartedGame();

        Play(game, ending);

        var record = Assert.Single(game.FinishedGames);
        Assert.Equal(winner, record.Winner);
        Assert.Equal(winner, game.Winner);
        Assert.Equal(game.SessionId, record.SessionId);
        Assert.Equal(Now, record.StartedAt);
        Assert.Equal(game.Players.Select(x => x.PlayerId), record.Players.Select(x => x.PlayerId));
    }

    [Fact]
    public void TheRecordOfAPlayer_HoldsTheNameTheSidesTheCharacterAndWhetherTheyWon()
    {
        var game = StartedGame();

        Play(game, Ending.ThreeFails);

        var record = Assert.Single(game.FinishedGames);
        foreach (var player in game.Players)
        {
            var row = record.Players.Single(x => x.PlayerId == player.PlayerId);
            Assert.Equal(record.Id, row.GameRecordId);
            Assert.Equal(player.Name, row.Name);
            Assert.Equal(player.Role, row.InitialRole);
            Assert.Equal(player.Role, row.FinalRole);
            Assert.Equal(player.Character, row.Character);
            Assert.Equal(player.Role == ResistanceRole.Spy, row.Won);
        }
    }

    [Fact]
    public void ADefectorWhoSwitched_IsRecordedOnBothSidesAndWinsWithTheSideTheyEndedOn()
    {
        var game = StartedGame(x => x.DefectorEnabled = true, players: 7);
        var defector = game.Players.First(x => x.Character == ResistanceCharacter.Defector && x.Role == ResistanceRole.Resistance);
        defector.SwitchAllegiance();

        Play(game, Ending.ThreeFails);

        var row = Assert.Single(game.FinishedGames).Players.Single(x => x.PlayerId == defector.PlayerId);
        Assert.Equal(ResistanceRole.Resistance, row.InitialRole);
        Assert.Equal(ResistanceRole.Spy, row.FinalRole);
        Assert.Equal(ResistanceCharacter.Defector, row.Character);
        Assert.True(row.Won);
    }

    [Fact]
    public void APlayerDealtBeforeTheInitialSideWasKept_IsRecordedWithTheSideTheyEndedOn()
    {
        var game = StartedGame();
        game.Players.ForEach(x => x.InitialRole = null);

        Play(game, Ending.FiveRejections);

        var record = Assert.Single(game.FinishedGames);
        Assert.All(record.Players, x => Assert.Equal(x.FinalRole, x.InitialRole));
    }

    [Fact]
    public void TheModulesThatWereOn_AreRecordedAsFlags()
    {
        var game = StartedGame(x =>
        {
            x.PlotCardsEnabled = true;
            x.InquisitorEnabled = true;
        });

        game.FinishedGames.Add(ResistanceGameRecord.Of(game, ResistanceRole.Spy));

        Assert.Equal(
            ResistanceModuleFlags.PlotCards | ResistanceModuleFlags.Inquisitor,
            Assert.Single(game.FinishedGames).Modules);
    }

    [Fact]
    public void TheModuleFlags_FollowTheModulesInOrder()
    {
        foreach (var module in Enum.GetValues<ResistanceModule>())
        {
            Assert.Equal(module.ToString(), ((ResistanceModuleFlags)(1 << (int)module)).ToString());
        }
    }

    [Fact]
    public void AGameWaitingForTheAssassin_HasNoRecordUntilTheGuess()
    {
        var game = StartedGame(x => x.AssassinEnabled = true, players: 7);

        Play(game, Ending.ThreeSuccesses);

        Assert.Equal(ResistancePhase.Assassination, game.Phase);
        Assert.Empty(game.FinishedGames);
    }

    [Theory]
    [InlineData(true, ResistanceRole.Spy)]
    [InlineData(false, ResistanceRole.Resistance)]
    public void TheAssassinsGuess_EndsTheGameWithARecord(bool nameTheCommander, ResistanceRole winner)
    {
        var game = StartedGame(x => x.AssassinEnabled = true, players: 7);
        Play(game, Ending.ThreeSuccesses);
        var assassin = game.Players.Single(x => x.Character == ResistanceCharacter.Assassin);
        var target = game.Players.First(x => nameTheCommander
            ? x.Character == ResistanceCharacter.Commander
            : x.Role == ResistanceRole.Resistance && x.Character != ResistanceCharacter.Commander);

        Assert.Null(game.Assassinate(assassin.PlayerId, target.PlayerId).Failure);

        var record = Assert.Single(game.FinishedGames);
        Assert.Equal(winner, record.Winner);
        Assert.Contains(ResistanceModuleFlags.Assassin, new[] { record.Modules });
        Assert.Contains(record.Players, x => x.PlayerId == assassin.PlayerId && x.Character == ResistanceCharacter.Assassin);
    }

    [Fact]
    public void AGameThatIsStillRunning_HasNoRecord()
    {
        var game = StartedGame();

        Assert.Empty(game.FinishedGames);
        game.SelectTeam(game.LeaderPlayerId, game.Players.Take(2).Select(x => x.PlayerId).ToList());
        Assert.Empty(game.FinishedGames);
    }

    [Fact]
    public void AbortingAGameInProgress_LeavesNoRecord()
    {
        var game = StartedGame();

        Assert.Null(game.Abort().Failure);

        Assert.Empty(game.FinishedGames);
    }

    [Fact]
    public void RestartingAGameWaitingForTheAssassin_LeavesNoRecord()
    {
        var game = StartedGame(x => x.AssassinEnabled = true, players: 7);
        Play(game, Ending.ThreeSuccesses);

        Assert.Null(game.Restart().Failure);

        Assert.Empty(game.FinishedGames);
    }

    [Fact]
    public void RestartingAndAbortingAfterAnEnd_KeepTheRecordsAndEachNewEndAddsOne()
    {
        var game = StartedGame();
        Play(game, Ending.FiveRejections);
        var first = Assert.Single(game.FinishedGames);

        Assert.Null(game.Restart().Failure);
        Assert.Same(first, Assert.Single(game.FinishedGames));

        game.Start(Now.AddMinutes(30), new Random(2));
        Play(game, Ending.ThreeSuccesses);
        Assert.Equal(2, game.FinishedGames.Count);
        Assert.NotEqual(game.FinishedGames[0].Id, game.FinishedGames[1].Id);
        Assert.Equal(Now.AddMinutes(30), game.FinishedGames[1].StartedAt);

        Assert.Null(game.Restart().Failure);
        game.Start(Now.AddMinutes(60), new Random(3));
        Assert.Null(game.Abort().Failure);
        Assert.Equal(2, game.FinishedGames.Count);
    }

    [Fact]
    public void TheDealtSide_IsKeptAsTheInitialRole_AndClearedWithTheRolesWhenTheGameReturnsToTheLobby()
    {
        var game = StartedGame(x => x.DefectorEnabled = true, players: 7);
        Assert.All(game.Players, x => Assert.Equal(x.Role, x.InitialRole));

        game.Players.First(x => x.Character == ResistanceCharacter.Defector).SwitchAllegiance();
        Assert.Contains(game.Players, x => x.Role != x.InitialRole);

        game.Abort();

        Assert.All(game.Players, x => Assert.Null(x.InitialRole));
        Assert.All(game.Players, x => Assert.Null(x.Role));
    }
}
