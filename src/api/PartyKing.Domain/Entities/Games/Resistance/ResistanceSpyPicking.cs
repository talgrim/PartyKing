namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>
/// How the spies of a Resistance game are picked when it starts. Stored in the rules JSON by number, so only append;
/// <see cref="Default"/> is 0 because it is the default.
/// </summary>
public enum ResistanceSpyPicking
{
    /// <summary>Everybody has the same chance: the players are shuffled and the first ones are the spies.</summary>
    Default = 0,

    /// <summary>
    /// A player who has not been a spy for a while is a little more likely to be one (see
    /// <see cref="SpyPicking.KarmicSpyPicker"/>), which evens the sides out over a long session.
    /// </summary>
    Karmic = 1,
}
