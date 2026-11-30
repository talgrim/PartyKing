using PartyKing.Domain.Entities.Games.Base;

namespace PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

/// <summary>
/// Gives a player who has not been a spy for a while a slightly better chance to become one. A player's weight is
/// <c>1 + <see cref="WeightPerGame"/> · min(games since they were a spy, <see cref="MaxGames"/>)</c>, so it goes from 1
/// (they just were one) to <see cref="MaxWeight"/>. The spies are drawn by weighted sampling without replacement
/// (Efraimidis-Spirakis: each player gets the key <c>-ln(u) / weight</c> and the smallest keys win), one random number
/// per player. Weights only matter against each other, so a table that is equally "due" is dealt as the default is.
/// Then the spies and the others are each shuffled, so the order the modules deal characters from favours nobody.
/// </summary>
public sealed class KarmicSpyPicker : ISpyPicker
{
    /// <summary>How much a game without being a spy adds to the weight of a player.</summary>
    public const double WeightPerGame = 0.12;

    /// <summary>After how many games without being a spy the weight stops growing.</summary>
    public const int MaxGames = 15;

    /// <summary>The weight of a player who has not been a spy for <see cref="MaxGames"/> games or more.</summary>
    public const double MaxWeight = 1 + WeightPerGame * MaxGames;

    public static double WeightOf(int gamesSinceSpy)
    {
        return 1 + WeightPerGame * Math.Clamp(gamesSinceSpy, 0, MaxGames);
    }

    public List<ResistancePlayer> Pick(IReadOnlyCollection<ResistancePlayer> players, int spyCount, Random random)
    {
        var byKey = players
            .Select(x => (Player: x, Key: -Math.Log(1 - random.NextDouble()) / WeightOf(x.GamesSinceSpy)))
            .OrderBy(x => x.Key)
            .Select(x => x.Player)
            .ToList();

        var spies = byKey.Take(spyCount).Shuffled(random);
        var others = byKey.Skip(spyCount).Shuffled(random);

        return [.. spies, .. others];
    }
}
