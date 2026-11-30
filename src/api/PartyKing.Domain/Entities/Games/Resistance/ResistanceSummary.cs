namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>What one player was over the finished games of a lobby. A player is a <see cref="PlayerId"/>: one who was kicked and came back is a new one.</summary>
/// <param name="Name">The name of the player's latest game, or the name they sit under now.</param>
/// <param name="IsSeated">Whether the player is in the lobby now.</param>
/// <param name="Games">The finished games the player was in.</param>
/// <param name="AsResistance">The games the player was dealt the resistance in.</param>
/// <param name="AsSpy">The games the player was dealt a spy in.</param>
/// <param name="EndedAsResistance">The games the player ended on the resistance side (a Defector may differ from the dealt side).</param>
/// <param name="EndedAsSpy">The games the player ended on the spies' side.</param>
/// <param name="WinsAsResistance">The games won while ending on the resistance side.</param>
/// <param name="WinsAsSpy">The games won while ending on the spies' side.</param>
/// <param name="SwitchedSides">The games the player ended on another side than the one they were dealt.</param>
public sealed record ResistancePlayerSummary(
    Guid PlayerId,
    string Name,
    bool IsSeated,
    int Games,
    int AsResistance,
    int AsSpy,
    int EndedAsResistance,
    int EndedAsSpy,
    int WinsAsResistance,
    int WinsAsSpy,
    int SwitchedSides);

/// <summary>
/// The summary of a lobby: the finished games and what each player was in them. Made of the records alone, so it never
/// shows more than the game-over reveal did.
/// </summary>
public sealed record ResistanceSummary(
    int GamesPlayed,
    int ResistanceWins,
    int SpyWins,
    IReadOnlyList<ResistancePlayerSummary> Players)
{
    /// <summary>
    /// Counts the <paramref name="source"/>'s games per player. The players who sit in the lobby come first, in seating
    /// order (also those without a finished game, so a new player shows up at once), then the ones who left, by name.
    /// </summary>
    public static ResistanceSummary Of(ResistanceSummarySource source)
    {
        var games = source.Games.OrderBy(x => x.StartedAt).ToList();
        var seated = source.Seated.ToDictionary(x => x.PlayerId);
        var rows = games
            .SelectMany(game => game.Players.Select(player => (Game: game, Player: player)))
            .GroupBy(x => x.Player.PlayerId)
            .ToDictionary(x => x.Key, x => x.ToList());

        var players = seated.Values
            .Select(x => (Order: (int?)x.Order, Summary: Summarize(x.PlayerId, x.Name, true, rows.GetValueOrDefault(x.PlayerId))))
            .Concat(rows.Keys
                .Where(x => !seated.ContainsKey(x))
                .Select(x => (Order: (int?)null, Summary: Summarize(x, null, false, rows[x]))))
            .OrderBy(x => x.Order is null)
            .ThenBy(x => x.Order)
            .ThenBy(x => x.Summary.Name, StringComparer.CurrentCultureIgnoreCase)
            .Select(x => x.Summary)
            .ToList();

        return new ResistanceSummary(
            games.Count,
            games.Count(x => x.Winner == ResistanceRole.Resistance),
            games.Count(x => x.Winner == ResistanceRole.Spy),
            players);
    }

    private static ResistancePlayerSummary Summarize(
        Guid playerId, string? seatedName, bool isSeated, List<(ResistanceGameRecord Game, ResistanceGameRecordPlayer Player)>? rows)
    {
        var played = (rows ?? []).Select(x => x.Player).ToList();
        var latest = rows?.OrderBy(x => x.Game.StartedAt).LastOrDefault().Player;

        return new ResistancePlayerSummary(
            playerId,
            seatedName ?? latest?.Name ?? string.Empty,
            isSeated,
            played.Count,
            played.Count(x => x.InitialRole == ResistanceRole.Resistance),
            played.Count(x => x.InitialRole == ResistanceRole.Spy),
            played.Count(x => x.FinalRole == ResistanceRole.Resistance),
            played.Count(x => x.FinalRole == ResistanceRole.Spy),
            played.Count(x => x.FinalRole == ResistanceRole.Resistance && x.Won),
            played.Count(x => x.FinalRole == ResistanceRole.Spy && x.Won),
            played.Count(x => x.InitialRole != x.FinalRole));
    }
}
