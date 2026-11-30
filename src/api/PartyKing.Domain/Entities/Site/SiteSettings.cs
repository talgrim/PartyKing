using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Domain.Entities.Site;

/// <summary>Why the site settings were refused.</summary>
public enum SiteSettingsFailure
{
    None,

    /// <summary>The plot card timeout is neither 0 (off) nor within the allowed range.</summary>
    InvalidPlotWindowTimeout,
}

/// <summary>
/// The settings that apply to the whole site and that an admin changes at runtime. There is one row (<see cref="SingletonId"/>);
/// a site without a row uses <see cref="Defaults"/>.
/// </summary>
public class SiteSettings
{
    public const int SingletonId = 1;

    /// <summary>The plot card timeout of a site whose admin never changed it, in seconds.</summary>
    public const int DefaultPlotWindowTimeoutSeconds = 60;

    private SiteSettings()
    {
    }

    public int Id { get; private set; } = SingletonId;

    /// <summary>
    /// How long a Resistance plot card window waits for the players who hold a card before it counts them as not
    /// playing one, in seconds; 0 switches the timeout off. A game may set its own (<see cref="ResistanceRules.PlotWindowTimeoutSeconds"/>).
    /// </summary>
    public int PlotWindowTimeoutSeconds { get; private set; } = DefaultPlotWindowTimeoutSeconds;

    public static SiteSettings Defaults() => new();

    public SiteSettingsFailure ChangePlotWindowTimeout(int seconds)
    {
        if (!ResistanceRules.IsValidPlotWindowTimeout(seconds))
        {
            return SiteSettingsFailure.InvalidPlotWindowTimeout;
        }

        PlotWindowTimeoutSeconds = seconds;

        return SiteSettingsFailure.None;
    }
}
