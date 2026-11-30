using PartyKing.Domain.Repositories;
using ErrorOr;
using Microsoft.AspNetCore.DataProtection;
using PartyKing.Application.Events;
using PartyKing.Application.Games.Services.Base;
using PartyKing.Application.Ports;
using PartyKing.Application.Queue.Services;
using PartyKing.Application.Realtime;
using PartyKing.Application.Sessions;
using PartyKing.Application.Sessions.Services;
using PartyKing.Application.Site.Services;
using PartyKing.Application.Slideshow.Models;
using PartyKing.Application.Slideshow.Services;
using PartyKing.Application.Spotify.Services;
using PartyKing.Application.System;
using PartyKing.Contract.V1.Games.Resistance;
using PartyKing.Contract.V1.Lyrics;
using PartyKing.Contract.V1.Player;
using PartyKing.Contract.V1.Queue;
using PartyKing.Contract.V1.Site;
using PartyKing.Contract.V1.Slideshow;
using PartyKing.Domain.Entities.Demo;
using PartyKing.Domain.Entities.Playlists;
using PartyKing.Domain.Entities.Queue;
using PartyKing.Domain.Entities.Sessions;
using PartyKing.Domain.Entities.Spotify;
using PartyKing.Domain.Enums;
using PartyKing.Domain.Events;
using PartyKing.Domain.Events.Sessions;
using PartyKing.Domain.Results;

namespace PartyKing.Application.Tests;

internal class FakeClock : IDateTimeProvider
{
    public DateTimeOffset UtcNow { get; set; } = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    public void Advance(TimeSpan by) => UtcNow += by;
}

/// <summary>The site settings with a value the test sets; a change is kept like the real one does.</summary>
internal class FakeSiteSettingsService : ISiteSettingsService
{
    public int PlotWindowTimeoutSeconds { get; set; } = 60;

    public Task<SiteSettingsDto> GetAsync(CancellationToken cancellationToken) =>
        Task.FromResult(new SiteSettingsDto(PlotWindowTimeoutSeconds));

    public Task<int> GetPlotWindowTimeoutSecondsAsync(CancellationToken cancellationToken) =>
        Task.FromResult(PlotWindowTimeoutSeconds);

    public Task<ErrorOr<SiteSettingsDto>> ChangeAsync(
        ChangeSiteSettingsRequestDto request, CancellationToken cancellationToken)
    {
        PlotWindowTimeoutSeconds = request.PlotWindowTimeoutSeconds;

        return Task.FromResult<ErrorOr<SiteSettingsDto>>(new SiteSettingsDto(PlotWindowTimeoutSeconds));
    }
}

/// <summary>Keeps the mails it is asked to send; with <see cref="Failure"/> set it refuses them, like a provider that is down.</summary>
internal class FakeMailClient : IMailClient
{
    public List<MailMessage> Sent { get; } = [];

    /// <summary>How many times sending was tried, also when it failed.</summary>
    public int Attempts { get; private set; }

    public Exception? Failure { get; set; }

    public Task SendAsync(MailMessage message, CancellationToken cancellationToken)
    {
        Attempts++;

        if (Failure is not null)
        {
            return Task.FromException(Failure);
        }

        Sent.Add(message);

        return Task.CompletedTask;
    }
}

/// <summary>Hands every action a new <see cref="Random"/> from the same seed.</summary>
internal class FakeRandomProvider(int seed) : IRandomProvider
{
    public Random Create() => new(seed);
}

internal class FakeSessionsRepository : ISessionsRepository
{
    private readonly List<Session> _sessions = [];

    /// <summary>Receives the events a change raised, like the real repository's dispatcher; none by default.</summary>
    public IDomainEventDispatcher? Events { get; set; }

    private Task DispatchAsync(IReadOnlyCollection<IDomainEvent> events)
    {
        return Events is null || events.Count == 0
            ? Task.CompletedTask
            : Events.DispatchAsync(events, CancellationToken.None);
    }

    public Session AddSession(string? hostProfileId = null, string passwordHash = "hash")
    {
        var session = new Session(Guid.NewGuid(), "ABC123", "Party", passwordHash, DateTime.UtcNow) { HostProfileId = hostProfileId };
        _sessions.Add(session);
        return session;
    }

