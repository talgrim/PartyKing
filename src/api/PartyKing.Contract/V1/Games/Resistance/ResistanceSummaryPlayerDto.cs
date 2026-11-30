namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>What one player was over the finished games of a lobby. A player who was kicked and joined again is a new one.</summary>
/// <param name="PlayerId">Identifies the player in the lobby.</param>
/// <param name="Name">The name of the player's latest game, or the one they sit under now.</param>
/// <param name="IsSeated">Whether the player is in the lobby now.</param>
/// <param name="Games">The finished games the player was in.</param>
/// <param name="AsResistance">The games the player was dealt the resistance in.</param>
/// <param name="AsSpy">The games the player was dealt a spy in.</param>
/// <param name="EndedAsResistance">The games the player ended on the resistance side (a Defector may switch).</param>
/// <param name="EndedAsSpy">The games the player ended on the spies' side.</param>
/// <param name="WinsAsResistance">The games won while ending on the resistance side.</param>
/// <param name="WinsAsSpy">The games won while ending on the spies' side.</param>
/// <param name="SwitchedSides">The games the player ended on another side than the one they were dealt (a Defector).</param>
public record ResistanceSummaryPlayerDto(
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
