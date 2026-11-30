using PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

namespace PartyKing.Domain.Entities.Games.Resistance;

// The game master mode: the host or an admin does not play and chooses the spies by hand. See ResistanceGameMaster for
// the state, ResistanceDealer.Deal for how the choice is dealt and LobbyGame.CanSeat for who may not take a seat.
public partial class ResistanceGame
{
    /// <summary>The game master mode. A column of the game, never null; the mode is off unless it has a capacity.</summary>
    public ResistanceGameMaster GameMaster { get; internal set; } = new();

    /// <summary>
    /// How many spies the deal makes: the number the game master chose, else the one the rules give for the players.
    /// The one place that says it, so a rule that depends on it (the Assassin's characters) follows the game master.
    /// </summary>
    internal int SpyCount => GameMaster.IsOn ? GameMaster.SpyPlayerIds.Count : Rules.SpyCount(Players.Count);

    /// <summary>What orders the players at the deal so the first <see cref="SpyCount"/> are the spies.</summary>
    internal ISpyPicker SpyPicker => GameMaster.IsOn
        ? new ChosenSpyPicker(GameMaster.SpyPlayerIds)
        : SpyPickers.For(Rules.SpyPicking);

    /// <summary>
    /// Whether the finished game counts for the Karmic spy picking (see <see cref="ResistancePlayer.GamesSinceSpy"/>):
    /// not when the spies were chosen by hand, which says nothing about luck.
    /// </summary>
    internal bool CountsForSpyPicking => !GameMaster.IsOn;

    /// <summary>
    /// Puts the game in the game master mode in the given capacity, with no spies chosen yet. The same capacity again
    /// changes nothing; another one takes the role over and drops the choice. Allowed until the game starts, open or
    /// not, and only while nobody in that capacity holds a seat, so nobody is silently unseated.
    /// </summary>
    public ResistanceOutcome EnableGameMaster(ResistanceGameMasterCapacity capacity)
    {
        if (IsStarted)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.GameMasterLocked, this);
        }

        var probe = new ResistanceGameMaster { Capacity = capacity };
        if (Players.Any(probe.Bars))
        {
            return ResistanceOutcome.Failed(ResistanceFailure.GameMasterHasSeat, this);
        }

        if (GameMaster.Capacity == capacity)
        {
            return ResistanceOutcome.Success(this);
        }

        GameMaster.Enable(capacity);

        return Succeeded();
    }

    /// <summary>Takes the game out of the game master mode and drops the chosen spies. Allowed until the game starts.</summary>
    public ResistanceOutcome DisableGameMaster()
    {
        if (IsStarted)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.GameMasterLocked, this);
        }

        if (!GameMaster.IsOn)
        {
            return ResistanceOutcome.Success(this);
        }

        GameMaster.Disable();

        return Succeeded();
    }

    /// <summary>
    /// Chooses the spies, replacing the previous choice: distinct players of the game, at least one and at least one
    /// fewer than the players. Allowed until the game starts, in the game master mode only and only for the game
    /// master (<paramref name="by"/> is the capacity of whoever asks). A player who joins or leaves later is the game
    /// master's to account for: the start checks the choice again.
    /// </summary>
    public ResistanceOutcome SetSpies(ResistanceGameMasterCapacity by, IReadOnlyCollection<Guid> playerIds)
    {
        if (IsStarted)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.GameMasterLocked, this);
        }

        if (!GameMaster.IsOn)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.GameMasterOff, this);
        }

        if (GameMaster.Capacity != by)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.NotGameMaster, this);
        }

        if (ResistanceGameMaster.Check(playerIds, Players) is { } invalid)
        {
            return ResistanceOutcome.Failed(invalid, this);
        }

        GameMaster.Choose(playerIds);

        return Succeeded();
    }

    /// <summary>A player of the game master's capacity does not take a seat: they run the game.</summary>
    protected override bool CanSeat(ResistancePlayer player) => !GameMaster.Bars(player);

    /// <summary>A player who leaves is no longer one of the chosen spies.</summary>
    protected override void OnPlayerKicking(ResistancePlayer kicked)
    {
        GameMaster.Remove(kicked.PlayerId);
    }
}
