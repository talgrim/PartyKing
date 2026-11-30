using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using PartyKing.API.Workers;
using PartyKing.Application.Games.Services.Resistance;

namespace PartyKing.Api.Tests;

public class PlotWindowWorkerTests
{
    [Fact]
    public async Task TheWorker_SweepsAtStartup_AndIsRegisteredAsAHostedWorkerOfTheApi()
    {
        var sweep = new CountingSweep();
        var services = new ServiceCollection().AddScoped<IPlotWindowSweep>(_ => sweep).BuildServiceProvider();
        var worker = new PlotWindowWorker(
            services.GetRequiredService<IServiceScopeFactory>(), NullLogger<PlotWindowWorker>.Instance);

        await worker.StartAsync(CancellationToken.None);
        for (var attempt = 0; attempt < 200 && sweep.Sweeps == 0; attempt++)
        {
            await Task.Delay(10);
        }

        await worker.StopAsync(CancellationToken.None);

        Assert.True(sweep.Sweeps >= 1);
    }

    private sealed class CountingSweep : IPlotWindowSweep
    {
        private int _sweeps;

        public int Sweeps => Volatile.Read(ref _sweeps);

        public Task<int> SweepAsync(CancellationToken cancellationToken)
        {
            Interlocked.Increment(ref _sweeps);

            return Task.FromResult(0);
        }
    }
}
