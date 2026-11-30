using PartyKing.Application.Games.Services.Resistance;
using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Application.Tests;

/// <summary>What the summary service makes of the finished games of a lobby.</summary>
public class ResistanceSummaryServiceTests : ResistanceServiceTestBase
{
    private readonly ResistanceSummaryService _summary;

    public ResistanceSummaryServiceTests()
    {
        _summary = new ResistanceSummaryService(_games);
    }

    /// <summary>Ends the started game for the spies by five rejected teams, through the game itself.</summary>
    private async Task EndGameAsync()
    {
        var game = (await _games.GetAsync(_id, CancellationToken.None))!;
        for (var round = 0; round < ResistanceRules.MaxRejectedTeams; round++)
        {
            var team = game.Players.Take(game.Rules.TeamSize(game.Players.Count, game.MissionNumber)).Select(x => x.PlayerId).ToList();
            Assert.Null(game.SelectTeam(game.LeaderPlayerId, team).Failure);
            game.Players.ForEach(x => game.Vote(x.PlayerId, approve: false));
        }

        Assert.Equal(ResistancePhase.GameOver, game.Phase);
    }

    [Fact]
    public async Task WithoutAGame_ItIsNotFound()
    {
        var result = await _summary.GetAsync(_id, CancellationToken.None);

        Assert.True(result.IsError);
        Assert.Equal(ResistanceErrors.NoGame, result.FirstError);
    }

    [Fact]
    public async Task ALobbyWithoutAFinishedGame_ListsItsPlayersWithNothingCounted()
    {
        await OpenGameAndJoinAsync(5);

        var result = (await _summary.GetAsync(_id, CancellationToken.None)).Value;

        Assert.Equal(0, result.GamesPlayed);
        Assert.Equal(5, result.Players.Count);
        Assert.All(result.Players, x => Assert.True(x.IsSeated));
        Assert.All(result.Players, x => Assert.Equal(0, x.Games));
    }

    [Fact]
    public async Task AFinishedGame_IsCountedPerPlayer()
    {
        await OpenGameAndJoinAsync(5);
        await _roundService.StartAsync(_id, Host, CancellationToken.None);
        await EndGameAsync();

        var result = (await _summary.GetAsync(_id, CancellationToken.None)).Value;

        Assert.Equal(1, result.GamesPlayed);
        Assert.Equal(0, result.ResistanceWins);
        Assert.Equal(1, result.SpyWins);
        Assert.All(result.Players, x => Assert.Equal(1, x.Games));
        Assert.Equal(2, result.Players.Sum(x => x.AsSpy));
        Assert.Equal(3, result.Players.Sum(x => x.AsResistance));
        Assert.Equal(2, result.Players.Sum(x => x.WinsAsSpy));
        Assert.Equal(0, result.Players.Sum(x => x.WinsAsResistance));
        Assert.Equal(0, result.Players.Sum(x => x.SwitchedSides));
    }

    [Fact]
    public async Task TheSummary_NeverShowsTheRolesOfAGameThatIsStillRunning()
    {
        await OpenGameAndJoinAsync(5);
        await _roundService.StartAsync(_id, Host, CancellationToken.None);

        var result = (await _summary.GetAsync(_id, CancellationToken.None)).Value;

        Assert.Equal(0, result.GamesPlayed);
        Assert.All(result.Players, x => Assert.Equal(0, x.AsSpy + x.AsResistance));
    }
}
