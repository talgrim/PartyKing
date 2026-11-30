using PartyKing.Domain.Entities.Games.Base;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

namespace PartyKing.Domain.Tests;

/// <summary>How the spies are picked (<see cref="ResistanceSpyPicking"/>), and the count it feeds on, with no database.</summary>
public class ResistanceSpyPickingTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 30, 20, 0, 0, TimeSpan.Zero);

    private static ResistanceGame NewGame(int playerCount, ResistanceSpyPicking picking = ResistanceSpyPicking.Default)
    {
        var rules = ResistanceRules.Default();
        rules.SpyPicking = picking;
        var game = new ResistanceGame { SessionId = Guid.NewGuid(), IsOpen = true, Rules = rules };
        for (var i = 0; i < playerCount; i++)
        {
            game.Players.Add(new ResistancePlayer { PlayerId = Guid.NewGuid(), Order = i });
        }

        return game;
    }

    private static List<ResistancePlayer> Players(params int[] gamesSinceSpy)
    {
        return gamesSinceSpy
            .Select((x, i) => new ResistancePlayer { PlayerId = Guid.NewGuid(), Order = i, GamesSinceSpy = x })
            .ToList();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void SetSpyPicking_BeforeTheGameStarts_ChangesItOnANewRulesObject(bool open)
    {
        var rules = ResistanceRules.Default();
        rules.PlotCardsEnabled = true;
        var game = new ResistanceGame { IsOpen = open, Rules = rules };

        var outcome = game.SetSpyPicking(ResistanceSpyPicking.Karmic);

        Assert.Null(outcome.Failure);
        Assert.Equal(ResistanceSpyPicking.Karmic, game.Rules.SpyPicking);
        Assert.True(game.Rules.PlotCardsEnabled);
        Assert.NotSame(rules, game.Rules);
        Assert.Equal(ResistanceSpyPicking.Default, rules.SpyPicking);
    }

    [Fact]
    public void SetSpyPicking_AfterTheGameStarted_IsRefused_UntilItIsRestarted()
    {
        var game = NewGame(6);
        game.Start(Now, new Random(1));

        var refused = game.SetSpyPicking(ResistanceSpyPicking.Karmic);

        Assert.Equal(ResistanceFailure.SpyPickingLocked, refused.Failure);
        Assert.Equal(ResistanceSpyPicking.Default, game.Rules.SpyPicking);

        game.Abort();

        Assert.Null(game.SetSpyPicking(ResistanceSpyPicking.Karmic).Failure);
    }

    [Fact]
    public void Clone_KeepsTheSpyPicking()
    {
        var rules = ResistanceRules.Default();
        rules.SpyPicking = ResistanceSpyPicking.Karmic;

        Assert.Equal(ResistanceSpyPicking.Karmic, rules.Clone().SpyPicking);
    }

    [Fact]
    public void TheDefaultPicker_ShufflesLikeTheDealAlwaysDid()
    {
        var players = Players(0, 0, 0, 0, 0, 0, 0);

        var picked = new DefaultSpyPicker().Pick(players, 3, new Random(42));

        Assert.Equal(players.Shuffled(new Random(42)).Select(x => x.PlayerId), picked.Select(x => x.PlayerId));
    }

    [Theory]
    [InlineData(ResistanceSpyPicking.Default)]
    [InlineData(ResistanceSpyPicking.Karmic)]
    public void Start_DealsTheSpyCountOfSpies_WhateverThePicking(ResistanceSpyPicking picking)
    {
        var game = NewGame(7, picking);

        game.Start(Now, new Random(3));

        Assert.Equal(3, game.Players.Count(x => x.Role == ResistanceRole.Spy));
        Assert.Equal(4, game.Players.Count(x => x.Role == ResistanceRole.Resistance));
    }

    [Fact]
    public void Start_WithTheKarmicPickingAndTheSameRandom_DealsTheSameRoles()
    {
        var first = NewGame(8, ResistanceSpyPicking.Karmic);
        var second = NewGame(8, ResistanceSpyPicking.Karmic);
        for (var i = 0; i < 8; i++)
        {
            second.Players[i].PlayerId = first.Players[i].PlayerId;
            first.Players[i].GamesSinceSpy = second.Players[i].GamesSinceSpy = i;
        }

        first.Start(Now, new Random(9));
        second.Start(Now, new Random(9));

        Assert.Equal(first.Players.Select(x => x.Role), second.Players.Select(x => x.Role));
        Assert.Equal(first.LeaderPlayerId, second.LeaderPlayerId);
    }

    [Theory]
    [InlineData(0, 1.0)]
    [InlineData(5, 1.6)]
    [InlineData(15, 2.8)]
    [InlineData(1000, 2.8)]
    [InlineData(-3, 1.0)]
    public void TheKarmicWeight_GrowsPerGameWithoutASpy_UpToTheCap(int gamesSinceSpy, double expected)
    {
        Assert.Equal(expected, KarmicSpyPicker.WeightOf(gamesSinceSpy), 6);
        Assert.Equal(KarmicSpyPicker.MaxWeight, KarmicSpyPicker.WeightOf(KarmicSpyPicker.MaxGames), 6);
    }

    [Fact]
    public void TheKarmicPicker_ReturnsEveryPlayerOnce()
    {
        var players = Players(0, 3, 7, 0, 15, 1);

        var picked = new KarmicSpyPicker().Pick(players, 2, new Random(5));

        Assert.Equal(players.Select(x => x.PlayerId).Order(), picked.Select(x => x.PlayerId).Order());
    }

    [Fact]
    public void TheKarmicPicker_WithEqualWeights_GivesEverybodyTheSameChance()
    {
        var players = Players(4, 4, 4, 4, 4, 4);
        var random = new Random(11);
        var picks = players.ToDictionary(x => x.PlayerId, _ => 0);

        for (var i = 0; i < 12000; i++)
        {
            foreach (var spy in new KarmicSpyPicker().Pick(players, 2, random).Take(2))
            {
                picks[spy.PlayerId]++;
            }
        }

        // A third of 12000 games each
        Assert.All(picks.Values, x => Assert.InRange(x, 3700, 4300));
    }

    [Fact]
    public void TheKarmicPicker_FavoursAPlayerWhoWasNotASpyForALongTime_AndOnlySlightly()
    {
        var players = Players(15, 0, 0, 0, 0, 0);
        var random = new Random(12);
        var dry = 0;
        var other = 0;
        const int games = 12000;

        for (var i = 0; i < games; i++)
        {
            var spies = new KarmicSpyPicker().Pick(players, 2, random).Take(2).ToList();
            dry += spies.Contains(players[0]) ? 1 : 0;
            other += spies.Contains(players[1]) ? 1 : 0;
        }

        // Weights 2.8 against five times 1: 62% for the dry player (a third by default), 28% for each of the others
        Assert.InRange(dry / (double)games, 0.59, 0.65);
        Assert.InRange(other / (double)games, 0.25, 0.31);
    }

    [Fact]
    public void TheKarmicPicker_DoesNotLetTheWeightsChooseWhoGetsTheCharactersOfTheResistance()
    {
        // The first non-spy in the order is where a module takes a Resistance character from
        var players = Players(15, 0, 0, 0, 0, 0);
        var random = new Random(13);
        var firstResistance = players.ToDictionary(x => x.PlayerId, _ => 0);

        for (var i = 0; i < 12000; i++)
        {
            firstResistance[new KarmicSpyPicker().Pick(players, 2, random)[2].PlayerId]++;
        }

        // The dry player is a spy more often, so they are the first resistance less often, but never more than the others
        Assert.True(firstResistance[players[0].PlayerId] < firstResistance[players[1].PlayerId]);
        Assert.InRange(firstResistance[players[1].PlayerId], 2100, 2700);
    }

    [Fact]
    public void ARoundOfGames_EndingAGame_CountsTheGamesSinceTheSpyRole()
    {
        var game = NewGame(5);
        game.Start(Now, new Random(2));
        var spy = game.Players.First(x => x.Role == ResistanceRole.Spy);
        var resistance = game.Players.First(x => x.Role == ResistanceRole.Resistance);
        resistance.GamesSinceSpy = 4;

        ResistanceFlow.EndGame(game, ResistanceRole.Resistance);

        Assert.Equal(0, spy.GamesSinceSpy);
        Assert.Equal(5, resistance.GamesSinceSpy);
    }

    [Fact]
    public void EndingAGame_CountsTheDealtSide_NotTheSideAfterADefectorSwitched()
    {
        var game = NewGame(5);
        game.Start(Now, new Random(2));
        var dealtSpy = game.Players.First(x => x.InitialRole == ResistanceRole.Spy);
        var dealtResistance = game.Players.First(x => x.InitialRole == ResistanceRole.Resistance);
        dealtSpy.GamesSinceSpy = dealtResistance.GamesSinceSpy = 3;
        dealtSpy.SwitchAllegiance();
        dealtResistance.SwitchAllegiance();

        ResistanceFlow.EndGame(game, ResistanceRole.Spy);

        Assert.Equal(0, dealtSpy.GamesSinceSpy);
        Assert.Equal(4, dealtResistance.GamesSinceSpy);
    }

    [Fact]
    public void TheCount_IsKeptByARestart_AndLeftAloneByAGameThatNeverEnded()
    {
        var game = NewGame(5);
        game.Start(Now, new Random(2));
        ResistanceFlow.EndGame(game, ResistanceRole.Spy);
        var counted = game.Players.ToDictionary(x => x.PlayerId, x => x.GamesSinceSpy);

        game.Restart();
        Assert.Equal(counted, game.Players.ToDictionary(x => x.PlayerId, x => x.GamesSinceSpy));

        game.Start(Now, new Random(3));
        game.Abort();
        Assert.Equal(counted, game.Players.ToDictionary(x => x.PlayerId, x => x.GamesSinceSpy));
    }

    [Fact]
    public void TheCount_IsKeptWhateverThePicking_SoSwitchingToKarmicLaterHasItReady()
    {
        var game = NewGame(5, ResistanceSpyPicking.Default);
        game.Start(Now, new Random(2));

        ResistanceFlow.EndGame(game, ResistanceRole.Spy);

        Assert.Contains(game.Players, x => x.GamesSinceSpy == 1);
    }

    [Fact]
    public void OverAManyGames_TheKarmicPickingKeepsTheSpiesMoreEvenThanTheDefault()
    {
        var karmic = Spread(ResistanceSpyPicking.Karmic);
        var standard = Spread(ResistanceSpyPicking.Default);

        Assert.True(karmic.LongestDryStreak < standard.LongestDryStreak, $"{karmic.LongestDryStreak} vs {standard.LongestDryStreak}");
        Assert.True(karmic.SpyCountRange < standard.SpyCountRange, $"{karmic.SpyCountRange} vs {standard.SpyCountRange}");
    }

    private static (int LongestDryStreak, int SpyCountRange) Spread(ResistanceSpyPicking picking)
    {
        var game = NewGame(7, picking);
        var random = new Random(2026);
        var spyCounts = game.Players.ToDictionary(x => x.PlayerId, _ => 0);
        var longestDry = 0;

        for (var i = 0; i < 300; i++)
        {
            game.Start(Now, random);
            foreach (var spy in game.Players.Where(x => x.Role == ResistanceRole.Spy))
            {
                spyCounts[spy.PlayerId]++;
            }

            ResistanceFlow.EndGame(game, ResistanceRole.Resistance);
            longestDry = Math.Max(longestDry, game.Players.Max(x => x.GamesSinceSpy));
            game.Restart();
        }

        return (longestDry, spyCounts.Values.Max() - spyCounts.Values.Min());
    }
}
