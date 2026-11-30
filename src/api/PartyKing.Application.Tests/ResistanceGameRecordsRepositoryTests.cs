using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PartyKing.Application.Events;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Domain.Entities.Sessions;
using PartyKing.Infrastructure.Metrics;
using PartyKing.Infrastructure.Repositories;
using PartyKing.Persistence.Database;

namespace PartyKing.Application.Tests;

/// <summary>
/// The records of the finished games against a real SQLite file: they are added by the save of the action that ends the
/// game, survive a restart, are not loaded with the game and go away with it.
/// </summary>
public class ResistanceGameRecordsRepositoryTests : IAsyncLifetime
{
    private const int PlayerCount = 5;

    private readonly RepositoryMetrics _metrics = new();
    private readonly string _directory = Path.Combine(Path.GetTempPath(), $"partyking-tests-{Guid.NewGuid():N}");
    private string ConnectionString => $"Data Source={Path.Combine(_directory, "PartyKing.db")}";
    private ServiceProvider _provider = null!;
    private ResistanceGamesRepository _repository = null!;
    private Guid _sessionId;

    public async Task InitializeAsync()
    {
        Directory.CreateDirectory(_directory);

        _provider = new ServiceCollection()
            .AddDbContextFactory<WriterDbContext>(options => options.UseSqlite(ConnectionString))
            .AddDbContextFactory<ReaderDbContext>(options => options.UseSqlite(ConnectionString))
            .BuildServiceProvider();

        var writer = _provider.GetRequiredService<IDbContextFactory<WriterDbContext>>();
        await using (var dbContext = await writer.CreateDbContextAsync())
        {
            await dbContext.Database.MigrateAsync();

            var session = new Session(Guid.NewGuid(), "ABC123", "Party", "hash", DateTime.UtcNow);
            _sessionId = session.Id;
            dbContext.Sessions.Add(session);
            await dbContext.SaveChangesAsync();
        }

        _repository = new ResistanceGamesRepository(
            _provider.GetRequiredService<IDbContextFactory<ReaderDbContext>>(),
            writer, _metrics, new NullDomainEventDispatcher(), new FakeSiteSettingsService(), new FakeClock());

        var game = new ResistanceGame { SessionId = _sessionId, CreatedAt = DateTimeOffset.UtcNow, IsOpen = true };
        for (var i = 0; i < PlayerCount; i++)
        {
            game.Players.Add(new ResistancePlayer
            {
                SessionId = _sessionId,
                PlayerId = Guid.NewGuid(),
                Name = $"Player {i}",
                NormalizedName = $"player {i}",
                Order = i,
            });
        }

        Assert.True(await _repository.TryCreateAsync(game, CancellationToken.None));
    }

    public async Task DisposeAsync()
    {
        _metrics.Dispose();
        await _provider.DisposeAsync();
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        Directory.Delete(_directory, recursive: true);
    }

    private Task<ResistanceOutcome> UpdateAsync(string operation, Func<ResistanceGame, ResistanceOutcome> action)
    {
        return _repository.UpdateAsync(_sessionId, operation, ResistanceOutcome.NoGame, action, CancellationToken.None);
    }

    private async Task StartAsync()
    {
        Assert.Null((await UpdateAsync("StartAsync", game => game.Start(DateTimeOffset.UtcNow, Random.Shared))).Failure);
    }

    /// <summary>Rejects teams until the fifth ends the game for the spies, one save per action like the services do.</summary>
    private async Task EndByRejectionsAsync()
    {
        for (var round = 0; round < ResistanceRules.MaxRejectedTeams; round++)
        {
            var game = (await _repository.GetAsync(_sessionId, CancellationToken.None))!;
            var team = game.Players.OrderBy(x => x.Order).Take(game.Rules.TeamSize(PlayerCount, game.MissionNumber)).Select(x => x.PlayerId).ToList();
            Assert.Null((await UpdateAsync("SelectTeamAsync", g => g.SelectTeam(g.LeaderPlayerId, team))).Failure);
            foreach (var player in game.Players.OrderBy(x => x.Order))
            {
                Assert.Null((await UpdateAsync("VoteAsync", g => g.Vote(player.PlayerId, approve: false))).Failure);
            }
        }
    }

    private async Task<ResistanceSummarySource> SummarySourceAsync()
    {
        return (await _repository.GetSummarySourceAsync(_sessionId, CancellationToken.None))!;
    }

    [Fact]
    public async Task AGameThatEnds_IsRecordedByTheSaveOfTheActionThatEndedIt()
    {
        await StartAsync();

        await EndByRejectionsAsync();

        var source = await SummarySourceAsync();
        var record = Assert.Single(source.Games);
        Assert.Equal(ResistanceRole.Spy, record.Winner);
        Assert.Equal(PlayerCount, record.Players.Count);
        Assert.All(record.Players, x => Assert.StartsWith("Player ", x.Name));
        Assert.Equal(source.Seated.Select(x => x.PlayerId).Order(), record.Players.Select(x => x.PlayerId).Order());
    }

