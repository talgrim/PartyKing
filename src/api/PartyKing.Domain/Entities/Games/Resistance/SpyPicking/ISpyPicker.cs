namespace PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

/// <summary>How the players are ordered at the deal, so that the first <c>spyCount</c> of them are the spies.</summary>
public interface ISpyPicker
{
    /// <summary>
    /// All <paramref name="players"/> in a random order whose first <paramref name="spyCount"/> are the spies. The rest
    /// of the order is what the modules deal their characters from ("the first standard player of a side"), so it must
    /// not favour anybody.
    /// </summary>
    List<ResistancePlayer> Pick(IReadOnlyCollection<ResistancePlayer> players, int spyCount, Random random);
}
