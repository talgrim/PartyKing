using PartyKing.Application.Demo.Models;
using PartyKing.Domain.Entities.Auth;
using PartyKing.API.Cookies;
using System.Reflection;
using ErrorOr;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using PartyKing.API.Authorization;
using Microsoft.Extensions.DependencyInjection;
using PartyKing.API.Controllers.Games.Resistance;
using PartyKing.Application.Games.Services.Base;
using PartyKing.Contract.V1.Games.Resistance;
using PartyKing.Domain.Entities.Games.Base;

namespace PartyKing.Api.Tests;

public class ResistanceControllerTests
{
    private readonly Guid _sessionId = Guid.NewGuid();
    private readonly Guid _playerId = Guid.NewGuid();
    private readonly FakeResistanceLobbyService _lobbyService = new();
    private readonly FakeResistanceRoundService _roundService = new();
    private readonly FakeResistancePlotCardService _plotCardService = new();
    private readonly FakeResistanceInquisitorService _inquisitorService = new();
    private readonly FakeResistanceAssassinService _assassinService = new();
    private readonly FakeResistancePresenceService _presenceService = new();
    private readonly ResistanceController _lifecycle;
    private readonly ResistanceRoundController _round;
    private readonly ResistancePlotCardsController _plotCards;
    private readonly ResistanceInquisitorController _inquisitor;
    private readonly ResistanceAssassinController _assassin;

    public ResistanceControllerTests()
    {
        var services = new ServiceCollection()
            .AddLogging()
            .AddControllers().Services
            .AddSingleton<IAuthenticationService, NoAuthenticationService>()
            .BuildServiceProvider();
        var httpContext = new DefaultHttpContext { RequestServices = services };
        var accessor = new HttpContextAccessor { HttpContext = httpContext };
        var cookies = new FakeCookies(_playerId);
        var context = new ControllerContext { HttpContext = httpContext };

        _lifecycle = new ResistanceController(accessor, _lobbyService, _roundService, _presenceService, cookies) { ControllerContext = context };
        _round = new ResistanceRoundController(accessor, _roundService, _plotCardService, cookies) { ControllerContext = context };
        _plotCards = new ResistancePlotCardsController(accessor, _plotCardService, _lobbyService, cookies) { ControllerContext = context };
        _inquisitor = new ResistanceInquisitorController(accessor, _inquisitorService, _lobbyService, cookies) { ControllerContext = context };
        _assassin = new ResistanceAssassinController(accessor, _assassinService, _lobbyService, cookies) { ControllerContext = context };
    }

    [Fact]
    public async Task GetPresence_ReturnsTheServicesOnlinePlayers()
    {
        var online = new ResistancePresenceDto([_playerId]);
        _presenceService.Result = online;

        var result = await _lifecycle.GetPresence(_sessionId, CancellationToken.None);

        Assert.Same(online, Assert.IsType<OkObjectResult>(result).Value);
        Assert.Equal((_sessionId, (Guid?)_playerId), _presenceService.LastCall);
    }

    [Theory]
    [InlineData(45)]
    [InlineData(0)]
    [InlineData(null)]
    public async Task SetPlotWindowTimeout_PassesTheSecondsToTheLobbyService_AndAnswersWithTheGame(int? seconds)
    {
        var game = Game();
        _lobbyService.PlotWindowTimeoutResult = game;

        var result = await _lifecycle.SetPlotWindowTimeout(
            _sessionId, new ResistancePlotWindowTimeoutRequestDto(seconds), CancellationToken.None);

        Assert.Same(game, Assert.IsType<OkObjectResult>(result).Value);
        var call = _lobbyService.LastPlotWindowTimeout!.Value;
        Assert.Equal((_sessionId, seconds), (call.SessionId, call.Seconds));
    }

    [Theory]
    [InlineData(ResistanceSpyPickingDto.Default)]
    [InlineData(ResistanceSpyPickingDto.Karmic)]
    public async Task SetSpyPicking_PassesTheChoiceToTheLobbyService_AndAnswersWithTheGame(ResistanceSpyPickingDto picking)
    {
        var game = Game();
        _lobbyService.SpyPickingResult = game;

        var result = await _lifecycle.SetSpyPicking(
            _sessionId, new ResistanceSpyPickingRequestDto(picking), CancellationToken.None);

        Assert.Same(game, Assert.IsType<OkObjectResult>(result).Value);
        var call = _lobbyService.LastSpyPicking!.Value;
        Assert.Equal((_sessionId, picking), (call.SessionId, call.SpyPicking));
    }

