using ErrorOr;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using PartyKing.API.Authorization;
using PartyKing.API.Controllers.Games.Resistance;
using PartyKing.API.Cookies;
using PartyKing.Contract.V1.Games.Resistance;

namespace PartyKing.Api.Tests;

public class ResistanceSummaryControllerTests
{
    private readonly Guid _sessionId = Guid.NewGuid();
    private readonly FakeResistanceSummaryService _summary = new();
    private readonly ResistanceSummaryController _controller;

    public ResistanceSummaryControllerTests()
    {
        var services = new ServiceCollection()
            .AddLogging()
            .AddControllers().Services
            .AddSingleton<IAuthenticationService, NoAuthenticationService>()
            .BuildServiceProvider();
        var httpContext = new DefaultHttpContext { RequestServices = services };
        var accessor = new HttpContextAccessor { HttpContext = httpContext };
        _controller = new ResistanceSummaryController(accessor, _summary, new SignedCookies(DataProtectionProvider.Create("partyking-tests")))
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext },
        };
    }

    [Fact]
    public async Task Get_ReturnsTheSummaryOfTheSession()
    {
        var player = new ResistanceSummaryPlayerDto(Guid.NewGuid(), "Ola", true, 3, 2, 1, 2, 1, 1, 1, 0);
        _summary.Result = new ResistanceSummaryDto(3, 2, 1, [player]);

        var result = await _controller.Get(_sessionId, CancellationToken.None);

        Assert.Same(_summary.Result.Value, Assert.IsType<OkObjectResult>(result).Value);
        Assert.Equal(_sessionId, _summary.LastSessionId);
    }

    [Fact]
    public async Task Get_WithoutAGame_IsNotFound()
    {
        _summary.Result = Error.NotFound("Resistance.NoGame", "x");

        var result = await _controller.Get(_sessionId, CancellationToken.None);

        Assert.Equal(StatusCodes.Status404NotFound, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public void Get_NeedsAccessToTheSession()
    {
        var get = typeof(ResistanceSummaryController).GetMethod(nameof(ResistanceSummaryController.Get))!;

        Assert.NotEmpty(get.GetCustomAttributes(typeof(RequireSessionAccessAttribute), inherit: true));
    }
}
