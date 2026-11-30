namespace PartyKing.Domain.Entities.Games.Resistance;

// How the spies are picked at the deal: see SpyPicking.ISpyPicker, chosen in ResistanceDealer.Deal.
public partial class ResistanceGame
{
    /// <summary>Sets how the spies are picked at the next deal. Allowed until the game starts, open or not.</summary>
    public ResistanceOutcome SetSpyPicking(ResistanceSpyPicking picking)
    {
        if (IsStarted)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.SpyPickingLocked, this);
        }

        ConfigureRules(x => x.SpyPicking = picking);

        return Succeeded();
    }
}
