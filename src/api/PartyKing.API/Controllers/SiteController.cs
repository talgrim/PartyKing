using Microsoft.AspNetCore.Mvc;
using PartyKing.Application.Site.Services;
using PartyKing.Contract.V1.Site;

namespace PartyKing.API.Controllers;

public class SiteController : CoreController
{
    private readonly ISiteSettingsService _siteSettingsService;

    public SiteController(IHttpContextAccessor httpContextAccessor, ISiteSettingsService siteSettingsService)
        : base(httpContextAccessor)
    {
        _siteSettingsService = siteSettingsService;
    }

    /// <summary>The settings of the whole site. Public: nothing in them is secret, and the games show the defaults they inherit.</summary>
    [HttpGet("site/settings")]
    [ProducesResponseType<SiteSettingsDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSettings(CancellationToken cancellationToken)
    {
        return Ok(await _siteSettingsService.GetAsync(cancellationToken));
    }
}
