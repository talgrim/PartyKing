using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PartyKing.Domain.Entities.Site;
using PartyKing.Infrastructure.Repositories;
using PartyKing.Persistence.Database;

namespace PartyKing.Application.Tests;

/// <summary>The single-row site settings against a real SQLite file.</summary>
public class SiteSettingsRepositoryTests : IAsyncLifetime
{
    private static readonly CancellationToken Ct = CancellationToken.None;

    private readonly string _directory = Path.Combine(Path.GetTempPath(), $"partyking-tests-{Guid.NewGuid():N}");
    private string ConnectionString => $"Data Source={Path.Combine(_directory, "PartyKing.db")}";
    private ServiceProvider _provider = null!;
    private SiteSettingsRepository _repository = null!;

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
        }

        _repository = new SiteSettingsRepository(
            _provider.GetRequiredService<IDbContextFactory<ReaderDbContext>>(), writer);
    }

    public async Task DisposeAsync()
    {
        await _provider.DisposeAsync();
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        Directory.Delete(_directory, recursive: true);
    }

    private async Task<int> RowCountAsync()
    {
        var writer = _provider.GetRequiredService<IDbContextFactory<WriterDbContext>>();
        await using var dbContext = await writer.CreateDbContextAsync();

        return await dbContext.SiteSettings.CountAsync();
    }

    [Fact]
    public async Task WithoutARow_TheDefaultsApply()
    {
        var settings = await _repository.GetAsync(Ct);

        Assert.Equal(SiteSettings.DefaultPlotWindowTimeoutSeconds, settings.PlotWindowTimeoutSeconds);
        Assert.Equal(0, await RowCountAsync());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(10)]
    [InlineData(600)]
    public async Task ChangingTheTimeout_CreatesTheRowOnce_AndKeepsTheValue(int seconds)
    {
        Assert.Equal(SiteSettingsFailure.None, await _repository.ChangePlotWindowTimeoutAsync(seconds, Ct));
        Assert.Equal(SiteSettingsFailure.None, await _repository.ChangePlotWindowTimeoutAsync(seconds, Ct));

        Assert.Equal(seconds, (await _repository.GetAsync(Ct)).PlotWindowTimeoutSeconds);
        Assert.Equal(1, await RowCountAsync());
    }

    [Fact]
    public async Task ChangingTheTimeoutAgain_ReplacesTheValue()
    {
        await _repository.ChangePlotWindowTimeoutAsync(30, Ct);
        await _repository.ChangePlotWindowTimeoutAsync(90, Ct);

        Assert.Equal(90, (await _repository.GetAsync(Ct)).PlotWindowTimeoutSeconds);
        Assert.Equal(1, await RowCountAsync());
    }

    [Theory]
    [InlineData(1)]
    [InlineData(9)]
    [InlineData(601)]
    [InlineData(-5)]
    public async Task ARefusedTimeout_SavesNothing(int seconds)
    {
        Assert.Equal(SiteSettingsFailure.InvalidPlotWindowTimeout, await _repository.ChangePlotWindowTimeoutAsync(seconds, Ct));

        Assert.Equal(0, await RowCountAsync());
        Assert.Equal(SiteSettings.DefaultPlotWindowTimeoutSeconds, (await _repository.GetAsync(Ct)).PlotWindowTimeoutSeconds);
    }
}
