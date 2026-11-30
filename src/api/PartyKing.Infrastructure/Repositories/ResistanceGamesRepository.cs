using PartyKing.Application.Events;
using PartyKing.Application.Site.Services;
using PartyKing.Application.System;
using PartyKing.Domain.Repositories;
using Microsoft.EntityFrameworkCore;
using PartyKing.Domain.Entities.Games.Base;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Infrastructure.Metrics;
using PartyKing.Persistence.Database;

namespace PartyKing.Infrastructure.Repositories;

internal class ResistanceGamesRepository
    : LobbyGamesRepository<ResistanceGame, ResistancePlayer>, IResistanceGamesRepository
{
    private readonly IDbContextFactory<ReaderDbContext> _readerFactory;
    private readonly ISiteSettingsService _siteSettings;
    private readonly IDateTimeProvider _clock;

    public ResistanceGamesRepository(
        IDbContextFactory<ReaderDbContext> readerFactory,
        IDbContextFactory<WriterDbContext> writerFactory,
        RepositoryMetrics metrics,
        IDomainEventDispatcher dispatcher,
        ISiteSettingsService siteSettings,
        IDateTimeProvider clock)
        : base(readerFactory, writerFactory, metrics, dispatcher)
    {
        _readerFactory = readerFactory;
        _siteSettings = siteSettings;
        _clock = clock;
    }

    /// <summary>
    /// Every action that changed the game also starts the clock of a window it opened (see
    /// <see cref="ResistanceGame.ArmPlotWindow"/>), in the same save: the flow opens windows without knowing the time
    /// or the site-wide timeout, and this is the one place all actions pass through.
    /// </summary>
    public override async Task<TResult> UpdateAsync<TResult>(
        Guid sessionId,
        string operation,
        TResult noGame,
        Func<ResistanceGame, TResult> action,
        CancellationToken cancellationToken)
    {
        var siteTimeoutSeconds = await _siteSettings.GetPlotWindowTimeoutSecondsAsync(cancellationToken);

        return await base.UpdateAsync(
            sessionId,
            operation,
            noGame,
            game =>
            {
                var result = action(game);
                if (result.Changed)
                {
                    game.ArmPlotWindow(_clock.UtcNow, siteTimeoutSeconds);
                }

                return result;
            },
            cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> ListExpiredPlotWindowsAsync(
        DateTimeOffset now, CancellationToken cancellationToken)
    {
        await using var dbContext = await _readerFactory.CreateDbContextAsync(cancellationToken);

        // The deadlines are compared here: only the games inside a window with a timeout have one, so the list is tiny
        var open = await dbContext.ResistanceGames
            .AsNoTracking()
            .Where(x => x.PlotWindowDeadline != null)
            .Select(x => new { x.SessionId, x.PlotWindowDeadline })
            .ToListAsync(cancellationToken);

        return open.Where(x => x.PlotWindowDeadline <= now).Select(x => x.SessionId).ToList();
    }

    protected override IQueryable<ResistanceGame> Games(PartyKingDbContextBase dbContext)
    {
        // Split, so the three collections don't multiply into players x results x cards rows
        return dbContext.ResistanceGames
            .Include(x => x.Players)
            .Include(x => x.MissionResults)
            .Include(x => x.PlotCards)
            .AsSplitQuery();
    }

    protected override GameKind Kind => GameKind.Resistance;

    /// <summary>
    /// One projection, no game graph and no shared read: the lobby is fetched by every tab on its own pushes and
    /// needs four fields. <c>StartedAt != null</c> is <c>IsStarted</c> (the property itself is not mapped).
    /// </summary>
    public async Task<ResistanceLobbyState?> GetLobbyAsync(
        Guid sessionId, Guid? playerId, Guid? playerStamp, CancellationToken cancellationToken)
    {
        await using var dbContext = await CreateReaderAsync(cancellationToken);

        return await dbContext.ResistanceGames
            .AsNoTracking()
            .Where(x => x.SessionId == sessionId)
            .Select(x => new ResistanceLobbyState(
                x.CreatedAt,
                x.IsOpen,
                x.StartedAt != null,
                playerId != null && x.Players.Any(p => p.PlayerId == playerId && p.ClaimStamp == playerStamp)))
            .FirstOrDefaultAsync(cancellationToken);
    }

    /// <summary>
    /// The finished games with their players and the players who sit in the lobby now, on the reader. Two small queries
    /// and no game graph: the game reads never load the finished games, and a lobby that plays all evening has many.
    /// </summary>
    public async Task<ResistanceSummarySource?> GetSummarySourceAsync(
        Guid sessionId, CancellationToken cancellationToken)
    {
        await using var dbContext = await CreateReaderAsync(cancellationToken);

        var exists = await dbContext.ResistanceGames
            .AsNoTracking()
            .AnyAsync(x => x.SessionId == sessionId, cancellationToken);
        if (!exists)
        {
            return null;
        }

        var seated = await dbContext.ResistancePlayers
            .AsNoTracking()
            .Where(x => x.SessionId == sessionId)
            .OrderBy(x => x.Order)
            .Select(x => new ResistanceSeatedPlayer(x.PlayerId, x.Name, x.Order))
            .ToListAsync(cancellationToken);
        var games = await dbContext.ResistanceGameRecords
            .AsNoTracking()
            .Where(x => x.SessionId == sessionId)
            .Include(x => x.Players)
            .AsSplitQuery()
            .ToListAsync(cancellationToken);

        // Not ordered here: SQLite can't sort a DateTimeOffset, and ResistanceSummary orders the games itself
        return new ResistanceSummarySource(games, seated);
    }

    protected override DbSet<ResistanceGame> Table(PartyKingDbContextBase dbContext) => dbContext.ResistanceGames;

    protected override DbSet<ResistancePlayer> PlayersOf(PartyKingDbContextBase dbContext) =>
        dbContext.ResistancePlayers;
}