    public Task<Session?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult(_sessions.FirstOrDefault(x => x.Id == id));

    public Task<bool> TryAddAsync(Session session, CancellationToken cancellationToken)
    {
        _sessions.Add(session);
        return Task.FromResult(true);
    }

    public async Task<bool> UpdatePasswordHashAsync(Guid id, string passwordHash, CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is not null)
        {
            session.ChangePassword(passwordHash);
            await DispatchAsync(session.DrainEvents());
        }

        return session is not null;
    }

    public Task<IReadOnlyList<Session>> GetAllAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Session>>(_sessions.ToList());
    public List<(Guid Id, string Name)> Renamed { get; } = [];

    public async Task<SessionRenameResult> RenameAsync(Guid id, string? name, CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is null)
        {
            return SessionRenameResult.SessionNotFound;
        }

        var failure = session.Rename(name);
        if (failure != SessionNameFailure.None)
        {
            return failure == SessionNameFailure.Empty ? SessionRenameResult.NameEmpty : SessionRenameResult.NameTooLong;
        }

        Renamed.Add((id, session.Name));
        await DispatchAsync(session.DrainEvents());

        return SessionRenameResult.Renamed;
    }
    public List<(Guid Id, string? PlaylistId, string? Name, bool Shuffle)> FallbackPlaylistSet { get; } = [];
    public List<(Guid Id, int Cursor)> FallbackCursorSet { get; } = [];
    public List<(Guid Id, Guid SavedPlaylistId, string Name, bool Shuffle)> FallbackSavedPlaylistSet { get; } = [];

    public async Task<bool> SetFallbackPlaylistAsync(
        Guid id,
        string? playlistId,
        string? playlistName,
        bool shuffle,
        CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is not null)
        {
            if (playlistId is null)
            {
                session.ClearFallbackPlaylist();
            }
            else
            {
                session.SetFallbackPlaylist(playlistId, playlistName, shuffle);
            }

            FallbackPlaylistSet.Add((id, playlistId, playlistName, shuffle));
            await DispatchAsync(session.DrainEvents());
        }

        return session is not null;
    }

    public async Task<bool> SetFallbackSavedPlaylistAsync(
        Guid id,
        Guid savedPlaylistId,
        string playlistName,
        bool shuffle,
        CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is not null)
        {
            session.SetFallbackSavedPlaylist(savedPlaylistId, playlistName, shuffle);
            FallbackSavedPlaylistSet.Add((id, savedPlaylistId, playlistName, shuffle));
            await DispatchAsync(session.DrainEvents());
        }

        return session is not null;
    }

    public Task<bool> SetFallbackSavedCursorAsync(
        Guid id,
        Guid savedPlaylistId,
        int expectedCursor,
        int cursor,
        CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        var matches = session is not null
            && session.FallbackSavedPlaylistId == savedPlaylistId
            && session.FallbackCursor == expectedCursor;
        if (matches)
        {
            session!.FallbackCursor = cursor;
            FallbackCursorSet.Add((id, cursor));
        }

        return Task.FromResult(matches);
    }

    public Task<bool> SetFallbackCursorAsync(
        Guid id,
        string playlistId,
        int expectedCursor,
        int cursor,
        CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        var matches = session is not null && session.FallbackPlaylistKind == FallbackPlaylistKind.Spotify
            && session.FallbackPlaylistId == playlistId
            && session.FallbackCursor == expectedCursor;
        if (matches)
        {
            session!.FallbackCursor = cursor;
            FallbackCursorSet.Add((id, cursor));
        }

        return Task.FromResult(matches);
    }

    public async Task<SessionDeletionScheduleResult> ScheduleDeletionAsync(
        Guid id,
        DateTime now,
        TimeSpan delay,
        CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is null)
        {
            return SessionDeletionScheduleResult.SessionNotFound;
        }

        if (session.ScheduleDeletion(now, delay) == SessionDeletionScheduleOutcome.AlreadyScheduled)
        {
            return SessionDeletionScheduleResult.AlreadyScheduled;
        }

        await DispatchAsync(session.DrainEvents());

        return SessionDeletionScheduleResult.Scheduled;
    }

    public async Task<SessionDeletionCancelResult> CancelDeletionAsync(Guid id, CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is null)
        {
            return SessionDeletionCancelResult.SessionNotFound;
        }

        if (session.CancelDeletion() == SessionDeletionCancelOutcome.NotScheduled)
        {
            return SessionDeletionCancelResult.NotScheduled;
        }

        await DispatchAsync(session.DrainEvents());

        return SessionDeletionCancelResult.Cancelled;
    }

    public Task<IReadOnlyList<Guid>> ListDueForDeletionAsync(DateTime now, CancellationToken cancellationToken)
    {
        IReadOnlyList<Guid> due = _sessions
            .Where(x => x.IsDueForDeletion(now))
            .OrderBy(x => x.DeletionScheduledAt)
            .Select(x => x.Id)
            .ToList();

        return Task.FromResult(due);
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is null)
        {
            return false;
        }

        _sessions.Remove(session);
        await DispatchAsync([new SessionDeleted(id, session.HostProfileId, session.FallbackPlaylistKind == FallbackPlaylistKind.Spotify ? session.FallbackPlaylistId : null)]);

        return true;
    }

    /// <summary>Answers every claim with this instead of deciding it, to test a failed claim.</summary>
    public SessionClaimResult? ForcedClaimResult { get; set; }

    public async Task<SessionClaimResult> TryClaimAsync(Guid id, string profileId, CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is null)
        {
            return SessionClaimResult.SessionNotFound;
        }

        if (ForcedClaimResult is { } forced)
        {
            return forced;
        }

        if (_sessions.Any(x => x.Id != id && x.HostProfileId == profileId))
        {
            return SessionClaimResult.ProfileHostsAnotherSession;
        }

        switch (session.ClaimHost(profileId))
        {
            case HostClaimOutcome.HostedByAnother:
                return SessionClaimResult.AlreadyClaimed;
            default:
                await DispatchAsync(session.DrainEvents());
                return SessionClaimResult.Claimed;
        }
    }

    public async Task<bool> ReleaseAsync(Guid id, CancellationToken cancellationToken)
    {
        var session = _sessions.FirstOrDefault(x => x.Id == id);
        if (session is not null)
        {
            session.Release();
            await DispatchAsync(session.DrainEvents());
        }

        return session is not null;
    }
}

