using PartyKing.Domain.Repositories;
using ErrorOr;
using PartyKing.Application.Games.Services.Base;
using PartyKing.Application.Mappings;
using PartyKing.Application.System;
using PartyKing.Contract.V1.Games.Resistance;
using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Application.Games.Services.Resistance;

/// <summary>The Resistance game before and around the rounds: lobby, rules, players and the end.</summary>
public interface IResistanceLobbyService
{
    /// <summary>
    /// The session's game. NotFound when there is none, and for anyone but the host and admins while it is closed.
    /// Once it is open everyone who unlocked the session may watch it.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> GetAsync(Guid sessionId, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>What a guest may know: whether the game is open and whether the caller joined. NotFound without a game.</summary>
    Task<ErrorOr<ResistanceLobbyDto>> GetLobbyAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>Host or admin: creates the game, closed to guests. Conflict when the session already has one.</summary>
    Task<ErrorOr<ResistanceGameDto>> CreateAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>Host or admin: opens the game to guests (idempotent). NotFound without a game, Forbidden for a guest.</summary>
    Task<ErrorOr<ResistanceGameDto>> OpenAsync(Guid sessionId, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Joins an open game and returns the new player's seat (the caller's own one when they already joined), see
    /// <see cref="GameLobby{TGame,TPlayer}.JoinAsync"/>. Conflict as well when the game has 10 players.
    /// </summary>
    Task<ErrorOr<GameSeat>> JoinAsync(
        Guid sessionId, string? name, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: replaces the game's rules with the current server configuration. NotFound without a game,
    /// Conflict once the game is open or started.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> RefreshRulesAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: switches the plot cards add-on on or off. NotFound without a game, Conflict once the game is
    /// open or started.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetPlotCardsAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: switches the Inquisitor module on or off. NotFound without a game, Conflict once the game has
    /// started.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetInquisitorAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: switches the Blind Spies variant on or off. NotFound without a game, Conflict once the game has
    /// started.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetBlindSpiesAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: sets the timeout of the plot card windows of this game (null takes the site-wide value, 0 switches
    /// it off). NotFound without a game, Conflict once the game has started, Validation for a value out of range.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetPlotWindowTimeoutAsync(
        Guid sessionId, int? seconds, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: sets how the spies are picked when the game starts. NotFound without a game, Conflict once the
    /// game has started.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetSpyPickingAsync(
        Guid sessionId, ResistanceSpyPickingDto spyPicking, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: switches the game master mode on or off. On, the caller runs the game in their own capacity (the
    /// host as the host, any other admin as an admin) and takes no seat. NotFound without a game, Conflict once the
    /// game has started or while a seat of that capacity is held.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetGameMasterAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// The game master only: chooses the spies. NotFound without a game, Forbidden for anyone but the game master,
    /// Conflict without the mode or once the game has started, Validation for ids that are no distinct players or leave
    /// no spy or no non-spy.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetSpiesAsync(
        Guid sessionId, IReadOnlyList<Guid>? playerIds, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// The game master only: the chosen spies, which no view of the game carries. NotFound without a game or a game
    /// master, Forbidden for anyone else.
    /// </summary>
    Task<ErrorOr<ResistanceGameMasterDto>> GetGameMasterAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: switches the Reverser module on or off and, when <paramref name="sides"/> is given, chooses
    /// which sides get a Reverser and <paramref name="spyKnowsSpies"/> whether a spy Reverser and the other spies know
    /// each other. NotFound without a game, Conflict once the game has started.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetReverserAsync(
        Guid sessionId,
        bool enabled,
        ResistanceReverserSidesDto? sides,
        bool? spyKnowsSpies,
        GameCaller caller,
        CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: switches the Defector module on or off and, when <paramref name="knowEachOther"/> is given,
    /// whether the two Defectors know each other. NotFound without a game, Conflict once the game has started.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetDefectorAsync(
        Guid sessionId, bool enabled, bool? knowEachOther, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>
    /// Host or admin: switches the Assassin module on or off and, while it is on, its optional characters (an omitted
    /// one keeps its choice). NotFound without a game, Conflict once the game has started or when the Defector, the
    /// Reverser or Blind Spies are on.
    /// </summary>
    Task<ErrorOr<ResistanceGameDto>> SetAssassinAsync(
        Guid sessionId,
        bool enabled,
        bool? bodyGuard,
        bool? deepCover,
        bool? blindSpy,
        bool? falseCommander,
        GameCaller caller,
        CancellationToken cancellationToken);

    /// <summary>Host or admin: removes a player. NotFound for an unknown game or player.</summary>
    Task<ErrorOr<ResistanceGameDto>> KickAsync(
        Guid sessionId, Guid playerId, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>Host or admin: sets the seating order. Conflict when the ids are not exactly the game's players.</summary>
    Task<ErrorOr<ResistanceGameDto>> ReorderAsync(
        Guid sessionId, IReadOnlyList<Guid>? playerIds, GameCaller caller, CancellationToken cancellationToken);

    /// <summary>Host or admin: ends the game. NotFound when there is none.</summary>
    Task<ErrorOr<Deleted>> EndAsync(Guid sessionId, GameCaller caller, CancellationToken cancellationToken);
}

internal class ResistanceLobbyService : IResistanceLobbyService
{
    private readonly ResistanceGameLobby _lobby;
    private readonly ResistanceActionGate _gate;
    private readonly IResistanceGamesRepository _games;
    private readonly IDateTimeProvider _clock;
    private readonly IResistanceRulesProvider _rulesProvider;
    private readonly ResistanceGameMasterPolicy _gameMasters;

    public ResistanceLobbyService(
        ResistanceGameLobby lobby,
        ResistanceActionGate gate,
        IResistanceGamesRepository games,
        IDateTimeProvider clock,
        IResistanceRulesProvider rulesProvider,
        ResistanceGameMasterPolicy gameMasters)
    {
        _lobby = lobby;
        _gate = gate;
        _games = games;
        _clock = clock;
        _rulesProvider = rulesProvider;
        _gameMasters = gameMasters;
    }

    public async Task<ErrorOr<ResistanceGameDto>> GetAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        // A caller with neither a host profile nor an admin cookie can't be a manager, so skip the session read
        var isManager = false;
        if (caller.ProfileId is not null || caller.IsAdmin)
        {
            var authorization = await _lobby.AuthorizeAsync(sessionId, caller, cancellationToken);
            if (authorization.IsError && authorization.FirstError.Type != ErrorType.Forbidden)
            {
                return authorization.Errors;
            }

            isManager = !authorization.IsError;
        }

        var game = await _games.GetAsync(sessionId, cancellationToken);

        return game is null || (!isManager && !game.IsOpen)
            ? ResistanceErrors.NoGame
            : View(game, caller);
    }

    public async Task<ErrorOr<ResistanceLobbyDto>> GetLobbyAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        var lobby = await _games.GetLobbyAsync(sessionId, caller.PlayerId, caller.PlayerStamp, cancellationToken);

        return lobby is null
            ? ResistanceErrors.NoGame
            : new ResistanceLobbyDto(lobby.CreatedAt, lobby.IsOpen, lobby.IsStarted, lobby.Joined);
    }

    public async Task<ErrorOr<ResistanceGameDto>> CreateAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        if (await _lobby.AuthorizeAsync(sessionId, caller, cancellationToken) is { IsError: true } denied)
        {
            return denied.Errors;
        }

        var game = ResistanceGame.Create(sessionId, _clock.UtcNow, _rulesProvider.Current());
        if (!await _games.TryCreateAsync(game, cancellationToken))
        {
            return ResistanceErrors.AlreadyCreated;
        }

        return View(game, caller);
    }