    [Fact]
    public async Task SetSpyPicking_TurnsARefusalIntoAProblem()
    {
        _lobbyService.SpyPickingResult = Error.Conflict("Resistance.RulesLocked", "Locked");

        var result = await _lifecycle.SetSpyPicking(
            _sessionId, new ResistanceSpyPickingRequestDto(ResistanceSpyPickingDto.Karmic), CancellationToken.None);

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsAssignableFrom<Microsoft.AspNetCore.Mvc.Infrastructure.IStatusCodeActionResult>(result).StatusCode);
    }

    [Fact]
    public void SetSpyPicking_IsASessionRoute_ForPutOnTheRulesPath()
    {
        var method = typeof(ResistanceController).GetMethod(nameof(ResistanceController.SetSpyPicking))!;

        Assert.NotNull(method.GetCustomAttribute<RequireSessionAccessAttribute>());
        Assert.Equal(
            "rules/spy-picking",
            Assert.IsType<HttpPutAttribute>(method.GetCustomAttributes<HttpMethodAttribute>().Single()).Template);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task SetGameMaster_PassesTheSwitchToTheLobbyService_AndAnswersWithTheGame(bool enabled)
    {
        var game = Game();
        _lobbyService.GameMasterResult = game;

        var result = await _lifecycle.SetGameMaster(
            _sessionId, new ResistanceGameMasterRequestDto(enabled), CancellationToken.None);

        Assert.Same(game, Assert.IsType<OkObjectResult>(result).Value);
        var call = _lobbyService.LastGameMaster!.Value;
        Assert.Equal((_sessionId, enabled), (call.SessionId, call.Enabled));
    }

    [Fact]
    public async Task SetGameMaster_TurnsARefusalIntoAProblem()
    {
        _lobbyService.GameMasterResult = Error.Conflict("Resistance.GameMasterHasSeat", "Seated");

        var result = await _lifecycle.SetGameMaster(
            _sessionId, new ResistanceGameMasterRequestDto(true), CancellationToken.None);

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsAssignableFrom<Microsoft.AspNetCore.Mvc.Infrastructure.IStatusCodeActionResult>(result).StatusCode);
    }

    [Fact]
    public async Task SetSpies_PassesTheIdsToTheLobbyService_AndAnswersWithTheGame()
    {
        var game = Game();
        var ids = new[] { Guid.NewGuid(), Guid.NewGuid() };
        _lobbyService.SpiesResult = game;

        var result = await _lifecycle.SetSpies(
            _sessionId, new ResistanceSpiesRequestDto(ids), CancellationToken.None);

        Assert.Same(game, Assert.IsType<OkObjectResult>(result).Value);
        var call = _lobbyService.LastSpies!.Value;
        Assert.Equal(ids, call.PlayerIds);
    }

    [Fact]
    public async Task SetSpies_TurnsARefusalIntoAProblem()
    {
        _lobbyService.SpiesResult = Error.Forbidden("Resistance.NotGameMaster", "Not you");

        var result = await _lifecycle.SetSpies(
            _sessionId, new ResistanceSpiesRequestDto([]), CancellationToken.None);

        Assert.Equal(StatusCodes.Status403Forbidden, Assert.IsAssignableFrom<Microsoft.AspNetCore.Mvc.Infrastructure.IStatusCodeActionResult>(result).StatusCode);
    }

    [Fact]
    public async Task GetGameMaster_AnswersWithTheGameMastersOwnReading()
    {
        var reading = new ResistanceGameMasterDto(ResistanceGameMasterCapacityDto.Host, [Guid.NewGuid()]);
        _lobbyService.GameMasterReadResult = reading;

        var result = await _lifecycle.GetGameMaster(_sessionId, CancellationToken.None);

        Assert.Same(reading, Assert.IsType<OkObjectResult>(result).Value);
        Assert.Equal(_sessionId, _lobbyService.LastGameMasterRead!.Value.SessionId);
    }

    [Fact]
    public async Task GetGameMaster_TurnsARefusalIntoAProblem()
    {
        _lobbyService.GameMasterReadResult = Error.Forbidden("Resistance.NotGameMaster", "Not you");

        var result = await _lifecycle.GetGameMaster(_sessionId, CancellationToken.None);

        Assert.Equal(StatusCodes.Status403Forbidden, Assert.IsAssignableFrom<Microsoft.AspNetCore.Mvc.Infrastructure.IStatusCodeActionResult>(result).StatusCode);
    }

    [Theory]
    [InlineData(nameof(ResistanceController.SetGameMaster), typeof(HttpPutAttribute), "game-master")]
    [InlineData(nameof(ResistanceController.SetSpies), typeof(HttpPutAttribute), "game-master/spies")]
    [InlineData(nameof(ResistanceController.GetGameMaster), typeof(HttpGetAttribute), "game-master")]
    public void TheGameMasterActions_AreSessionRoutes_OnTheirOwnPaths(string action, Type verb, string template)
    {
        var method = typeof(ResistanceController).GetMethod(action)!;

        Assert.NotNull(method.GetCustomAttribute<RequireSessionAccessAttribute>());
        var attribute = Assert.Single(method.GetCustomAttributes<HttpMethodAttribute>());
        Assert.IsType(verb, attribute);
        Assert.Equal(template, attribute.Template);
    }

    [Fact]
    public async Task SetPlotWindowTimeout_TurnsARefusalIntoAProblem()
    {
        _lobbyService.PlotWindowTimeoutResult = Error.Conflict("Resistance.PlotWindowTimeoutLocked", "Locked");

        var result = await _lifecycle.SetPlotWindowTimeout(
            _sessionId, new ResistancePlotWindowTimeoutRequestDto(30), CancellationToken.None);

        Assert.Equal(StatusCodes.Status409Conflict, Assert.IsAssignableFrom<Microsoft.AspNetCore.Mvc.Infrastructure.IStatusCodeActionResult>(result).StatusCode);
    }

    [Fact]
    public void SetPlotWindowTimeout_IsASessionRoute_ForPutOnTheRulesPath()
    {
        var method = typeof(ResistanceController).GetMethod(nameof(ResistanceController.SetPlotWindowTimeout))!;

        Assert.NotNull(method.GetCustomAttribute<RequireSessionAccessAttribute>());
        Assert.Equal(
            "rules/plot-window-timeout",
            Assert.IsType<HttpPutAttribute>(method.GetCustomAttributes<HttpMethodAttribute>().Single()).Template);
    }

    [Fact]
    public async Task Vote_PassesTheChoiceAndTheCookiesPlayerToTheService()
    {
        _roundService.Result = new ErrorOr<ResistanceGameDto>();

        await _round.Vote(_sessionId, new ResistanceVoteRequestDto(false), CancellationToken.None);

        Assert.Equal(("vote", _sessionId, false, _playerId), _roundService.LastCall);
    }

    [Fact]
    public async Task Vote_AnswersWithTheGame()
    {
        var game = Game();
        _roundService.Result = game;

        var result = await _round.Vote(_sessionId, new ResistanceVoteRequestDto(true), CancellationToken.None);

        Assert.Same(game, Assert.IsType<OkObjectResult>(result).Value);
    }

    [Theory]
    [MemberData(nameof(Errors))]
    public async Task Vote_MapsServiceErrorsToTheirStatusCodes(Error error, int status)
    {
        _roundService.Result = error;

        var result = await _round.Vote(_sessionId, new ResistanceVoteRequestDto(true), CancellationToken.None);

        Assert.Equal(status, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task MissionCard_PassesTheChoiceAndTheCookiesPlayerToTheService()
    {
        var game = Game();
        _roundService.Result = game;

        var result = await _round.PlayMissionCard(
            _sessionId, new ResistanceMissionCardRequestDto(ResistanceMissionCardKindDto.Fail), CancellationToken.None);

        Assert.Equal(("mission", _sessionId, ResistanceMissionCardKindDto.Fail, _playerId), _roundService.LastCall);
        Assert.Same(game, Assert.IsType<OkObjectResult>(result).Value);
    }

    [Theory]
    [MemberData(nameof(Errors))]
    public async Task MissionCard_MapsServiceErrorsToTheirStatusCodes(Error error, int status)
    {
        _roundService.Result = error;

        var result = await _round.PlayMissionCard(
            _sessionId, new ResistanceMissionCardRequestDto(ResistanceMissionCardKindDto.Success), CancellationToken.None);

        Assert.Equal(status, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task Continue_PassesTheCookiesPlayerToTheService()
    {
        _roundService.Result = Game();

        var result = await _round.Continue(_sessionId, CancellationToken.None);

        Assert.Equal(("continue", _sessionId, null, _playerId), _roundService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Theory]
    [MemberData(nameof(Errors))]
    public async Task Continue_MapsServiceErrorsToTheirStatusCodes(Error error, int status)
    {
        _roundService.Result = error;

        var result = await _round.Continue(_sessionId, CancellationToken.None);

        Assert.Equal(status, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task Restart_PassesTheCallerToTheService()
    {
        _roundService.Result = Game();

        var result = await _lifecycle.Restart(_sessionId, CancellationToken.None);

        Assert.Equal(("restart", _sessionId, null, _playerId), _roundService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Theory]
    [MemberData(nameof(Errors))]
    public async Task Restart_MapsServiceErrorsToTheirStatusCodes(Error error, int status)
    {
        _roundService.Result = error;

        var result = await _lifecycle.Restart(_sessionId, CancellationToken.None);

        Assert.Equal(status, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task Abort_PassesTheCallerToTheService()
    {
        _roundService.Result = Game();

        var result = await _lifecycle.Abort(_sessionId, CancellationToken.None);

        Assert.Equal(("abort", _sessionId, null, _playerId), _roundService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Theory]
    [MemberData(nameof(Errors))]
    public async Task Abort_MapsServiceErrorsToTheirStatusCodes(Error error, int status)
    {
        _roundService.Result = error;

        var result = await _lifecycle.Abort(_sessionId, CancellationToken.None);

        Assert.Equal(status, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task PlayPlotCard_PassesTheCardTheTargetAndTheCookiesPlayerToTheService()
    {
        var target = Guid.NewGuid();
        var game = Game();
        _plotCardService.Result = game;

        var result = await _plotCards.Play(
            _sessionId, 4, new ResistancePlayPlotCardRequestDto(target), CancellationToken.None);

        Assert.Equal(($"play-4-{target}", _sessionId, null, _playerId), _plotCardService.LastCall);
        Assert.Same(game, Assert.IsType<OkObjectResult>(result).Value);
    }

    [Theory]
    [MemberData(nameof(Errors))]
    public async Task PlayPlotCard_MapsServiceErrorsToTheirStatusCodes(Error error, int status)
    {
        _plotCardService.Result = error;

        var result = await _plotCards.Play(
            _sessionId, 4, new ResistancePlayPlotCardRequestDto(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(status, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task ConfirmPlotCard_PassesTheCardAndTheCookiesPlayerToTheService()
    {
        _plotCardService.Result = Game();

        var result = await _plotCards.Confirm(_sessionId, 7, CancellationToken.None);

        Assert.Equal(("confirm-7", _sessionId, null, _playerId), _plotCardService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Theory]
    [MemberData(nameof(Errors))]
    public async Task ConfirmPlotCard_MapsServiceErrorsToTheirStatusCodes(Error error, int status)
    {
        _plotCardService.Result = error;

        var result = await _plotCards.Confirm(_sessionId, 7, CancellationToken.None);

        Assert.Equal(status, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task DealPlotCards_PassesTheCookiesPlayerToTheService()
    {
        _plotCardService.Result = Game();

        var result = await _plotCards.Deal(
            _sessionId, new ResistanceDealPlotCardsRequestDto([]), CancellationToken.None);

        Assert.Equal(("deal-plot-cards", _sessionId, null, _playerId), _plotCardService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Fact]
    public async Task Examine_PassesTheCookiesPlayerAndTheTargetToTheService()
    {
        _inquisitorService.Result = Game();
        var target = Guid.NewGuid();

        var result = await _inquisitor.Examine(_sessionId, new ResistanceExamineRequestDto(target), CancellationToken.None);

        Assert.Equal(($"examine-{target}", _sessionId, null, _playerId), _inquisitorService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Fact]
    public async Task ConfirmInquisition_PassesTheCookiesPlayerToTheService()
    {
        _inquisitorService.Result = Game();

        var result = await _inquisitor.Confirm(_sessionId, CancellationToken.None);

        Assert.Equal(("confirm-inquisition", _sessionId, null, _playerId), _inquisitorService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Fact]
    public async Task Examine_MapsServiceErrorsToTheirStatusCodes()
    {
        _inquisitorService.Result = Error.Forbidden("Resistance.NotInquisitor", "x");

        var result = await _inquisitor.Examine(
            _sessionId, new ResistanceExamineRequestDto(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(StatusCodes.Status403Forbidden, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task Assassinate_PassesTheCookiesPlayerAndTheTargetToTheService()
    {
        var target = Guid.NewGuid();
        _assassinService.Result = Game();

        var result = await _assassin.Assassinate(
            _sessionId, new ResistanceAssassinateRequestDto(target), CancellationToken.None);

        Assert.Equal(($"assassinate-{target}", _sessionId, null, _playerId), _assassinService.LastCall);
        Assert.IsType<OkObjectResult>(result);
    }

    [Fact]
    public async Task Assassinate_MapsServiceErrorsToTheirStatusCodes()
    {
        _assassinService.Result = Error.Forbidden("Resistance.NotAssassin", "x");

        var result = await _assassin.Assassinate(
            _sessionId, new ResistanceAssassinateRequestDto(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(StatusCodes.Status403Forbidden, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    public static TheoryData<Error, int> Errors => new()
    {
        { Error.Forbidden("Resistance.NotPlayer", "x"), StatusCodes.Status403Forbidden },
        { Error.Conflict("Resistance.NotVoting", "x"), StatusCodes.Status409Conflict },
        { Error.Conflict("Resistance.GameOver", "x"), StatusCodes.Status409Conflict },
        { Error.NotFound("Resistance.NotFound", "x"), StatusCodes.Status404NotFound },
    };

    private static ResistanceGameDto Game() => new()
    {
        CreatedAt = DateTimeOffset.UtcNow,
        IsOpen = true,
        MaxPlayers = 10,
        MissionNumber = 1,
        Rules = new ResistanceRulesDto([], false, 1, false, false, false, ResistanceReverserSidesDto.Both, true, false, false, false, false, false, false, false, null, ResistanceSpyPickingDto.Default)
    };

    /// <summary>Only the player cookie of the Resistance game is read; the rest is not used by the controller.</summary>
    private sealed class FakeCookies : ISignedCookies
    {
        private readonly Guid _playerId;

        public FakeCookies(Guid playerId) => _playerId = playerId;

        public bool TryReadGamePlayer(GameKind game, HttpRequest request, Guid sessionId, out GameSeat seat)
        {
            seat = new GameSeat(_playerId, null);
            return game == GameKind.Resistance;
        }

        public bool TryReadProfileId(HttpRequest request, out string profileId)
        {
            profileId = string.Empty;
            return false;
        }

        public void GrantHost(string profileId, HttpContext? httpContext) => throw new NotSupportedException();
        public void GrantSpotifyAccessToken(string spotifyAccessToken, int expiresIn, HttpContext? httpContext) => throw new NotSupportedException();
        public void GrantSessionAccess(Guid sessionId, string stamp, HttpContext? httpContext) => throw new NotSupportedException();
        public bool TryReadSessionAccess(HttpRequest request, Guid sessionId, out string stamp) => throw new NotSupportedException();
        public void GrantGamePlayer(GameKind game, Guid sessionId, GameSeat seat, HttpContext? httpContext) => throw new NotSupportedException();
        public void GrantDemoSession(Guid sessionId, string profileId, HttpContext? httpContext) => throw new NotSupportedException();
        public IReadOnlyList<StartedDemoSession> ReadDemoSessions(HttpRequest request) => throw new NotSupportedException();
    }
}
