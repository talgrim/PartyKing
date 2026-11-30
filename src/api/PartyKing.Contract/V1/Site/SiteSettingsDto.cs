namespace PartyKing.Contract.V1.Site;

/// <summary>The settings of the whole site, changed by an admin.</summary>
/// <param name="PlotWindowTimeoutSeconds">
/// How long a Resistance plot card window waits for the players who hold a card, in seconds; 0 means it waits
/// indefinitely. A game may override it.
/// </param>
public record SiteSettingsDto(int PlotWindowTimeoutSeconds);