    public Task<ErrorOr<ResistanceGameDto>> RefreshRulesAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () =>
            {
                var rules = _rulesProvider.Current();

                return _games.UpdateAsync(
                    sessionId,
                    nameof(RefreshRulesAsync),
                    ResistanceOutcome.NoGame,
                    game => game.RefreshRules(rules),
                    cancellationToken);
            },
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetPlotCardsAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetPlotCardsAsync),
                ResistanceOutcome.NoGame,
                game => game.SetPlotCards(enabled),
                cancellationToken),
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetInquisitorAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetInquisitorAsync),
                ResistanceOutcome.NoGame,
                game => game.SetInquisitor(enabled),
                cancellationToken),
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetBlindSpiesAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetBlindSpiesAsync),
                ResistanceOutcome.NoGame,
                game => game.SetBlindSpies(enabled),
                cancellationToken),
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetPlotWindowTimeoutAsync(
        Guid sessionId, int? seconds, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetPlotWindowTimeoutAsync),
                ResistanceOutcome.NoGame,
                game => game.SetPlotWindowTimeout(seconds),
                cancellationToken),
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetSpyPickingAsync(
        Guid sessionId, ResistanceSpyPickingDto spyPicking, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetSpyPickingAsync),
                ResistanceOutcome.NoGame,
                game => game.SetSpyPicking(spyPicking.ToDomain()),
                cancellationToken),
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetGameMasterAsync(
        Guid sessionId, bool enabled, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            async () =>
            {
                if (!enabled)
                {
                    return await _games.UpdateAsync(
                        sessionId,
                        nameof(SetGameMasterAsync),
                        ResistanceOutcome.NoGame,
                        game => game.DisableGameMaster(),
                        cancellationToken);
                }

                if (await _gameMasters.CapacityOfAsync(sessionId, caller, cancellationToken) is not { } capacity)
                {
                    return ResistanceOutcome.NoGame;
                }

                return await _games.UpdateAsync(
                    sessionId,
                    nameof(SetGameMasterAsync),
                    ResistanceOutcome.NoGame,
                    game => game.EnableGameMaster(capacity),
                    cancellationToken);
            },
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetSpiesAsync(
        Guid sessionId, IReadOnlyList<Guid>? playerIds, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            async () =>
            {
                if (await _gameMasters.CapacityOfAsync(sessionId, caller, cancellationToken) is not { } capacity)
                {
                    return ResistanceOutcome.NoGame;
                }

                return await _games.UpdateAsync(
                    sessionId,
                    nameof(SetSpiesAsync),
                    ResistanceOutcome.NoGame,
                    game => game.SetSpies(capacity, playerIds ?? []),
                    cancellationToken);
            },
            cancellationToken);
    }

    public async Task<ErrorOr<ResistanceGameMasterDto>> GetGameMasterAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        if (await _lobby.AuthorizeAsync(sessionId, caller, cancellationToken) is { IsError: true } denied)
        {
            return denied.Errors;
        }

        var game = await _games.GetAsync(sessionId, cancellationToken);
        if (game is null)
        {
            return ResistanceErrors.NoGame;
        }

        if (game.GameMaster.Capacity is not { } capacity)
        {
            return ResistanceErrors.NoGameMaster;
        }

        if (await _gameMasters.CapacityOfAsync(sessionId, caller, cancellationToken) != capacity)
        {
            return ResistanceErrors.NotGameMaster;
        }

        return new ResistanceGameMasterDto(capacity.ToDto(), game.GameMaster.SpyPlayerIds);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetReverserAsync(
        Guid sessionId,
        bool enabled,
        ResistanceReverserSidesDto? sides,
        bool? spyKnowsSpies,
        GameCaller caller,
        CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetReverserAsync),
                ResistanceOutcome.NoGame,
                game => game.SetReverser(enabled, sides?.ToDomain(), spyKnowsSpies),
                cancellationToken),
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetDefectorAsync(
        Guid sessionId, bool enabled, bool? knowEachOther, GameCaller caller, CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetDefectorAsync),
                ResistanceOutcome.NoGame,
                game => game.SetDefector(enabled, knowEachOther),
                cancellationToken),
            cancellationToken);
    }

    public Task<ErrorOr<ResistanceGameDto>> SetAssassinAsync(
        Guid sessionId,
        bool enabled,
        bool? bodyGuard,
        bool? deepCover,
        bool? blindSpy,
        bool? falseCommander,
        GameCaller caller,
        CancellationToken cancellationToken)
    {
        return _gate.RunAsManagerAsync(
            sessionId,
            caller,
            () => _games.UpdateAsync(
                sessionId,
                nameof(SetAssassinAsync),
                ResistanceOutcome.NoGame,
                game => game.SetAssassin(enabled, bodyGuard, deepCover, blindSpy, falseCommander),
                cancellationToken),
            cancellationToken);
    }

    public async Task<ErrorOr<ResistanceGameDto>> OpenAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        var result = await _lobby.OpenAsync(sessionId, caller, cancellationToken);

        return result.IsError ? result.Errors : View(result.Value, caller);
    }

    public Task<ErrorOr<GameSeat>> JoinAsync(
        Guid sessionId, string? name, GameCaller caller, CancellationToken cancellationToken)
    {
        return _lobby.JoinAsync(sessionId, name, caller, cancellationToken);
    }

    public async Task<ErrorOr<ResistanceGameDto>> KickAsync(
        Guid sessionId, Guid playerId, GameCaller caller, CancellationToken cancellationToken)
    {
        var result = await _lobby.KickAsync(sessionId, playerId, caller, cancellationToken);

        return result.IsError ? result.Errors : View(result.Value, caller);
    }

    public async Task<ErrorOr<ResistanceGameDto>> ReorderAsync(
        Guid sessionId, IReadOnlyList<Guid>? playerIds, GameCaller caller, CancellationToken cancellationToken)
    {
        var result = await _lobby.ReorderAsync(sessionId, playerIds, caller, cancellationToken);

        return result.IsError ? result.Errors : View(result.Value, caller);
    }

    public async Task<ErrorOr<Deleted>> EndAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        if (await _lobby.AuthorizeAsync(sessionId, caller, cancellationToken) is { IsError: true } denied)
        {
            return denied.Errors;
        }

        if (!await _games.DeleteAsync(sessionId, cancellationToken))
        {
            return ResistanceErrors.NoGame;
        }

        return Result.Deleted;
    }

    private ResistanceGameDto View(ResistanceGame game, GameCaller caller)
    {
        return ResistanceGameViewBuilder.Build(game, ResistanceGameLobby.PlayerOf(game, caller), _lobby.Now);
    }
}
