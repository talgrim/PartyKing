namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>Chooses the spies of a game run by a game master (only before the game starts, only by the game master).</summary>
/// <param name="PlayerIds">The spies: distinct players of the game, at least one and fewer than all of them.</param>
public record ResistanceSpiesRequestDto(IReadOnlyList<Guid>? PlayerIds);
