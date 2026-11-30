namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>Sets the timeout of the plot card windows of this game (only before the game starts).</summary>
/// <param name="Seconds">Null takes the site-wide value, 0 switches the timeout off, else between 10 and 600 seconds.</param>
public record ResistancePlotWindowTimeoutRequestDto(int? Seconds);
