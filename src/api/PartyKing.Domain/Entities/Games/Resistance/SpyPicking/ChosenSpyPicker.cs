using PartyKing.Domain.Entities.Games.Base;

namespace PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

/// <summary>
/// The spies are the ones the game master chose. They come first and the others after them, each group in a random
/// order of its own, so the modules that deal "the first standard player of a side" (the Assassin, for one) don't
/// always pick the same seat.
/// </summary>
public sealed class ChosenSpyPicker : ISpyPicker
{
    private readonly IReadOnlyCollection<Guid> _spyPlayerIds;

    public ChosenSpyPicker(IReadOnlyCollection<Guid> spyPlayerIds)
    {
        _spyPlayerIds = spyPlayerIds;
    }

    public List<ResistancePlayer> Pick(IReadOnlyCollection<ResistancePlayer> players, int spyCount, Random random)
    {
        var spies = players.Where(x => _spyPlayerIds.Contains(x.PlayerId)).Shuffled(random);
        var others = players.Where(x => !_spyPlayerIds.Contains(x.PlayerId)).Shuffled(random);

        return [.. spies, .. others];
    }
}
