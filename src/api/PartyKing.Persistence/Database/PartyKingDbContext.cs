using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using PartyKing.Domain.Entities.Auth;
using PartyKing.Domain.Entities.Demo;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Domain.Entities.Games.Ringo;
using PartyKing.Domain.Entities.Lyrics;
using PartyKing.Domain.Entities.Playlists;
using PartyKing.Domain.Entities.Queue;
using PartyKing.Domain.Entities.Sessions;
using PartyKing.Domain.Entities.Site;
using PartyKing.Domain.Entities.Slideshow;
using PartyKing.Domain.Entities.Spotify;

namespace PartyKing.Persistence.Database;

public class ReaderDbContext : PartyKingDbContextBase
{
    public ReaderDbContext()
        : base(new DbContextOptions<ReaderDbContext>())
    {
    }

    /// <summary>For a caller that configures the database itself (tests); otherwise the default file is used.</summary>
    public ReaderDbContext(DbContextOptions<ReaderDbContext> options)
        : base(options)
    {
    }
}

public class WriterDbContext : PartyKingDbContextBase
{
    public WriterDbContext()
        : base(new DbContextOptions<WriterDbContext>())
    {
    }

    /// <summary>For a caller that configures the database itself (tests); otherwise the default file is used.</summary>
    public WriterDbContext(DbContextOptions<WriterDbContext> options)
        : base(options)
    {
    }
}

/// <summary>
/// WAL (set once at startup) is safe with synchronous=NORMAL: a power cut can lose the last commits but never corrupts
/// the file, and a write no longer waits for an fsync. The setting belongs to the connection, so it is applied on every open.
/// </summary>
internal sealed class SynchronousNormalInterceptor : DbConnectionInterceptor
{
    public static readonly SynchronousNormalInterceptor Instance = new();

    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData)
    {
        using var command = connection.CreateCommand();
        command.CommandText = "PRAGMA synchronous=NORMAL;";
        command.ExecuteNonQuery();
    }

    public override async Task ConnectionOpenedAsync(
        DbConnection connection, ConnectionEndEventData eventData, CancellationToken cancellationToken = default)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = "PRAGMA synchronous=NORMAL;";
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
}

public class PartyKingDbContextBase : DbContext
{
    /// <summary>Environment variable that overrides the SQLite file location (defaults to PartyKing.db in the working directory).</summary>
    public const string DatabasePathVariable = "PARTYKING_DATABASE_PATH";

    protected PartyKingDbContextBase(DbContextOptions options) : base(options)
    {
    }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        // Options given by the caller (tests) win over the default file
        if (optionsBuilder.IsConfigured)
        {
            return;
        }

        optionsBuilder
            .UseSqlite(
                $"Data Source={Environment.GetEnvironmentVariable(DatabasePathVariable) ?? "PartyKing.db"};"
                + $"Default Timeout={LockTimeoutSeconds}")
            .AddInterceptors(SynchronousNormalInterceptor.Instance);
    }

    /// <summary>
    /// How long a command waits for a lock before failing. The default is 30 s, longer than nginx waits for the API
    /// (15 s), so a blocked request would hang until a 504 instead of failing at once and freeing its thread.
    /// </summary>
    private const int LockTimeoutSeconds = 3;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PartyKingDbContextBase).Assembly);
    }

    public DbSet<SlideshowImage> Images { get; set; } = null!;
    public DbSet<SlideshowSettings> SlideshowSettings { get; set; } = null!;
    public DbSet<SpotifyProfile> SpotifyProfiles { get; set; } = null!;
    public DbSet<QueueItem> QueueItems { get; set; } = null!;
    public DbSet<Session> Sessions { get; set; } = null!;
    public DbSet<SavedPlaylist> SavedPlaylists { get; set; } = null!;
    public DbSet<OAuthState> OAuthStates { get; set; } = null!;
    public DbSet<DemoSession> DemoSessions { get; set; } = null!;
    public DbSet<LyricsOffset> LyricsOffsets { get; set; } = null!;
    public DbSet<RingoGame> RingoGames { get; set; } = null!;
    public DbSet<RingoFlip> RingoFlips { get; set; } = null!;
    public DbSet<RingoPlayer> RingoPlayers { get; set; } = null!;
    public DbSet<ResistanceGame> ResistanceGames { get; set; } = null!;
    public DbSet<ResistancePlayer> ResistancePlayers { get; set; } = null!;
    public DbSet<ResistanceMissionResult> ResistanceMissionResults { get; set; } = null!;
    public DbSet<ResistancePlotCard> ResistancePlotCards { get; set; } = null!;
    public DbSet<ResistanceGameRecord> ResistanceGameRecords { get; set; } = null!;
    public DbSet<ResistanceGameRecordPlayer> ResistanceGameRecordPlayers { get; set; } = null!;
    public DbSet<SiteSettings> SiteSettings { get; set; } = null!;
}