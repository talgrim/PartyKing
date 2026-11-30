namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>
/// In which capacity somebody runs a game as its game master instead of playing: as the session host or as an admin.
/// It says whose seat the game bars (see <see cref="ResistanceGameMaster.Bars"/>), because the game knows a host by the
/// profile id of their seat and an admin only by <see cref="Base.LobbyPlayer.IsAdminSeat"/>, never by an account.
/// Stored by number, so only append.
/// </summary>
public enum ResistanceGameMasterCapacity
{
    /// <summary>The session host runs the game; the host takes no seat.</summary>
    Host = 0,

    /// <summary>An admin who is not the session host runs the game; no admin takes a seat.</summary>
    Admin = 1,
}
