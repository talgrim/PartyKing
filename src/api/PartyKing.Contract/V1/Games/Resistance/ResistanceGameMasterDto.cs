namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>
/// The game master's own reading of the game master mode, for nobody else: the spies are a secret even before the
/// game starts, so they are not part of <see cref="ResistanceGameDto"/>.
/// </summary>
/// <param name="Capacity">In which capacity the game is run.</param>
/// <param name="SpyPlayerIds">The players chosen as the spies, empty until chosen.</param>
public record ResistanceGameMasterDto(ResistanceGameMasterCapacityDto Capacity, IReadOnlyList<Guid> SpyPlayerIds);
