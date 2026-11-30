namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>Sets how the spies are picked when the game starts (only before the game starts).</summary>
/// <param name="SpyPicking">Default gives everybody the same chance; Karmic favours a little the players who have not been a spy for a while.</param>
public record ResistanceSpyPickingRequestDto(ResistanceSpyPickingDto SpyPicking);
