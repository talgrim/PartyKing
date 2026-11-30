using PartyKing.Domain.Entities.Games.Base;

namespace PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

/// <summary>Everybody has the same chance: a Fisher-Yates shuffle. Draws exactly what the deal always drew.</summary>
public sealed class DefaultSpyPicker : ISpyPicker
{
    public List<ResistancePlayer> Pick(IReadOnlyCollection<ResistancePlayer> players, int spyCount, Random random)
    {
        return players.Shuffled(random);
    }
}
