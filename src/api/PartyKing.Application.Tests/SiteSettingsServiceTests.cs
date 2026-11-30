using ErrorOr;
using PartyKing.Application.Site.Services;
using PartyKing.Contract.V1.Site;
using PartyKing.Domain.Entities.Site;
using PartyKing.Domain.Repositories;

namespace PartyKing.Application.Tests;

/// <summary>The site settings are read from memory once loaded and replaced when an admin saves a change.</summary>
public class SiteSettingsServiceTests
{
    private static readonly CancellationToken Ct = CancellationToken.None;

    private readonly CountingSiteSettingsRepository _repository = new();

    private SiteSettingsService CreateService() => new(_repository);

    [Fact]
    public async Task GetAsync_ReadsTheRepositoryOnce_AndServesTheRestFromMemory()
    {
        var service = CreateService();

        Assert.Equal(60, (await service.GetAsync(Ct)).PlotWindowTimeoutSeconds);
        Assert.Equal(60, await service.GetPlotWindowTimeoutSecondsAsync(Ct));
        Assert.Equal(1, _repository.Reads);
    }

    [Fact]
    public async Task ChangeAsync_SavesTheValue_AndTheNextReadSeesItWithoutAnotherQuery()
    {
        var service = CreateService();
        await service.GetAsync(Ct);

        var changed = await service.ChangeAsync(new ChangeSiteSettingsRequestDto(0), Ct);

        Assert.False(changed.IsError);
        Assert.Equal(0, changed.Value.PlotWindowTimeoutSeconds);
        Assert.Equal(0, await service.GetPlotWindowTimeoutSecondsAsync(Ct));
        Assert.Equal(0, _repository.Settings.PlotWindowTimeoutSeconds);
        Assert.Equal(1, _repository.Reads);
    }

    [Theory]
    [InlineData(5)]
    [InlineData(601)]
    [InlineData(-1)]
    public async Task ChangeAsync_RefusesAValueOutOfRange_AndKeepsTheOldOne(int seconds)
    {
        var service = CreateService();

        var changed = await service.ChangeAsync(new ChangeSiteSettingsRequestDto(seconds), Ct);

        Assert.True(changed.IsError);
        Assert.Equal(ErrorType.Validation, changed.FirstError.Type);
        Assert.Equal(60, await service.GetPlotWindowTimeoutSecondsAsync(Ct));
    }

    private sealed class CountingSiteSettingsRepository : ISiteSettingsRepository
    {
        public SiteSettings Settings { get; } = SiteSettings.Defaults();

        public int Reads { get; private set; }

        public Task<SiteSettings> GetAsync(CancellationToken cancellationToken)
        {
            Reads++;

            return Task.FromResult(Settings);
        }

        public Task<SiteSettingsFailure> ChangePlotWindowTimeoutAsync(int seconds, CancellationToken cancellationToken)
        {
            return Task.FromResult(Settings.ChangePlotWindowTimeout(seconds));
        }
    }
}
