using PartyKing.Domain.Entities.Site;

namespace PartyKing.Domain.Repositories;

public interface ISiteSettingsRepository
{
    /// <summary>The site settings; the defaults when an admin never changed them.</summary>
    Task<SiteSettings> GetAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Saves the plot card timeout through <see cref="SiteSettings.ChangePlotWindowTimeout"/>, creating the row when
    /// there is none. A refused value saves nothing.
    /// </summary>
    Task<SiteSettingsFailure> ChangePlotWindowTimeoutAsync(int seconds, CancellationToken cancellationToken);
}
