namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>
/// The finished games of a Resistance lobby: how many, who won them and what each player was in them. Made of the
/// games that were played to the end only, so it shows nothing the game-over reveal did not.
/// </summary>
/// <param name="GamesPlayed">The games played to the end; one that was aborted or restarted before it ended is not counted.</param>
/// <param name="ResistanceWins">The games the resistance won.</param>
/// <param name="SpyWins">The games the spies won.</param>
/// <param name="Players">The players in the lobby now, in seating order, then the ones who left, by name.</param>
public record ResistanceSummaryDto(
    int GamesPlayed,
    int ResistanceWins,
    int SpyWins,
    IReadOnlyList<ResistanceSummaryPlayerDto> Players);
