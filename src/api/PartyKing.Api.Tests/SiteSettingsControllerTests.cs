using System.Reflection;
using ErrorOr;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.Extensions.DependencyInjection;
using PartyKing.API.Authorization;
using PartyKing.API.Controllers;
using PartyKing.Application.Site.Services;
using PartyKing.Contract.V1.Site;

namespace PartyKing.Api.Tests;

/// <summary>
/// The site settings endpoints: an admin reads and changes them, anybody reads them (the games show what they inherit).
/// The rules themselves are the service's.
/// </summary>
public class SiteSettingsControllerTests
{
    private static readonly CancellationToken Ct = CancellationToken.None;

    private readonly FakeSiteSettingsService _settings = new();
    private readonly AdminController _admin;
    private readonly SiteController _site;

    public SiteSettingsControllerTests()
    {
        var services = new ServiceCollection()
            .AddLogging()
            .AddControllers().Services
            .AddSingleton<IAuthenticationService, NoAuthenticationService>()
            .BuildServiceProvider();
        var httpContext = new DefaultHttpContext { RequestServices = services };
        var accessor = new HttpContextAccessor { HttpContext = httpContext };
        var context = new ControllerContext { HttpContext = httpContext };

        _admin = new AdminController(accessor, null!, _settings) { ControllerContext = context };
        _site = new SiteController(accessor, _settings) { ControllerContext = context };
    }

    [Fact]
    public async Task TheAdmin_ReadsTheSettings()
    {
        _settings.Current = new SiteSettingsDto(90);

        var result = await _admin.GetSettings(Ct);

        Assert.Same(_settings.Current, Assert.IsType<OkObjectResult>(result).Value);
    }

    [Fact]
    public async Task TheAdmin_ChangesTheSettings_AndGetsThemBack()
    {
        var request = new ChangeSiteSettingsRequestDto(0);

        var result = await _admin.ChangeSettings(request, Ct);

        Assert.Same(request, _settings.LastRequest);
        Assert.Equal(new SiteSettingsDto(0), Assert.IsType<OkObjectResult>(result).Value);
    }

    [Fact]
    public async Task AValueOutOfRange_IsA400()
    {
        _settings.ChangeResult = Error.Validation("Site.InvalidPlotWindowTimeout", "Out of range");

        var result = await _admin.ChangeSettings(new ChangeSiteSettingsRequestDto(5), Ct);

        Assert.Equal(StatusCodes.Status400BadRequest, Assert.IsAssignableFrom<Microsoft.AspNetCore.Mvc.Infrastructure.IStatusCodeActionResult>(result).StatusCode);
    }

    [Fact]
    public async Task Anybody_ReadsTheSettingsOfTheSite()
    {
        _settings.Current = new SiteSettingsDto(30);

        var result = await _site.GetSettings(Ct);

        Assert.Same(_settings.Current, Assert.IsType<OkObjectResult>(result).Value);
    }

    [Theory]
    [InlineData(typeof(AdminController), nameof(AdminController.GetSettings), typeof(HttpGetAttribute), "admin/settings", true)]
    [InlineData(typeof(AdminController), nameof(AdminController.ChangeSettings), typeof(HttpPutAttribute), "admin/settings", true)]
    [InlineData(typeof(SiteController), nameof(SiteController.GetSettings), typeof(HttpGetAttribute), "site/settings", false)]
    public void TheRoutes_AreWhereTheClientExpectsThem_AndOnlyTheAdminOnesNeedAnAdmin(
        Type controller, string action, Type verb, string template, bool adminOnly)
    {
        var method = controller.GetMethod(action)!;
        var route = method.GetCustomAttributes<HttpMethodAttribute>().Single();

        Assert.IsType(verb, route);
        Assert.Equal(template, route.Template);
        Assert.Equal(adminOnly, method.GetCustomAttribute<AuthorizeAdminAttribute>() is not null);
    }

    private sealed class FakeSiteSettingsService : ISiteSettingsService
    {
        public SiteSettingsDto Current { get; set; } = new(60);

        public ChangeSiteSettingsRequestDto? LastRequest { get; private set; }

        public ErrorOr<SiteSettingsDto>? ChangeResult { get; set; }

        public Task<SiteSettingsDto> GetAsync(CancellationToken cancellationToken) => Task.FromResult(Current);

        public Task<int> GetPlotWindowTimeoutSecondsAsync(CancellationToken cancellationToken) =>
            Task.FromResult(Current.PlotWindowTimeoutSeconds);

        public Task<ErrorOr<SiteSettingsDto>> ChangeAsync(
            ChangeSiteSettingsRequestDto request, CancellationToken cancellationToken)
        {
            LastRequest = request;

            return Task.FromResult(ChangeResult ?? new SiteSettingsDto(request.PlotWindowTimeoutSeconds));
        }
    }
}
