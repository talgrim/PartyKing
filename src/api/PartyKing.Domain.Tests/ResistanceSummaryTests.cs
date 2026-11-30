using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Domain.Tests;

/// <summary>What <see cref="ResistanceSummary"/> counts from the finished games of a lobby, with no database.</summary>
public class ResistanceSummaryTests
{
    private static readonly DateTimeOffset Start = new(2026, 11, 30, 20, 0, 0, TimeSpan.Zero);

    private static readonly Guid Ann = Guid.NewGuid();
    private static readonly Guid Bob = Guid.NewGuid();
    private static readonly Guid Cleo = Guid.NewGuid();

    private static ResistanceGameRecordPlayer Row(
        Guid id, string name, ResistanceRole initial, ResistanceRole final, ResistanceRole winner)
    {
        return new ResistanceGameRecordPlayer
        {
            PlayerId = id,
            Name = name,
            InitialRole = initial,
            FinalRole = final,
            Won = final == winner,
        };
    }

    private static ResistanceGameRecord Game(int minutes, ResistanceRole winner, params ResistanceGameRecordPlayer[] players)
    {
        return new ResistanceGameRecord
        {
            Id = Guid.NewGuid(),
            StartedAt = Start.AddMinutes(minutes),
            Winner = winner,
            Players = [.. players],
        };
    }

    private static ResistanceSeatedPlayer Seat(Guid id, string name, int order) => new(id, name, order);

    [Fact]
    public void WithoutGames_NobodyHasPlayedAndThePlayersWhoSitStillShow()
    {
        var summary = ResistanceSummary.Of(new ResistanceSummarySource([], [Seat(Ann, "Ann", 0)]));

        Assert.Equal(0, summary.GamesPlayed);
        var ann = Assert.Single(summary.Players);
        Assert.True(ann.IsSeated);
        Assert.Equal(0, ann.Games);
    }

    [Fact]
    public void TheLobbyTotals_CountTheGamesAndWhoWonThem()
    {
        var games = new[]
        {
            Game(0, ResistanceRole.Spy, Row(Ann, "Ann", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy)),
            Game(30, ResistanceRole.Resistance, Row(Ann, "Ann", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Resistance)),
            Game(60, ResistanceRole.Spy, Row(Ann, "Ann", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy)),
        };

        var summary = ResistanceSummary.Of(new ResistanceSummarySource(games, [Seat(Ann, "Ann", 0)]));

        Assert.Equal(3, summary.GamesPlayed);
        Assert.Equal(1, summary.ResistanceWins);
        Assert.Equal(2, summary.SpyWins);
    }

    [Fact]
    public void ThePlayerCounts_SplitTheDealtSideTheFinalSideAndTheWinsPerFinalSide()
    {
        var games = new[]
        {
            Game(0, ResistanceRole.Resistance, Row(Ann, "Ann", ResistanceRole.Resistance, ResistanceRole.Resistance, ResistanceRole.Resistance)),
            Game(30, ResistanceRole.Spy, Row(Ann, "Ann", ResistanceRole.Resistance, ResistanceRole.Spy, ResistanceRole.Spy)),
            Game(60, ResistanceRole.Resistance, Row(Ann, "Ann", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Resistance)),
            Game(90, ResistanceRole.Resistance, Row(Ann, "Ann", ResistanceRole.Spy, ResistanceRole.Resistance, ResistanceRole.Resistance)),
        };

        var ann = ResistanceSummary.Of(new ResistanceSummarySource(games, [Seat(Ann, "Ann", 0)])).Players.Single();

        Assert.Equal(4, ann.Games);
        Assert.Equal(2, ann.AsResistance);
        Assert.Equal(2, ann.AsSpy);
        Assert.Equal(2, ann.EndedAsResistance);
        Assert.Equal(2, ann.EndedAsSpy);
        Assert.Equal(2, ann.WinsAsResistance);
        Assert.Equal(1, ann.WinsAsSpy);
        Assert.Equal(2, ann.SwitchedSides);
    }

    [Fact]
    public void APlayerWhoWasNotInAGame_DoesNotCountItAsTheirs()
    {
        var games = new[]
        {
            Game(0, ResistanceRole.Spy,
                Row(Ann, "Ann", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy),
                Row(Bob, "Bob", ResistanceRole.Resistance, ResistanceRole.Resistance, ResistanceRole.Spy)),
            Game(30, ResistanceRole.Resistance, Row(Ann, "Ann", ResistanceRole.Resistance, ResistanceRole.Resistance, ResistanceRole.Resistance)),
        };

        var summary = ResistanceSummary.Of(new ResistanceSummarySource(games, [Seat(Ann, "Ann", 0), Seat(Bob, "Bob", 1)]));

        Assert.Equal(2, summary.Players[0].Games);
        Assert.Equal(1, summary.Players[1].Games);
        Assert.Equal(2, summary.GamesPlayed);
    }

    [Fact]
    public void TheSeatedPlayers_ComeFirstInSeatingOrder_ThenThePlayersWhoLeftByName()
    {
        var games = new[]
        {
            Game(0, ResistanceRole.Spy,
                Row(Cleo, "Cleo", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy),
                Row(Bob, "bob", ResistanceRole.Resistance, ResistanceRole.Resistance, ResistanceRole.Spy),
                Row(Ann, "Ann", ResistanceRole.Resistance, ResistanceRole.Resistance, ResistanceRole.Spy)),
        };
        var newcomer = Guid.NewGuid();
        var seated = new[] { Seat(newcomer, "Zed", 0), Seat(Ann, "Ann", 1) };

        var players = ResistanceSummary.Of(new ResistanceSummarySource(games, seated)).Players;

        Assert.Equal(["Zed", "Ann", "bob", "Cleo"], players.Select(x => x.Name));
        Assert.Equal([true, true, false, false], players.Select(x => x.IsSeated));
        Assert.Equal(0, players[0].Games);
    }

    [Fact]
    public void ThePlayerWhoLeft_KeepsTheNameOfTheirLatestGame_AndASeatedPlayerTheNameTheySitUnder()
    {
        var games = new[]
        {
            Game(30, ResistanceRole.Spy, Row(Bob, "Robert", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy)),
            Game(0, ResistanceRole.Spy, Row(Bob, "Bob", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy)),
            Game(60, ResistanceRole.Spy, Row(Ann, "Ann", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy)),
        };

        var players = ResistanceSummary.Of(new ResistanceSummarySource(games, [Seat(Ann, "Annie", 0)])).Players;

        Assert.Equal("Annie", players[0].Name);
        Assert.Equal("Robert", players[1].Name);
    }

    [Fact]
    public void APlayerWhoWasKickedAndJoinedAgain_IsANewPlayerWithTheOldOneLeftBehind()
    {
        var oldBob = Guid.NewGuid();
        var newBob = Guid.NewGuid();
        var games = new[]
        {
            Game(0, ResistanceRole.Spy, Row(oldBob, "Bob", ResistanceRole.Spy, ResistanceRole.Spy, ResistanceRole.Spy)),
        };

        var players = ResistanceSummary.Of(new ResistanceSummarySource(games, [Seat(newBob, "Bob", 0)])).Players;

        Assert.Equal(2, players.Count);
        Assert.Equal(0, players.Single(x => x.PlayerId == newBob).Games);
        Assert.False(players.Single(x => x.PlayerId == oldBob).IsSeated);
        Assert.Equal(1, players.Single(x => x.PlayerId == oldBob).Games);
    }
}