internal class FakeHostTokenProvider : IHostTokenProvider
{
    public List<string> Invalidated { get; } = [];

    public void Invalidate(string profileId) => Invalidated.Add(profileId);

    public ErrorOr<string> SessionToken { get; set; } = "token";

    public Task<ErrorOr<string>> GetSessionAccessTokenAsync(Guid sessionId, CancellationToken cancellationToken) =>
        Task.FromResult(SessionToken);

    public Task<ErrorOr<string>> GetAccessTokenAsync(string profileId, CancellationToken cancellationToken) =>
        throw new NotSupportedException();
}

internal class FakeQueueRepository : IQueueRepository
{
    public QueueItem? Playing { get; set; }
    public List<(Guid SessionId, int? CurrentItemId)> AdvanceCalls { get; } = [];
    public QueueItem? AdvanceResult { get; set; }

    /// <summary>False: the caller's view is outdated and the advance changes nothing.</summary>
    public bool AdvanceMovesOn { get; set; } = true;

    public Action? OnAdvance { get; set; }
    public List<(Guid SessionId, int ItemId)> RemoveCalls { get; } = [];
    public QueueItemRemoval RemoveResult { get; set; } = QueueItemRemoval.Removed;

    public Task<QueueItem?> GetPlayingAsync(Guid sessionId, CancellationToken cancellationToken) =>
        Task.FromResult(Playing);

    public Task<QueueAdvanceResult> AdvanceAsync(Guid sessionId, int? currentItemId, CancellationToken cancellationToken)
    {
        AdvanceCalls.Add((sessionId, currentItemId));
        OnAdvance?.Invoke();
        return Task.FromResult(new QueueAdvanceResult(
            AdvanceResult,
            AdvanceMovesOn,
            AdvanceMovesOn ? currentItemId : null));
    }

    public Task<QueueItemRemoval> RemoveAsync(Guid sessionId, int itemId, CancellationToken cancellationToken)
    {
        RemoveCalls.Add((sessionId, itemId));
        return Task.FromResult(RemoveResult);
    }

