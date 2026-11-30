using Microsoft.AspNetCore.Mvc;
using PartyKing.API.Authorization;
using PartyKing.API.Cookies;
using PartyKing.Application.Games.Services.Resistance;
using PartyKing.Contract.V1.Games.Resistance;

namespace PartyKing.API.Controllers.Games.Resistance;

/// <summary>What the players of a session's Resistance lobby were over the games they finished.</summary>
[Route(ResistanceRoute)]
public class ResistanceSummaryController : ResistanceControllerBase
{
    private readonly IResistanceSummaryService _summary;

    public ResistanceSummaryController(
        IHttpContextAccessor httpContextAccessor,
        IResistanceSummaryService summary,
        ISignedCookies cookies)
        : base(httpContextAccessor, cookies)
    {
        _summary = summary;
    }

    /// <summary>
    /// Anyone who unlocked the session: per player, the finished games of the lobby, the sides they were dealt and
    /// ended on and the games they won. 404 without a game.
    /// </summary>
    [HttpGet("summary")]
    [RequireSessionAccess]
    [ProducesResponseType<ResistanceSummaryDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(Guid sessionId, CancellationToken cancellationToken)
    {
        var result = await _summary.GetAsync(sessionId, cancellationToken);

        return result.Match(Ok, Problem);
    }
}
