namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>
/// The rules modules a game was played with, as flags, so a finished game can say which ones were on. One flag per
/// <see cref="ResistanceModule"/>, in the same order (<c>1 &lt;&lt; (int)module</c>; a test pins it). Stored as a number,
/// so the values never change.
/// </summary>
[Flags]
public enum ResistanceModuleFlags
{
    None = 0,
    PlotCards = 1,
    Inquisitor = 2,
    BlindSpies = 4,
    Reverser = 8,
    Defector = 16,
    Assassin = 32,
}