    [Fact]
    public async Task TheRecords_SurviveTheRestart_AndEachGameThatEndsAddsOne()
    {
        await StartAsync();
        await EndByRejectionsAsync();
        var first = Assert.Single((await SummarySourceAsync()).Games);

        Assert.Null((await UpdateAsync("RestartAsync", game => game.Restart())).Failure);
        Assert.Single((await SummarySourceAsync()).Games);

        await StartAsync();
        await EndByRejectionsAsync();

        var games = (await SummarySourceAsync()).Games.OrderBy(x => x.StartedAt.UtcTicks).ToList();
        Assert.Equal(2, games.Count);
        Assert.Equal(first.Id, games[0].Id);
        Assert.NotEqual(first.Id, games[1].Id);
        Assert.Equal(PlayerCount * 2, games.Sum(x => x.Players.Count));
    }

    [Fact]
    public async Task AbortingAGameInProgress_LeavesNoRecord()
    {
        await StartAsync();

        Assert.Null((await UpdateAsync("AbortAsync", game => game.Abort())).Failure);

        Assert.Empty((await SummarySourceAsync()).Games);
    }

    [Fact]
    public async Task TheGameQueries_DoNotLoadTheRecords_ButTheLaterSavesKeepThem()
    {
        await StartAsync();
        await EndByRejectionsAsync();

        var game = (await _repository.GetAsync(_sessionId, CancellationToken.None))!;
        Assert.Empty(game.FinishedGames);

        await UpdateAsync("RestartAsync", g => g.Restart());
        Assert.Single((await SummarySourceAsync()).Games);
    }

    [Fact]
    public async Task TheDealtSide_IsStoredWithThePlayer_AndClearedByTheRestart()
    {
        await StartAsync();

        var started = (await _repository.GetAsync(_sessionId, CancellationToken.None))!;
        Assert.All(started.Players, x => Assert.Equal(x.Role, x.InitialRole));
        Assert.All(started.Players, x => Assert.NotNull(x.InitialRole));

        await EndByRejectionsAsync();
        await UpdateAsync("RestartAsync", game => game.Restart());

        var restarted = (await _repository.GetAsync(_sessionId, CancellationToken.None))!;
        Assert.All(restarted.Players, x => Assert.Null(x.InitialRole));
    }

    [Fact]
    public async Task AKickedPlayer_StaysInTheRecordsOfTheGamesTheyPlayed()
    {
        await StartAsync();
        await EndByRejectionsAsync();
        await UpdateAsync("RestartAsync", game => game.Restart());
        var kicked = (await _repository.GetAsync(_sessionId, CancellationToken.None))!.Players.First();

        await _repository.KickAsync(_sessionId, kicked.PlayerId, CancellationToken.None);

        var source = await SummarySourceAsync();
        Assert.DoesNotContain(source.Seated, x => x.PlayerId == kicked.PlayerId);
        var row = Assert.Single((Assert.Single(source.Games)).Players, x => x.PlayerId == kicked.PlayerId);
        Assert.Equal(kicked.Name, row.Name);
        var summary = ResistanceSummary.Of(source);
        Assert.False(summary.Players.Single(x => x.PlayerId == kicked.PlayerId).IsSeated);
    }

    [Fact]
    public async Task DeletingTheGame_DeletesItsRecords()
    {
        await StartAsync();
        await EndByRejectionsAsync();

        Assert.True(await _repository.DeleteAsync(_sessionId, CancellationToken.None));

        Assert.Null(await _repository.GetSummarySourceAsync(_sessionId, CancellationToken.None));
        var reader = _provider.GetRequiredService<IDbContextFactory<ReaderDbContext>>();
        await using var dbContext = await reader.CreateDbContextAsync();
        Assert.Empty(await dbContext.ResistanceGameRecords.ToListAsync());
        Assert.Empty(await dbContext.ResistanceGameRecordPlayers.ToListAsync());
    }

    [Fact]
    public async Task WithoutAGame_TheSummarySourceIsNull()
    {
        Assert.Null(await _repository.GetSummarySourceAsync(Guid.NewGuid(), CancellationToken.None));
    }

    [Fact]
    public async Task ALobbyThatNeverFinishedAGame_HasAnEmptySourceWithItsPlayers()
    {
        var source = await SummarySourceAsync();

        Assert.Empty(source.Games);
        Assert.Equal(PlayerCount, source.Seated.Count);
        Assert.Equal(Enumerable.Range(0, PlayerCount), source.Seated.Select(x => x.Order));
    }
}
