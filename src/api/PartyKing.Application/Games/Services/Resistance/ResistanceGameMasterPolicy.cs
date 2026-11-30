using PartyKing.Application.Games.Services.Base;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Domain.Repositories;

namespace PartyKing.Application.Games.Services.Resistance;

/// <summary>
/// In which capacity a caller runs a game: the session host runs it as <see cref="ResistanceGameMasterCapacity.Host"/>
/// (also when they are an admin too), any other admin as <see cref="ResistanceGameMasterCapacity.Admin"/>. The game
/// itself only knows capacities, never accounts: an admin is no profile of the session (see
/// <see cref="ResistanceGameMasterCapacity"/>).
/// </summary>
internal sealed class ResistanceGameMasterPolicy
{
    private readonly ISessionsRepository _sessions;

    public ResistanceGameMasterPolicy(ISessionsRepository sessions)
    {
        _sessions = sessions;
    }

    /// <summary>The capacity the caller would run a game in, or null for a guest or a session that is gone.</summary>
    public async Task<ResistanceGameMasterCapacity?> CapacityOfAsync(
        Guid sessionId, GameCaller caller, CancellationToken cancellationToken)
    {
        var session = await _sessions.GetAsync(sessionId, cancellationToken);
        if (session is null)
        {
            return null;
        }

        if (session.IsHostedBy(caller.ProfileId))
        {
            return ResistanceGameMasterCapacity.Host;
        }

        return caller.IsAdmin ? ResistanceGameMasterCapacity.Admin : null;
    }
}
