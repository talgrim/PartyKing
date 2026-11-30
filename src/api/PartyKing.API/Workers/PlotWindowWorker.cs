using PartyKing.Application.Games.Services.Resistance;

namespace PartyKing.API.Workers;

/// <summary>
/// Ends the Resistance plot card windows that ran out of time. A short tick, because the sweep is one small query that
/// finds nothing unless a game is inside a window with a timeout; the clients count down on their own and wait for the
/// push this causes. It sweeps at startup too, which ends what ran out while the server was stopped.
/// </summary>
public class PlotWindowWorker : PeriodicSweepWorker
{
    private static readonly TimeSpan SweepInterval = TimeSpan.FromSeconds(5);

    public PlotWindowWorker(IServiceScopeFactory scopeFactory, ILogger<PlotWindowWorker> logger)
        : base(scopeFactory, logger)
    {
    }

    protected override TimeSpan Interval => SweepInterval;

    protected override string Name => "plot card window sweep";

    protected override Task SweepAsync(IServiceProvider services, CancellationToken stoppingToken)
    {
        return services.GetRequiredService<IPlotWindowSweep>().SweepAsync(stoppingToken);
    }
}
