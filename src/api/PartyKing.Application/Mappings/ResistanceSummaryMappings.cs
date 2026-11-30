using PartyKing.Contract.V1.Games.Resistance;
using PartyKing.Domain.Entities.Games.Resistance;
using Riok.Mapperly.Abstractions;

namespace PartyKing.Application.Mappings;

/// <summary>The summary of a lobby holds no secret, so unlike the game view it is mapped member by member.</summary>
[Mapper]
internal static partial class ResistanceSummaryMappings
{
    public static partial ResistanceSummaryDto ToDto(this ResistanceSummary summary);

    private static partial ResistanceSummaryPlayerDto ToDto(ResistancePlayerSummary player);
}
