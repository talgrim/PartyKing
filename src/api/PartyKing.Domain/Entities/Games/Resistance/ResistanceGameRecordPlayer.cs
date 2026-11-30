namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>
/// What one player was in one finished game (see <see cref="ResistanceGameRecord"/>). The name is copied, and there is
/// no link to <see cref="ResistancePlayer"/>: a kicked player's row is gone, their history is not.
/// </summary>
public class ResistanceGameRecordPlayer
{
    // EF; a record is made through ResistanceGameRecord.Of
    internal ResistanceGameRecordPlayer()
    {
    }

    public Guid GameRecordId { get; internal set; }

    public Guid PlayerId { get; internal set; }

    /// <summary>The name the player had when the game ended.</summary>
    public string Name { get; internal set; } = string.Empty;

    /// <summary>The side the player was dealt.</summary>
    public ResistanceRole InitialRole { get; internal set; }

    /// <summary>The side the player was on when the game ended; differs from <see cref="InitialRole"/> after a Defector's switch.</summary>
    public ResistanceRole FinalRole { get; internal set; }

    public ResistanceCharacter Character { get; internal set; }

    /// <summary>Whether the player's final side won: a Defector wins with the side they ended on.</summary>
    public bool Won { get; internal set; }
}
