using PartyKing.Application.Events;
using PartyKing.Domain.Events.Games.Base;
using PartyKing.Domain.Repositories;
using PartyKing.Application.Games.Services.Resistance;
using PartyKing.Domain.Entities.Games.Base;
using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Application.Tests;

internal sealed class FakeRulesProvider : IResistanceRulesProvider
{
    public ResistanceRules Rules { get; set; } = ResistanceRules.Default();

    public ResistanceRules Current() => new()
    {
        PlayerCounts = new Dictionary<int, ResistanceCountRules>(Rules.PlayerCounts),
    };
}

internal sealed class FakeResistanceGamesRepository : IResistanceGamesRepository
{
    private readonly Dictionary<Guid, ResistanceGame> _games = [];
    private readonly IDomainEventDispatcher _dispatcher;

    public FakeResistanceGamesRepository(IDomainEventDispatcher dispatcher)
    {
        _dispatcher = dispatcher;
    }

    public Task<ResistanceGame?> GetAsync(Guid sessionId, CancellationToken cancellationToken) =>
        Task.FromResult(_games.GetValueOrDefault(sessionId));

    public Task<ResistanceSummarySource?> GetSummarySourceAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var game = _games.GetValueOrDefault(sessionId);
        ResistanceSummarySource? source = game is null
            ? null
            : new ResistanceSummarySource(
                [.. game.FinishedGames],
                [.. game.Players.Select(x => new ResistanceSeatedPlayer(x.PlayerId, x.Name, x.Order))]);

        return Task.FromResult(source);
    }

    public Task<ResistanceLobbyState?> GetLobbyAsync(
        Guid sessionId, Guid? playerId, Guid? playerStamp, CancellationToken cancellationToken)
    {
        var game = _games.GetValueOrDefault(sessionId);
        ResistanceLobbyState? lobby = game is null
            ? null
            : new ResistanceLobbyState(
                game.CreatedAt,
                game.IsOpen,
                game.IsStarted,
                playerId is { } id && game.Players.Any(x => x.PlayerId == id && x.IsHeldBy(playerStamp)));

        return Task.FromResult(lobby);
    }

    public Task<IReadOnlyList<Guid>> ListExpiredPlotWindowsAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        IReadOnlyList<Guid> expired = _games.Values
            .Where(x => x.PlotWindowDeadline is { } deadline && deadline <= now)
            .Select(x => x.SessionId)
            .ToList();

        return Task.FromResult(expired);
    }

    public async Task<bool> TryCreateAsync(ResistanceGame game, CancellationToken cancellationToken)
    {
        if (!_games.TryAdd(game.SessionId, game))
        {
            return false;
        }

        await _dispatcher.DispatchAsync(game);

        return true;
    }

    public async Task<TResult> UpdateAsync<TResult>(
        Guid sessionId,
        string operation,
        TResult noGame,
        Func<ResistanceGame, TResult> action,
        CancellationToken cancellationToken)
        where TResult : IGameUpdateResult
    {
        if (!_games.TryGetValue(sessionId, out var game))
        {
            return noGame;
        }

        var result = action(game);
        if (result.Changed)
        {
            await _dispatcher.DispatchAsync(game);
        }

        return result;
    }

    public async Task<ResistanceGame?> OpenAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var game = _games.GetValueOrDefault(sessionId);
        if (game?.Open() == true)
        {
            await _dispatcher.DispatchAsync(game);
        }

        return game;
    }

    public async Task<LobbyResult<ResistanceGame>> JoinAsync(
        Guid sessionId, ResistancePlayer player, CancellationToken cancellationToken)
    {
        return _games.TryGetValue(sessionId, out var game)
            ? await ResultAsync(game.Join(player), game)
            : new LobbyResult<ResistanceGame>(LobbyStatus.NoGame, null);
    }

    public async Task<LobbyResult<ResistanceGame>> KickAsync(
        Guid sessionId, Guid playerId, CancellationToken cancellationToken)
    {
        return _games.TryGetValue(sessionId, out var game)
            ? await ResultAsync(game.Kick(playerId).Status, game)
            : new LobbyResult<ResistanceGame>(LobbyStatus.NoGame, null);
    }

    public async Task<LobbyResult<ResistanceGame>> ReorderAsync(
        Guid sessionId, IReadOnlyList<Guid> playerIds, CancellationToken cancellationToken)
    {
        return _games.TryGetValue(sessionId, out var game)
            ? await ResultAsync(game.Reorder(playerIds), game)
            : new LobbyResult<ResistanceGame>(LobbyStatus.NoGame, null);
    }

    public async Task<bool> DeleteAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        if (!_games.Remove(sessionId))
        {
            return false;
        }

        await _dispatcher.DispatchAsync([new LobbyGameEnded(sessionId, GameKind.Resistance)], cancellationToken);

        return true;
    }

    private async Task<LobbyResult<ResistanceGame>> ResultAsync(LobbyStatus status, ResistanceGame game)
    {
        if (status == LobbyStatus.Done)
        {
            await _dispatcher.DispatchAsync(game);
        }

        return new LobbyResult<ResistanceGame>(status, game);
    }
}
