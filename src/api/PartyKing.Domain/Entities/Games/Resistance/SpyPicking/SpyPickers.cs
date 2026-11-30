namespace PartyKing.Domain.Entities.Games.Resistance.SpyPicking;

/// <summary>The <see cref="ISpyPicker"/> of each <see cref="ResistanceSpyPicking"/>.</summary>
public static class SpyPickers
{
    private static readonly ISpyPicker Default = new DefaultSpyPicker();
    private static readonly ISpyPicker Karmic = new KarmicSpyPicker();

    public static ISpyPicker For(ResistanceSpyPicking picking) => picking switch
    {
        ResistanceSpyPicking.Karmic => Karmic,
        _ => Default,
    };
}
