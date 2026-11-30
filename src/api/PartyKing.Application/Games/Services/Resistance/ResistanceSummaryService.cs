using ErrorOr;
using PartyKing.Application.Mappings;
using PartyKing.Contract.V1.Games.Resistance;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Domain.Repositories;

namespace PartyKing.Application.Games.Services.Resistance;

/// <summary>What the players of a Resistance lobby were over the games they finished.</summary>
public interface IResistanceSummaryService
{
    /// <summary>
    /// The lobby's finished games per player. NotFound when the session has no game. Anyone who unlocked the session
    /// may ask: it holds only what the game-over reveal showed everybody, and a game that was never opened has none.
    /// </summary>
    Task<ErrorOr<ResistanceSummaryDto>> GetAsync(Guid sessionId, CancellationToken cancellationToken);
}

internal class ResistanceSummaryService : IResistanceSummaryService
{
    private readonly IResistanceGamesRepository _games;

    public ResistanceSummaryService(IResistanceGamesRepository games)
    {
        _games = games;
    }

    public async Task<ErrorOr<ResistanceSummaryDto>> GetAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var source = await _games.GetSummarySourceAsync(sessionId, cancellationToken);

        return source is null
            ? ResistanceErrors.NoGame
            : ResistanceSummary.Of(source).ToDto();
    }
}
