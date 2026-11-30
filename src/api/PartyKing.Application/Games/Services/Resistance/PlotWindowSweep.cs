using Microsoft.Extensions.Logging;
using PartyKing.Application.System;
using PartyKing.Domain.Entities.Games.Resistance;
using PartyKing.Domain.Repositories;

namespace PartyKing.Application.Games.Services.Resistance;

public interface IPlotWindowSweep
{
    /// <summary>
    /// Ends the plot card windows whose deadline has passed, as if the players who hold a card and did not confirm had
    /// confirmed that they play none, and says how many it ended. A game that fails is logged and tried again by the
    /// next sweep.
    /// </summary>
    Task<int> SweepAsync(CancellationToken cancellationToken);
}

internal class PlotWindowSweep : IPlotWindowSweep
{
    private readonly IResistanceGamesRepository _games;
    private readonly IDateTimeProvider _clock;
    private readonly ILogger<PlotWindowSweep> _logger;

    public PlotWindowSweep(IResistanceGamesRepository games, IDateTimeProvider clock, ILogger<PlotWindowSweep> logger)
    {
        _games = games;
        _clock = clock;
        _logger = logger;
    }

    public async Task<int> SweepAsync(CancellationToken cancellationToken)
    {
        var expired = await _games.ListExpiredPlotWindowsAsync(_clock.UtcNow, cancellationToken);
        var ended = 0;

        foreach (var sessionId in expired)
        {
            try
            {
                // Under the session's write lock like every action; a window that was ended meanwhile is no longer
                // expired and the outcome is a failure that changes nothing
                var outcome = await _games.UpdateAsync(
                    sessionId,
                    nameof(IPlotWindowSweep.SweepAsync),
                    ResistanceOutcome.NoGame,
                    game => game.ExpirePlotWindow(_clock.UtcNow),
                    cancellationToken);

                if (outcome.Changed)
                {
                    ended++;
                }
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                _logger.LogError(exception, "Ending the plot card window of session {SessionId} failed", sessionId);
            }
        }

        return ended;
    }
}
