namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>Switches the game master mode on or off (only before the game starts). The caller becomes the game master in their own capacity, host or admin.</summary>
/// <param name="Enabled">True: the caller runs the game and takes no seat. False: the game is played as usual and the chosen spies are dropped.</param>
public record ResistanceGameMasterRequestDto(bool Enabled);
