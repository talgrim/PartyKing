namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>
/// One finished game of a lobby: who was on which side and who won. Written when the game ends (see
/// <see cref="ResistanceFlow.EndGame"/>), so it holds exactly what the game-over reveal shows, and kept when the game
/// is restarted or aborted. A game that was dropped before it ended leaves none. Deleted with the lobby.
/// </summary>
public class ResistanceGameRecord
{
    // EF; a record is made through Of
    internal ResistanceGameRecord()
    {
    }

    public Guid Id { get; internal set; }

    public Guid SessionId { get; internal set; }

    /// <summary>When the game was started; the order of the records.</summary>
    public DateTimeOffset StartedAt { get; internal set; }

    public ResistanceRole Winner { get; internal set; }

    /// <summary>The modules that were on (the rules cannot change once the game has started).</summary>
    public ResistanceModuleFlags Modules { get; internal set; }

    public List<ResistanceGameRecordPlayer> Players { get; internal set; } = [];

    /// <summary>The record of <paramref name="game"/>, which has just ended with <paramref name="winner"/>.</summary>
    internal static ResistanceGameRecord Of(ResistanceGame game, ResistanceRole winner)
    {
        var id = Guid.NewGuid();

        return new ResistanceGameRecord
        {
            Id = id,
            SessionId = game.SessionId,
            StartedAt = game.StartedAt ?? game.CreatedAt,
            Winner = winner,
            Modules = ModulesOf(game.Rules),
            Players = game.Players
                .OrderBy(x => x.Order)
                .Where(x => x.Role is not null)
                .Select(x => PlayerOf(id, x, winner))
                .ToList(),
        };
    }

    private static ResistanceGameRecordPlayer PlayerOf(Guid recordId, ResistancePlayer player, ResistanceRole winner)
    {
        var finalRole = player.Role!.Value;

        return new ResistanceGameRecordPlayer
        {
            GameRecordId = recordId,
            PlayerId = player.PlayerId,
            Name = player.Name,
            // A player dealt before the initial side was kept has none: the final side is the best there is
            InitialRole = player.InitialRole ?? finalRole,
            FinalRole = finalRole,
            Character = player.Character,
            Won = finalRole == winner,
        };
    }

    private static ResistanceModuleFlags ModulesOf(ResistanceRules rules)
    {
        return ResistanceModules.Registered
            .Where(x => x.IsOn(rules))
            .Aggregate(ResistanceModuleFlags.None, (flags, x) => flags | (ResistanceModuleFlags)(1 << (int)x.Module));
    }
}
