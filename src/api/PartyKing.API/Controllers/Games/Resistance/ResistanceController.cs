using PartyKing.API.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PartyKing.API.Authorization;
using PartyKing.Application.Games.Services.Resistance;
using PartyKing.Contract.V1.Games.Resistance;

namespace PartyKing.API.Controllers.Games.Resistance;

/// <summary>The lifecycle of a session's Resistance game: lobby, rules, start, players and end.</summary>
[Route(ResistanceRoute)]
public class ResistanceController : ResistanceControllerBase
{
    public ResistanceController(
        IHttpContextAccessor httpContextAccessor,
        IResistanceLobbyService lobbyService,
        IResistanceRoundService roundService,
        IResistancePresenceService presenceService,
        ISignedCookies cookies)
        : base(httpContextAccessor, cookies)
    {
        Lobby = lobbyService;
        Rounds = roundService;
        Presence = presenceService;
    }

    private IResistanceLobbyService Lobby { get; }

    private IResistanceRoundService Rounds { get; }

    private IResistancePresenceService Presence { get; }

    /// <summary>
    /// The session's Resistance game. Anyone who unlocked the session may watch it once it is open; until then it is
    /// 404 for everyone but the host and admins, and 404 when there is no game.
    /// </summary>
    [HttpGet]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Lobby.GetAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>Anyone who unlocked the session: whether the Resistance game is open to join and whether the caller did.</summary>
    [HttpGet("lobby")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceLobbyDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLobby(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Lobby.GetLobbyAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: the players that have the Resistance page open right now, which the TV view starts from and
    /// refetches after a reconnect (changes are pushed as <c>ResistancePresenceChanged</c>).
    /// </summary>
    [HttpGet("presence")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistancePresenceDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPresence(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Presence.GetAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>Host or admin: creates the Resistance game (closed to guests), 409 when the session already has one.</summary>
    [HttpPost]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Create(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Lobby.CreateAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: replaces the game's rules (spies, team sizes, fails needed) with the current server
    /// configuration. 409 once the game is open or started.
    /// </summary>
    [HttpPost("rules/refresh")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> RefreshRules(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Lobby.RefreshRulesAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>Host or admin: switches the Blind Spies variant on or off. 409 once the game has started.</summary>
    [HttpPut("rules/blind-spies")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetBlindSpies(
        Guid sessionId, [FromBody] ResistanceBlindSpiesRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.SetBlindSpiesAsync(
            sessionId, request.Enabled, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: sets how long the plot card windows of this game wait for the players who hold a card (null takes
    /// the site-wide value, 0 never times out). 409 once the game has started, 400 out of range.
    /// </summary>
    [HttpPut("rules/plot-window-timeout")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetPlotWindowTimeout(
        Guid sessionId, [FromBody] ResistancePlotWindowTimeoutRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.SetPlotWindowTimeoutAsync(
            sessionId, request.Seconds, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: sets how the spies are picked when the game starts (Default or Karmic). 409 once the game has
    /// started.
    /// </summary>
    [HttpPut("rules/spy-picking")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetSpyPicking(
        Guid sessionId, [FromBody] ResistanceSpyPickingRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.SetSpyPickingAsync(
            sessionId, request.SpyPicking, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: switches the game master mode on or off. On, the caller runs the game in their own capacity and
    /// takes no seat. 409 once the game has started or while a seat of that capacity is held.
    /// </summary>
    [HttpPut("game-master")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetGameMaster(
        Guid sessionId, [FromBody] ResistanceGameMasterRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.SetGameMasterAsync(
            sessionId, request.Enabled, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// The game master: chooses the spies. 403 for anyone else, 409 without the mode or once the game has started, 400
    /// for ids that are no distinct players or leave no spy or no non-spy.
    /// </summary>
    [HttpPut("game-master/spies")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetSpies(
        Guid sessionId, [FromBody] ResistanceSpiesRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.SetSpiesAsync(
            sessionId, request.PlayerIds, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// The game master: the spies they chose, which no other view of the game carries. 403 for anyone else, 404 without
    /// a game or a game master.
    /// </summary>
    [HttpGet("game-master")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameMasterDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGameMaster(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Lobby.GetGameMasterAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: switches the Reverser module on or off and optionally chooses which sides get a Reverser (Both,
    /// Resistance or Spy) and whether a spy Reverser and the other spies know each other (omitted keeps the choices). 409 once the game has started.
    /// </summary>
    [HttpPut("rules/reverser")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetReverser(
        Guid sessionId, [FromBody] ResistanceReverserRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.SetReverserAsync(
            sessionId, request.Enabled, request.Sides, request.SpyKnowsSpies, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: switches the Defector module on or off and optionally whether the two Defectors know each other
    /// (omitted keeps the choice). 409 once the game has started.
    /// </summary>
    [HttpPut("rules/defector")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetDefector(
        Guid sessionId, [FromBody] ResistanceDefectorRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.SetDefectorAsync(
            sessionId, request.Enabled, request.KnowEachOther, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>Host or admin: opens the Resistance game to guests (idempotent), 403 for a guest.</summary>
    [HttpPost("open")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Open(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Lobby.OpenAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Joins the open Resistance game as a player and remembers the player in a cookie. 400 for a bad name, 409 while
    /// the game is closed or full or the name is taken, and 409 once it started (the session host gets their own seat
    /// back, any other player returns through the seats the host released, see <c>ResistanceSeatsController</c>). The session host's name comes from their Spotify profile, an
    /// admin without a name joins as "admin".
    /// </summary>
    [HttpPost("join")]
    [RequireSessionAccess]
    [EnableRateLimiting(SessionsController.JoinRateLimitPolicy)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Join(
        Guid sessionId, [FromBody] ResistanceJoinRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.JoinAsync(
            sessionId, request.Name, await Caller(sessionId), cancellationToken);
        if (!result.IsError)
        {
            Cookies.GrantGamePlayer(Kind, sessionId, result.Value, HttpContext);
        }

        return result.Match(_ => NoContent(), Problem);
    }

    /// <summary>
    /// Host or admin: starts the open Resistance game (deals the roles, picks the first leader, locks the players).
    /// 409 while it is closed or already started or has fewer than 5 players.
    /// </summary>
    [HttpPost("start")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Start(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Rounds.StartAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: starts a finished Resistance game over with the same players (new roles and leader, mission 1).
    /// 409 until the game is over.
    /// </summary>
    [HttpPost("restart")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Restart(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Rounds.RestartAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>
    /// Host or admin: ends the game that is being played and sends it back to the open lobby with the same players,
    /// rules and modules. 409 before the start.
    /// </summary>
    [HttpPost("abort")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Abort(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Rounds.AbortAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>Host or admin: removes a player from the Resistance game, 404 for an unknown game or player.</summary>
    [HttpDelete("players/{playerId:guid}")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> KickPlayer(Guid sessionId, Guid playerId, CancellationToken cancellationToken)
    {
        var result = await Lobby.KickAsync(sessionId, playerId, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>Host or admin: sets the seating order; 409 when the ids are not exactly the players.</summary>
    [HttpPut("players/order")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceGameDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ReorderPlayers(
        Guid sessionId, [FromBody] ResistancePlayersOrderRequestDto request, CancellationToken cancellationToken)
    {
        var result = await Lobby.ReorderAsync(
            sessionId, request.PlayerIds, await Caller(sessionId), cancellationToken);

        return result.Match(Ok, Problem);
    }

    /// <summary>Host or admin: ends the Resistance game, 404 when there is none.</summary>
    [HttpDelete]
    [RequireSessionAccess]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> End(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await Lobby.EndAsync(sessionId, await Caller(sessionId), cancellationToken);

        return result.Match(_ => NoContent(), Problem);
    }
}