    public List<QueueItem> Pending { get; } = [];
    public List<QueueItem> Added { get; } = [];

    public Task<QueueItem?> AddIfNoneQueuedAsync(QueueItem item, CancellationToken cancellationToken)
    {
        if (Pending.Count > 0)
        {
            return Task.FromResult<QueueItem?>(null);
        }

        Added.Add(item);
        Pending.Add(item);
        return Task.FromResult<QueueItem?>(item);
    }

    public Task<IReadOnlyList<QueueItem>> GetPendingAsync(Guid sessionId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<QueueItem>>(Pending.ToList());

    /// <summary>What <see cref="GetAllAsync"/> returns: the whole session, whatever the state of its songs.</summary>
    public List<QueueItem> AllSongs { get; } = [];

    public Task<IReadOnlyList<QueueItem>> GetAllAsync(Guid sessionId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<QueueItem>>(AllSongs.ToList());

    public Task<QueueItem> AddAsync(QueueItem item, CancellationToken cancellationToken) => throw new NotSupportedException();
}

internal class FakeSavedPlaylistsRepository : ISavedPlaylistsRepository
{
    public List<SavedPlaylist> Saved { get; } = [];

    /// <summary>What <see cref="CountByOwnerAsync"/> answers; the saved playlists are not counted.</summary>
    public int OwnerPlaylistCount { get; set; }

    public Task<int> CountByOwnerAsync(Guid ownerAccountId, CancellationToken cancellationToken) =>
        Task.FromResult(OwnerPlaylistCount);

    public Task<IReadOnlyList<SavedPlaylistSummary>> ListByOwnerAsync(
        Guid ownerAccountId,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<SavedPlaylistSummary> summaries = Saved
            .Where(x => x.OwnerAccountId == ownerAccountId)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new SavedPlaylistSummary(x.Id, x.Name, x.CreatedAt, x.Items.Count))
            .ToList();

        return Task.FromResult(summaries);
    }

    /// <summary>Runs while a playlist is being read, to change the session as another request would meanwhile.</summary>
    public Action? OnGet { get; set; }

    public Task<SavedPlaylist?> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var playlist = Saved.FirstOrDefault(x => x.Id == id);
        OnGet?.Invoke();

        return Task.FromResult(playlist);
    }

    public Task AddAsync(SavedPlaylist playlist, CancellationToken cancellationToken)
    {
        Saved.Add(playlist);
        return Task.CompletedTask;
    }

    public Task<int> DeleteByOwnerAsync(Guid ownerAccountId, CancellationToken cancellationToken) =>
        Task.FromResult(Saved.RemoveAll(x => x.OwnerAccountId == ownerAccountId));
}

internal class FakeSlideshowService : ISlideshowService
{
    public List<Guid> DeletedSessions { get; } = [];

    public Task DeleteSessionAsync(Guid sessionId)
    {
        DeletedSessions.Add(sessionId);
        return Task.CompletedTask;
    }

    public Task InitializeAsync(string rootPath, CancellationToken cancellationToken) => Task.CompletedTask;

    public List<Guid> RestartedSlides { get; } = [];

    public Task RestartSlideAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        RestartedSlides.Add(sessionId);
        return Task.CompletedTask;
    }

    public Task<ErrorOr<SlideshowSettingsDto>> GetSettingsAsync(
        Guid sessionId,
        SessionCaller caller,
        CancellationToken cancellationToken) => throw new NotSupportedException();

    public Task<ErrorOr<Success>> UpdateSettingsAsync(
        Guid sessionId,
        SessionCaller caller,
        SlideshowSettingsDto settings,
        CancellationToken cancellationToken) => throw new NotSupportedException();

    public Task<ErrorOr<UploadedPhotosDto>> UploadImagesAsync(
        Guid sessionId,
        IReadOnlyList<UploadedFile> files,
        bool deleteAfterPresentation,
        CancellationToken cancellationToken) => throw new NotSupportedException();

    public Task<SlideshowImageDto?> GetImageAsync(Guid sessionId, CancellationToken cancellationToken) =>
        throw new NotSupportedException();

    public Task<ErrorOr<Success>> WatchAsync(
        Guid sessionId,
        SessionCaller caller,
        string connectionId,
        CancellationToken cancellationToken) => throw new NotSupportedException();

    public void Unwatch(string connectionId) => throw new NotSupportedException();
}

