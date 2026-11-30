using ErrorOr;
using PartyKing.Contract.V1.Site;
using PartyKing.Domain.Entities.Site;
using PartyKing.Domain.Repositories;

namespace PartyKing.Application.Site.Services;

public interface ISiteSettingsService
{
    Task<SiteSettingsDto> GetAsync(CancellationToken cancellationToken);

    /// <summary>
    /// The site-wide plot card timeout in seconds (0 is off). Read on every Resistance action, so it is served from
    /// memory once loaded.
    /// </summary>
    Task<int> GetPlotWindowTimeoutSecondsAsync(CancellationToken cancellationToken);

    Task<ErrorOr<SiteSettingsDto>> ChangeAsync(ChangeSiteSettingsRequestDto request, CancellationToken cancellationToken);
}

/// <summary>
/// Keeps the site settings in memory: there is one server, and every change goes through this service, so the copy is
/// replaced when a change is saved and never needs to expire.
/// </summary>
internal sealed class SiteSettingsService : ISiteSettingsService
{
    private readonly ISiteSettingsRepository _repository;
    private SiteSettingsDto? _cached;

    public SiteSettingsService(ISiteSettingsRepository repository)
    {
        _repository = repository;
    }

    public async Task<SiteSettingsDto> GetAsync(CancellationToken cancellationToken)
    {
        if (Volatile.Read(ref _cached) is { } cached)
        {
            return cached;
        }

        var settings = await _repository.GetAsync(cancellationToken);
        var loaded = new SiteSettingsDto(settings.PlotWindowTimeoutSeconds);
        Volatile.Write(ref _cached, loaded);

        return loaded;
    }

    public async Task<int> GetPlotWindowTimeoutSecondsAsync(CancellationToken cancellationToken)
    {
        return (await GetAsync(cancellationToken)).PlotWindowTimeoutSeconds;
    }

    public async Task<ErrorOr<SiteSettingsDto>> ChangeAsync(
        ChangeSiteSettingsRequestDto request, CancellationToken cancellationToken)
    {
        var failure = await _repository.ChangePlotWindowTimeoutAsync(request.PlotWindowTimeoutSeconds, cancellationToken);
        if (failure != SiteSettingsFailure.None)
        {
            return Error.Validation(
                "Site.InvalidPlotWindowTimeout", "The plot card timeout must be off or between 10 and 600 seconds.");
        }

        var changed = new SiteSettingsDto(request.PlotWindowTimeoutSeconds);
        Volatile.Write(ref _cached, changed);

        return changed;
    }
}
