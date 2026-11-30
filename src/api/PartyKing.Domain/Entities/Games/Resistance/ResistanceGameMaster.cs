namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>
/// The game master mode: the host or an admin does not play and defines a custom game instead, for now by choosing the
/// spies by hand. Stored in the columns of the game (a complex property), never null; off while
/// <see cref="Capacity"/> is null. The spies are a secret even before the start, so the ids never leave the Domain
/// but through <see cref="SpyPlayerIds"/>, which only the game master's own reading may expose. See
/// <see cref="ResistanceGame.EnableGameMaster"/> and <see cref="ResistanceGame.SetSpies"/> for the actions.
/// </summary>
public class ResistanceGameMaster
{
    // The setters are internal on purpose (EF sets them by reflection): the capacity and the spies only change
    // together, through Enable, Disable, Choose, Remove and ClearSpies.

    /// <summary>In which capacity the game is run; null while the mode is off.</summary>
    public ResistanceGameMasterCapacity? Capacity { get; internal set; }

    /// <summary>The spies as the ids of their players joined by commas, empty until chosen. One column, like the defector deck.</summary>
    internal string Spies { get; set; } = string.Empty;

    /// <summary>Whether the game is run by a game master.</summary>
    public bool IsOn => Capacity is not null;

    /// <summary>The players the game master chose as the spies, in the order they chose them; empty until chosen.</summary>
    public IReadOnlyList<Guid> SpyPlayerIds =>
        Spies.Length == 0 ? [] : Spies.Split(',').Select(Guid.Parse).ToList();

    /// <summary>Whether this seat belongs to the capacity that runs the game, so it may not be taken.</summary>
    public bool Bars(ResistancePlayer player)
    {
        return Capacity switch
        {
            ResistanceGameMasterCapacity.Host => player.ProfileId is not null,
            ResistanceGameMasterCapacity.Admin => player.IsAdminSeat && player.ProfileId is null,
            _ => false,
        };
    }

    /// <summary>
    /// Why these spies don't make a game among these players, or null when they do: each one has to be a distinct
    /// player of the game, and there have to be at least one of them and at least one player who is not a spy.
    /// </summary>
    internal static ResistanceFailure? Check(IReadOnlyCollection<Guid> spies, IReadOnlyCollection<ResistancePlayer> players)
    {
        if (spies.Distinct().Count() != spies.Count || spies.Any(id => players.All(x => x.PlayerId != id)))
        {
            return ResistanceFailure.UnknownSpy;
        }

        return spies.Count < 1 || spies.Count >= players.Count ? ResistanceFailure.InvalidSpyCount : null;
    }

    /// <summary>Puts the game in the given capacity with no spies chosen (the previous choice belonged to someone else).</summary>
    internal void Enable(ResistanceGameMasterCapacity capacity)
    {
        Capacity = capacity;
        Spies = string.Empty;
    }

    internal void Disable()
    {
        Capacity = null;
        Spies = string.Empty;
    }

    internal void Choose(IEnumerable<Guid> playerIds)
    {
        Spies = string.Join(',', playerIds);
    }

    /// <summary>Drops a player from the choice, when they are in it (a player who left).</summary>
    internal void Remove(Guid playerId)
    {
        Choose(SpyPlayerIds.Where(x => x != playerId));
    }

    /// <summary>Forgets the choice and keeps the mode, for a game that goes back to its lobby.</summary>
    internal void ClearSpies()
    {
        Spies = string.Empty;
    }
}