internal class FakeSlideshowScheduler : ISlideshowScheduler
{
    public Dictionary<Guid, (DateTimeOffset At, Func<Task> Callback)> Scheduled { get; } = [];
    public List<Guid> Cancelled { get; } = [];

    public void Schedule(Guid sessionId, DateTimeOffset at, Func<Task> callback) => Scheduled[sessionId] = (at, callback);

    public void Cancel(Guid sessionId)
    {
        Scheduled.Remove(sessionId);
        Cancelled.Add(sessionId);
    }

    public Task FireAsync(Guid sessionId) => Scheduled[sessionId].Callback();
}

internal static class JoinTokens
{
    public static IJoinTokenProtector Create(IDateTimeProvider clock) =>
        new JoinTokenProtector(new EphemeralDataProtectionProvider(), clock);
}

internal class FakeQueueNotifier : IQueueNotifier
{
    public List<(Guid SessionId, QueueItemDto Song)> SongAdded { get; } = [];
    public List<(Guid SessionId, int SongId)> SongRemoved { get; } = [];
    public List<(Guid SessionId, int? PreviousSongId, QueueItemDto? NowPlaying)> QueueAdvanced { get; } = [];

    public Task SongAddedAsync(Guid sessionId, QueueItemDto song, CancellationToken cancellationToken)
    {
        SongAdded.Add((sessionId, song));
        return Task.CompletedTask;
    }

    public Task SongRemovedAsync(Guid sessionId, int songId, CancellationToken cancellationToken)
    {
        SongRemoved.Add((sessionId, songId));
        return Task.CompletedTask;
    }

    public Task QueueAdvancedAsync(
        Guid sessionId,
        int? previousSongId,
        QueueItemDto? nowPlaying,
        CancellationToken cancellationToken)
    {
        QueueAdvanced.Add((sessionId, previousSongId, nowPlaying));
        return Task.CompletedTask;
    }
}

internal class FakePlayerNotifier : IPlayerNotifier
{
    public List<(Guid SessionId, PlayerStateChangedDto State)> PlayerStateChanged { get; } = [];
    public List<(Guid SessionId, PlayerCommandDto Command)> PlayerCommands { get; } = [];
    public List<(Guid SessionId, FallbackErrorDto Error)> FallbackErrors { get; } = [];

    public Task PlayerStateChangedAsync(
        Guid sessionId,
        PlayerStateChangedDto state,
        CancellationToken cancellationToken)
    {
        PlayerStateChanged.Add((sessionId, state));
        return Task.CompletedTask;
    }

    public Task PlayerCommandAsync(Guid sessionId, PlayerCommandDto command, CancellationToken cancellationToken)
    {
        PlayerCommands.Add((sessionId, command));
        return Task.CompletedTask;
    }

    public Task FallbackErrorChangedAsync(
        Guid sessionId,
        FallbackErrorDto error,
        CancellationToken cancellationToken)
    {
        FallbackErrors.Add((sessionId, error));
        return Task.CompletedTask;
    }
}

internal class FakeLyricsNotifier : ILyricsNotifier
{
    public List<(Guid SessionId, LyricsOffsetChangedDto Offset)> LyricsOffsetChanges { get; } = [];

    public Task LyricsOffsetChangedAsync(
        Guid sessionId,
        LyricsOffsetChangedDto offset,
        CancellationToken cancellationToken)
    {
        LyricsOffsetChanges.Add((sessionId, offset));
        return Task.CompletedTask;
    }
}

internal class FakeSlideshowNotifier : ISlideshowNotifier
{
    public List<Guid> SlideshowChanges { get; } = [];

    public Task SlideshowChangedAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        SlideshowChanges.Add(sessionId);
        return Task.CompletedTask;
    }
}

internal class FakeGameLobbyNotifier : IGameLobbyNotifier
{
    public List<Guid> Changes { get; } = [];
    public List<Guid> Opens { get; } = [];

    public Task OpenedAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        Opens.Add(sessionId);
        return Task.CompletedTask;
    }

    public Task ChangedAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        Changes.Add(sessionId);
        return Task.CompletedTask;
    }
}

