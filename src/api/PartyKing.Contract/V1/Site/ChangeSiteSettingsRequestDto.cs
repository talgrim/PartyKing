namespace PartyKing.Contract.V1.Site;

/// <param name="PlotWindowTimeoutSeconds">0 (off), or between 10 and 600 seconds.</param>
public record ChangeSiteSettingsRequestDto(int PlotWindowTimeoutSeconds);
