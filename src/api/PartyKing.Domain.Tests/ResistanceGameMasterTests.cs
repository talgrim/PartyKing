using PartyKing.Domain.Entities.Games.Base;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

namespace PartyKing.Domain.Tests;

/// <summary>
/// The game master mode: the host or an admin runs the game instead of playing and chooses the spies by hand, with
/// no database and no fakes.
/// </summary>
public class ResistanceGameMasterTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 30, 20, 0, 0, TimeSpan.Zero);

    private static ResistanceGame NewGame(int playerCount, bool open = true)
    {
        var game = new ResistanceGame { SessionId = Guid.NewGuid(), IsOpen = open, Rules = ResistanceRules.Default() };
        for (var i = 0; i < playerCount; i++)
        {
            game.Players.Add(new ResistancePlayer { PlayerId = Guid.NewGuid(), Order = i, Name = $"Player {i}" });
        }

        return game;
    }

    private static ResistancePlayer HostSeat(string name = "Host") =>
        ResistancePlayer.Create(Guid.NewGuid(), name, "host-profile", Now);

    private static ResistancePlayer AdminSeat(string name = "admin") =>
        ResistancePlayer.Create(Guid.NewGuid(), name, null, Now, isAdminSeat: true);

    private static ResistancePlayer HostWhoIsAnAdminSeat() =>
        ResistancePlayer.Create(Guid.NewGuid(), "Host", "host-profile", Now, isAdminSeat: true);

    private static List<Guid> Ids(ResistanceGame game, params int[] positions) =>
        positions.Select(x => game.Players[x].PlayerId).ToList();

    private static ResistanceGame RunByTheHost(int playerCount, params int[] spies)
    {
        var game = NewGame(playerCount);
        Assert.Null(game.EnableGameMaster(ResistanceGameMasterCapacity.Host).Failure);
        Assert.Null(game.SetSpies(ResistanceGameMasterCapacity.Host, Ids(game, spies)).Failure);

        return game;
    }

    [Fact]
    public void ANewGame_HasNoGameMaster()
    {
        var game = NewGame(5);

        Assert.False(game.GameMaster.IsOn);
        Assert.Null(game.GameMaster.Capacity);
        Assert.Empty(game.GameMaster.SpyPlayerIds);
    }

    [Theory]
    [InlineData(ResistanceGameMasterCapacity.Host)]
    [InlineData(ResistanceGameMasterCapacity.Admin)]
    public void Enable_BeforeTheStart_PutsTheGameInTheModeWithNoSpies(ResistanceGameMasterCapacity capacity)
    {
        var game = NewGame(5, open: false);

        var outcome = game.EnableGameMaster(capacity);

        Assert.Null(outcome.Failure);
        Assert.Equal(capacity, game.GameMaster.Capacity);
        Assert.Empty(game.GameMaster.SpyPlayerIds);
        Assert.Contains(game.DrainEvents(), x => x is PartyKing.Domain.Events.Games.Resistance.ResistanceChanged);
    }

    [Fact]
    public void Enable_TheSameCapacityAgain_ChangesNothingAndKeepsTheSpies()
    {
        var game = RunByTheHost(5, 0, 1);
        game.DrainEvents();

        var outcome = game.EnableGameMaster(ResistanceGameMasterCapacity.Host);

        Assert.Null(outcome.Failure);
        Assert.Equal(Ids(game, 0, 1), game.GameMaster.SpyPlayerIds);
        Assert.Empty(game.DrainEvents());
    }

    [Fact]
    public void Enable_AnotherCapacity_TakesTheRoleOverAndDropsTheSpies()
    {
        var game = RunByTheHost(5, 0, 1);

        var outcome = game.EnableGameMaster(ResistanceGameMasterCapacity.Admin);

        Assert.Null(outcome.Failure);
        Assert.Equal(ResistanceGameMasterCapacity.Admin, game.GameMaster.Capacity);
        Assert.Empty(game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void Enable_AsTheHost_WhileTheHostHoldsASeat_IsRefused()
    {
        var game = NewGame(4);
        game.Players.Add(HostSeat());

        var outcome = game.EnableGameMaster(ResistanceGameMasterCapacity.Host);

        Assert.Equal(ResistanceFailure.GameMasterHasSeat, outcome.Failure);
        Assert.False(game.GameMaster.IsOn);
    }

    [Fact]
    public void Enable_AsAnAdmin_WhileAnAdminHoldsASeat_IsRefused()
    {
        var game = NewGame(4);
        game.Players.Add(AdminSeat());

        var outcome = game.EnableGameMaster(ResistanceGameMasterCapacity.Admin);

        Assert.Equal(ResistanceFailure.GameMasterHasSeat, outcome.Failure);
    }

    [Fact]
    public void Enable_AsTheHost_IsNotBlockedByAnAdminSeat_AndTheOtherWayRound()
    {
        var withAnAdmin = NewGame(4);
        withAnAdmin.Players.Add(AdminSeat());
        var withTheHost = NewGame(4);
        withTheHost.Players.Add(HostSeat());

        Assert.Null(withAnAdmin.EnableGameMaster(ResistanceGameMasterCapacity.Host).Failure);
        Assert.Null(withTheHost.EnableGameMaster(ResistanceGameMasterCapacity.Admin).Failure);
    }

    [Fact]
    public void AHostWhoIsAnAdminToo_SitsAsTheHost_SoOnlyTheHostCapacityBarsThem()
    {
        var game = NewGame(4);
        game.Players.Add(HostWhoIsAnAdminSeat());

        Assert.Equal(
            ResistanceFailure.GameMasterHasSeat, game.EnableGameMaster(ResistanceGameMasterCapacity.Host).Failure);
        Assert.Null(game.EnableGameMaster(ResistanceGameMasterCapacity.Admin).Failure);
    }

    [Fact]
    public void EnableAndDisable_AfterTheStart_AreRefused()
    {
        var game = RunByTheHost(5, 0, 1);
        Assert.Null(game.Start(Now, new Random(1)).Failure);

        Assert.Equal(
            ResistanceFailure.GameMasterLocked, game.EnableGameMaster(ResistanceGameMasterCapacity.Admin).Failure);
        Assert.Equal(ResistanceFailure.GameMasterLocked, game.DisableGameMaster().Failure);
        Assert.Equal(ResistanceGameMasterCapacity.Host, game.GameMaster.Capacity);
    }

    [Fact]
    public void Disable_TakesTheGameOutOfTheModeAndDropsTheSpies()
    {
        var game = RunByTheHost(5, 0, 1);

        var outcome = game.DisableGameMaster();

        Assert.Null(outcome.Failure);
        Assert.False(game.GameMaster.IsOn);
        Assert.Empty(game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void Disable_WhileTheModeIsOff_ChangesNothing()
    {
        var game = NewGame(5);

        var outcome = game.DisableGameMaster();

        Assert.Null(outcome.Failure);
        Assert.Empty(game.DrainEvents());
    }

    [Theory]
    [InlineData(5, 1)]
    [InlineData(5, 4)]
    [InlineData(7, 3)]
    [InlineData(10, 9)]
    public void SetSpies_AnyNumberFromOneToAllButOne_IsChosen(int players, int spies)
    {
        var game = NewGame(players);
        game.EnableGameMaster(ResistanceGameMasterCapacity.Admin);
        var chosen = Ids(game, Enumerable.Range(0, spies).ToArray());

        var outcome = game.SetSpies(ResistanceGameMasterCapacity.Admin, chosen);

        Assert.Null(outcome.Failure);
        Assert.Equal(chosen, game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void SetSpies_AgainReplacesTheChoice()
    {
        var game = RunByTheHost(6, 0, 1);

        game.SetSpies(ResistanceGameMasterCapacity.Host, Ids(game, 4));

        Assert.Equal(Ids(game, 4), game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void SetSpies_WithNoneOrWithEverybody_IsRefused()
    {
        var game = NewGame(5);
        game.EnableGameMaster(ResistanceGameMasterCapacity.Host);

        Assert.Equal(
            ResistanceFailure.InvalidSpyCount, game.SetSpies(ResistanceGameMasterCapacity.Host, []).Failure);
        Assert.Equal(
            ResistanceFailure.InvalidSpyCount,
            game.SetSpies(ResistanceGameMasterCapacity.Host, Ids(game, 0, 1, 2, 3, 4)).Failure);
    }

    [Fact]
    public void SetSpies_WithAnUnknownPlayerOrTheSameOneTwice_IsRefused_AndKeepsTheChoice()
    {
        var game = RunByTheHost(5, 0, 1);

        var unknown = game.SetSpies(ResistanceGameMasterCapacity.Host, [Guid.NewGuid(), game.Players[0].PlayerId]);
        var twice = game.SetSpies(
            ResistanceGameMasterCapacity.Host, [game.Players[2].PlayerId, game.Players[2].PlayerId]);

        Assert.Equal(ResistanceFailure.UnknownSpy, unknown.Failure);
        Assert.Equal(ResistanceFailure.UnknownSpy, twice.Failure);
        Assert.Equal(Ids(game, 0, 1), game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void SetSpies_WhileTheModeIsOff_IsRefused()
    {
        var game = NewGame(5);

        Assert.Equal(
            ResistanceFailure.GameMasterOff,
            game.SetSpies(ResistanceGameMasterCapacity.Host, Ids(game, 0)).Failure);
    }

    [Fact]
    public void SetSpies_ByTheOtherCapacity_IsRefused_AndKeepsTheChoice()
    {
        var game = RunByTheHost(5, 0, 1);

        var outcome = game.SetSpies(ResistanceGameMasterCapacity.Admin, Ids(game, 3));

        Assert.Equal(ResistanceFailure.NotGameMaster, outcome.Failure);
        Assert.Equal(Ids(game, 0, 1), game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void SetSpies_AfterTheStart_IsRefused()
    {
        var game = RunByTheHost(5, 0, 1);
        game.Start(Now, new Random(1));

        Assert.Equal(
            ResistanceFailure.GameMasterLocked,
            game.SetSpies(ResistanceGameMasterCapacity.Host, Ids(game, 3)).Failure);
    }

    [Fact]
    public void Join_AsTheHost_IsRefusedWhileTheHostRunsTheGame_ButNotAnAdmin()
    {
        var game = NewGame(2);
        game.EnableGameMaster(ResistanceGameMasterCapacity.Host);

        Assert.Equal(LobbyStatus.Refused, game.Join(HostSeat()));
        Assert.Equal(LobbyStatus.Refused, game.Join(HostWhoIsAnAdminSeat()));
        Assert.Equal(LobbyStatus.Done, game.Join(AdminSeat()));
        Assert.Equal(LobbyStatus.Done, game.Join(ResistancePlayer.Create(Guid.NewGuid(), "Guest", null, Now)));
    }

    [Fact]
    public void Join_AsAnAdmin_IsRefusedWhileAnAdminRunsTheGame_ButNotTheHost()
    {
        var game = NewGame(2);
        game.EnableGameMaster(ResistanceGameMasterCapacity.Admin);

        Assert.Equal(LobbyStatus.Refused, game.Join(AdminSeat()));
        Assert.Equal(LobbyStatus.Done, game.Join(HostSeat()));
    }

    [Fact]
    public void Join_WhileTheModeIsOff_IsNeverRefused()
    {
        var game = NewGame(2);

        Assert.Equal(LobbyStatus.Done, game.Join(HostSeat()));
        Assert.Equal(LobbyStatus.Done, game.Join(AdminSeat()));
    }

    [Fact]
    public void Join_AfterTheModeIsSwitchedOff_IsAllowedAgain()
    {
        var game = NewGame(2);
        game.EnableGameMaster(ResistanceGameMasterCapacity.Host);
        game.DisableGameMaster();

        Assert.Equal(LobbyStatus.Done, game.Join(HostSeat()));
    }

    [Fact]
    public void Kick_OfAChosenSpy_DropsThemFromTheChoice_AndKeepsTheOthers()
    {
        var game = RunByTheHost(6, 0, 1, 2);
        var kicked = game.Players[1].PlayerId;
        var kept = Ids(game, 0, 2);

        var result = game.Kick(kicked);

        Assert.Equal(LobbyStatus.Done, result.Status);
        Assert.Equal(kept, game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void Start_WithoutASpyChoice_IsRefused()
    {
        var game = NewGame(5);
        game.EnableGameMaster(ResistanceGameMasterCapacity.Host);

        var outcome = game.Start(Now, new Random(1));

        Assert.Equal(ResistanceFailure.SpiesNotChosen, outcome.Failure);
        Assert.False(game.IsStarted);
    }

    [Fact]
    public void Start_AfterTheChosenSpiesAreKickedUntilNoneIsLeft_IsRefused()
    {
        var game = RunByTheHost(6, 0);
        game.Kick(game.Players[0].PlayerId);

        Assert.Equal(ResistanceFailure.SpiesNotChosen, game.Start(Now, new Random(1)).Failure);
    }

    [Fact]
    public void Start_AfterPlayersLeftSoTheChoiceCoversEveryone_IsRefused()
    {
        var game = RunByTheHost(6, 0, 1, 2, 3, 4);
        game.Kick(game.Players[5].PlayerId);

        // Five players left and all five chosen
        Assert.Equal(ResistanceFailure.SpiesNotChosen, game.Start(Now, new Random(1)).Failure);
    }

    [Fact]
    public void Start_WithTooFewPlayers_IsStillRefusedForThat_AsTheGameMasterHasNoSeat()
    {
        var game = RunByTheHost(5, 0, 1);
        game.Kick(game.Players[4].PlayerId);

        Assert.Equal(ResistanceFailure.NotEnoughPlayers, game.Start(Now, new Random(1)).Failure);
    }

    [Theory]
    [InlineData(5, new[] { 2 })]
    [InlineData(5, new[] { 0, 1, 2, 3 })]
    [InlineData(6, new[] { 1, 4 })]
    [InlineData(8, new[] { 0, 1, 2, 3, 4 })]
    [InlineData(10, new[] { 9 })]
    public void Start_MakesExactlyTheChosenPlayersTheSpies_WhateverTheSeed(int players, int[] spies)
    {
        for (var seed = 0; seed < 25; seed++)
        {
            var game = RunByTheHost(players, spies);

            var outcome = game.Start(Now, new Random(seed));

            Assert.Null(outcome.Failure);
            var spyIds = game.Players.Where(x => x.Role == ResistanceRole.Spy).Select(x => x.PlayerId).ToHashSet();
            Assert.Equal(Ids(game, spies).ToHashSet(), spyIds);
            Assert.All(
                game.Players.Where(x => !spyIds.Contains(x.PlayerId)),
                x => Assert.Equal(ResistanceRole.Resistance, x.Role));
        }
    }

    [Fact]
    public void Start_TheChosenCountReplacesTheRulesTableCount()
    {
        // The table gives 2 spies for 5 players; the game master chose 1
        var game = RunByTheHost(5, 3);

        game.Start(Now, new Random(1));

        Assert.Equal(1, game.Players.Count(x => x.Role == ResistanceRole.Spy));
        Assert.Equal(2, game.Rules.SpyCount(5));
    }

    [Fact]
    public void Start_TheAssassinsCharactersFollowTheChosenSpyCount()
    {
        var one = RunByTheHost(7, 0);
        one.Rules.AssassinEnabled = true;
        one.Rules.DeepCoverEnabled = true;
        var two = RunByTheHost(7, 0, 1);
        two.Rules.AssassinEnabled = true;
        two.Rules.DeepCoverEnabled = true;

        // The Assassin takes one spy seat, so Deep Cover needs a second spy (the rules table would give 3)
        Assert.Equal(ResistanceFailure.TooManySpyCharacters, one.Start(Now, new Random(1)).Failure);
        Assert.Null(two.Start(Now, new Random(1)).Failure);
    }

    [Fact]
    public void Start_TheModulesDealTheirCharactersWithinTheChosenSides()
    {
        var game = RunByTheHost(7, 0, 1);
        game.Rules.AssassinEnabled = true;
        game.Rules.DeepCoverEnabled = true;

        game.Start(Now, new Random(3));

        var chosen = Ids(game, 0, 1);
        Assert.All(
            game.Players.Where(x => x.Character == ResistanceCharacter.Assassin || x.Character == ResistanceCharacter.DeepCover),
            x => Assert.Contains(x.PlayerId, chosen));
        Assert.Contains(game.Players, x => x.Character == ResistanceCharacter.Assassin);
        Assert.Contains(game.Players, x => x.Character == ResistanceCharacter.DeepCover);
    }

    [Fact]
    public void Abort_ReturnsToTheLobbyKeepingTheModeAndClearingTheSpies()
    {
        var game = RunByTheHost(5, 0, 1);
        game.Start(Now, new Random(1));

        var outcome = game.Abort();

        Assert.Null(outcome.Failure);
        Assert.Equal(ResistanceGameMasterCapacity.Host, game.GameMaster.Capacity);
        Assert.Empty(game.GameMaster.SpyPlayerIds);
        Assert.Equal(ResistanceFailure.SpiesNotChosen, game.Start(Now, new Random(1)).Failure);
    }

    [Fact]
    public void Restart_AfterTheGameEnded_ReturnsToTheLobbyKeepingTheModeAndClearingTheSpies()
    {
        var game = RunByTheHost(5, 0, 1);
        game.Start(Now, new Random(1));
        ResistanceFlow.EndGame(game, ResistanceRole.Spy);

        var outcome = game.Restart();

        Assert.Null(outcome.Failure);
        Assert.True(game.GameMaster.IsOn);
        Assert.Empty(game.GameMaster.SpyPlayerIds);
    }

    [Fact]
    public void AGameMasterGame_DoesNotCountForTheKarmicSpyPicking()
    {
        var game = RunByTheHost(5, 0, 1);
        game.Start(Now, new Random(1));

        ResistanceFlow.EndGame(game, ResistanceRole.Spy);

        Assert.All(game.Players, x => Assert.Equal(0, x.GamesSinceSpy));
        Assert.Single(game.FinishedGames);
    }

    [Fact]
    public void AGameWithoutAGameMaster_StillCountsForTheKarmicSpyPicking()
    {
        var game = NewGame(5);
        game.Start(Now, new Random(1));

        ResistanceFlow.EndGame(game, ResistanceRole.Spy);

        Assert.All(game.Players.Where(x => x.Role == ResistanceRole.Spy), x => Assert.Equal(0, x.GamesSinceSpy));
        Assert.All(game.Players.Where(x => x.Role == ResistanceRole.Resistance), x => Assert.Equal(1, x.GamesSinceSpy));
    }

    [Fact]
    public void TheChosenPicker_PutsTheChosenPlayersFirst_InAnOrderThatDependsOnTheSeed()
    {
        var game = NewGame(8);
        var chosen = Ids(game, 1, 3, 5);
        var picker = new ChosenSpyPicker(chosen);

        var orders = Enumerable.Range(0, 30)
            .Select(seed => picker.Pick(game.Players, 3, new Random(seed)).Select(x => x.PlayerId).ToList())
            .ToList();

        Assert.All(orders, order =>
        {
            Assert.Equal(8, order.Count);
            Assert.Equal(chosen.ToHashSet(), order.Take(3).ToHashSet());
        });
        // Not always the same seat first, or the Assassin would always be the same chosen spy
        Assert.True(orders.Select(x => x[0]).Distinct().Count() > 1);
    }

    [Fact]
    public void Start_AfterTheModeWasSwitchedOff_DealsExactlyAsAGameThatNeverHadIt()
    {
        // The same seed deals the same game as before the mode existed when the mode is off
        var plain = NewGame(7);
        var switchedOff = NewGame(7);
        switchedOff.EnableGameMaster(ResistanceGameMasterCapacity.Host);
        switchedOff.DisableGameMaster();
        for (var i = 0; i < 7; i++)
        {
            switchedOff.Players[i].PlayerId = plain.Players[i].PlayerId;
        }

        plain.Start(Now, new Random(9));
        switchedOff.Start(Now, new Random(9));

        Assert.Equal(
            plain.Players.Select(x => x.Role).ToList(), switchedOff.Players.Select(x => x.Role).ToList());
    }
}