internal class FakeRingoNotifier : FakeGameLobbyNotifier, IRingoNotifier;

internal class FakeResistanceNotifier : FakeGameLobbyNotifier, IResistanceNotifier
{
    public List<Guid> LobbyChanges { get; } = [];

    public List<(Guid SessionId, ResistancePresenceDto Presence)> PresenceChanges { get; } = [];

    public Task LobbyChangedAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        LobbyChanges.Add(sessionId);
        return Task.CompletedTask;
    }

    public Task PresenceChangedAsync(
        Guid sessionId, ResistancePresenceDto presence, CancellationToken cancellationToken)
    {
        lock (PresenceChanges)
        {
            PresenceChanges.Add((sessionId, presence));
        }

        return Task.CompletedTask;
    }
}

internal class FakeQueueAdvancer : IQueueAdvancer
{
    public List<(Guid SessionId, int? CurrentSongId)> Calls { get; } = [];
    public ErrorOr<QueueItemDto> Result { get; set; } = Error.NotFound(description: "The queue is empty");

    public Task<ErrorOr<QueueItemDto>> AdvanceAsync(Guid sessionId, int? currentSongId, CancellationToken cancellationToken)
    {
        Calls.Add((sessionId, currentSongId));
        return Task.FromResult(Result);
    }
}

internal class FakeFallbackQueueFiller : IFallbackQueueFiller
{
    public List<Guid> Ensured { get; } = [];
    public Action? OnEnsure { get; set; }

    public Task EnsureQueuedAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        Ensured.Add(sessionId);
        OnEnsure?.Invoke();
        return Task.CompletedTask;
    }
}

internal sealed class FakeHostSessionCleanup : IHostSessionCleanup
{
    public List<(Guid SessionId, string? HostProfileId)> Forgotten { get; } = [];

    public Task ForgetHostAsync(Guid sessionId, string? hostProfileId, CancellationToken cancellationToken)
    {
        Forgotten.Add((sessionId, hostProfileId));
        return Task.CompletedTask;
    }
}

internal class FakeSpotifyProfilesRepository : ISpotifyProfilesRepository
{
    public Dictionary<string, AuthenticationResult> Profiles { get; } = [];
    public List<string> Deleted { get; } = [];

    public Task CreateProfileAsync(AuthenticationResult result, CancellationToken cancellationToken)
    {
        Profiles[result.ProfileId] = result;
        return Task.CompletedTask;
    }

    public Task<SpotifyProfile?> GetProfileAsync(string id, CancellationToken cancellationToken) =>
        Task.FromResult(Profiles.TryGetValue(id, out var result) ? new SpotifyProfile(id, result.RefreshToken) : null);

    public Task DeleteProfileAsync(string id, CancellationToken cancellationToken)
    {
        Profiles.Remove(id);
        Deleted.Add(id);
        return Task.CompletedTask;
    }
}

internal class FakeDemoSessionsRepository : IDemoSessionsRepository
{
    private readonly List<DemoSession> _items = [];

    public IReadOnlyList<DemoSession> Items => _items;

    /// <summary>Thrown by <see cref="AddAsync"/> when set, to test a start that fails half way.</summary>
    public Exception? AddFailure { get; set; }

    public Task AddAsync(DemoSession demoSession, CancellationToken cancellationToken)
    {
        if (AddFailure is not null)
        {
            throw AddFailure;
        }

        _items.Add(demoSession);
        return Task.CompletedTask;
    }

    public Task<DemoSession?> GetAsync(Guid sessionId, CancellationToken cancellationToken) =>
        Task.FromResult(_items.FirstOrDefault(x => x.SessionId == sessionId));

    public Task<int> CountAsync(CancellationToken cancellationToken) => Task.FromResult(_items.Count);

    public Task<IReadOnlyList<DemoSession>> ListExpiredAsync(DateTime now, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<DemoSession>>(
            _items.Where(x => x.IsExpired(now)).OrderBy(x => x.ExpiresAt).ToList());

    /// <summary>What deleting a session does to its marker in the real database.</summary>
    public void Cascade(Guid sessionId) => _items.RemoveAll(x => x.SessionId == sessionId);
}
