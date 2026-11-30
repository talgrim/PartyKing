namespace PartyKing.Domain.Entities.Games.Resistance;

// The confirmation windows (leader, confidence, peek) wait only for the players who hold a plot card, and may end by
// themselves after a timeout: see ResistanceFlow.OpenWindow for the first and the methods below for the second.
public partial class ResistanceGame
{
    /// <summary>
    /// Sets the timeout of the plot card windows of this game: null takes the site-wide value, 0 switches it off, else
    /// the seconds. Allowed until the game starts, open or not.
    /// </summary>
    public ResistanceOutcome SetPlotWindowTimeout(int? seconds)
    {
        if (IsStarted)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.PlotWindowTimeoutLocked, this);
        }

        if (seconds is { } value && !ResistanceRules.IsValidPlotWindowTimeout(value))
        {
            return ResistanceOutcome.Failed(ResistanceFailure.InvalidPlotWindowTimeout, this);
        }

        ConfigureRules(x => x.PlotWindowTimeoutSeconds = seconds);

        return Succeeded();
    }

    /// <summary>
    /// Starts the clock of a window that was just opened. The flow opens windows without knowing the time or the
    /// site-wide timeout, so whoever runs a game action calls this afterwards, in the same save: it stamps a window that
    /// is not armed yet (the deadline is the game's own timeout, else <paramref name="siteTimeoutSeconds"/>; 0 means no
    /// deadline) and clears the stamps once the game is out of a window. Calling it again changes nothing.
    /// </summary>
    public void ArmPlotWindow(DateTimeOffset now, int siteTimeoutSeconds)
    {
        if (!ResistancePhases.IsConfirmationWindow(Phase))
        {
            PlotWindowOpenedAt = null;
            PlotWindowDeadline = null;

            return;
        }

        if (PlotWindowOpenedAt is not null)
        {
            return;
        }

        var seconds = Rules.PlotWindowTimeoutSeconds ?? siteTimeoutSeconds;
        PlotWindowOpenedAt = now;
        PlotWindowDeadline = seconds > 0 ? now.AddSeconds(seconds) : null;
    }

    /// <summary>
    /// Ends a window whose deadline has passed: the players who hold a card and have not confirmed count as not
    /// playing one. Fails without a change when there is no such window, so the sweep can call it blindly.
    /// </summary>
    public ResistanceOutcome ExpirePlotWindow(DateTimeOffset now)
    {
        if (Inactive() is { } inactive)
        {
            return inactive;
        }

        if (!ResistancePhases.IsConfirmationWindow(Phase) || PlotWindowDeadline is not { } deadline || now < deadline)
        {
            return ResistanceOutcome.Failed(ResistanceFailure.CardNotPlayableNow, this);
        }

        foreach (var player in Players)
        {
            player.PassedLeaderWindow = true;
        }

        ResistanceFlow.EndWindowIfDone(this);

        return Succeeded();
    }
}
