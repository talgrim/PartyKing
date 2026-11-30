namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>A player who is in the lobby now: the summary tells them from the players who left (were kicked).</summary>
public sealed record ResistanceSeatedPlayer(Guid PlayerId, string Name, int Order);

/// <summary>What the summary of a lobby is made of: its finished games and who sits in it now, read without the game.</summary>
public sealed record ResistanceSummarySource(
    IReadOnlyList<ResistanceGameRecord> Games,
    IReadOnlyList<ResistanceSeatedPlayer> Seated);
