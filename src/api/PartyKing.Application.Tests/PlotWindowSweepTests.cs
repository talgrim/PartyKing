using Microsoft.Extensions.Logging.Abstractions;
using PartyKing.Application.Events;
using PartyKing.Application.Games.Services.Resistance;
using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Application.Tests;

/// <summary>The sweep that ends the plot card windows whose deadline passed.</summary>
public class PlotWindowSweepTests
{
    private static readonly CancellationToken Ct = CancellationToken.None;
    private static readonly TimeSpan Window = TimeSpan.FromSeconds(60);

    private readonly FakeClock _clock = new();
    private readonly FakeResistanceGamesRepository _games = new(new NullDomainEventDispatcher());

    private PlotWindowSweep CreateSweep()
    {
        return new PlotWindowSweep(_games, _clock, NullLogger<PlotWindowSweep>.Instance);
    }

    /// <summary>A game in the leader window since now, waiting for its third player, with the given deadline.</summary>
    private async Task<ResistanceGame> AddWindowAsync(TimeSpan? timeout)
    {
        var game = new ResistanceGame
        {
            SessionId = Guid.NewGuid(),
            IsOpen = true,
            StartedAt = _clock.UtcNow,
            Phase = ResistancePhase.LeaderWindow,
            PlotWindowOpenedAt = _clock.UtcNow,
            PlotWindowDeadline = timeout is { } span ? _clock.UtcNow + span : null,
        };
        game.Rules.PlotCardsEnabled = true;
        for (var i = 0; i < 5; i++)
        {
            game.Players.Add(new ResistancePlayer
            {
                PlayerId = Guid.NewGuid(),
                Order = i,
                Role = ResistanceRole.Resistance,
                PassedLeaderWindow = i != 2,
            });
        }

        game.LeaderPlayerId = game.Players[0].PlayerId;
        game.PlotCards.Add(new ResistancePlotCard
        {
            SessionId = game.SessionId,
            CardId = 0,
            Type = ResistancePlotCardType.KeepingCloseEye,
            Location = ResistancePlotCardLocation.Hand,
            HolderPlayerId = game.Players[2].PlayerId,
        });
        Assert.True(await _games.TryCreateAsync(game, Ct));

        return game;
    }

    [Fact]
    public async Task Sweep_EndsTheWindowsThatRanOut_AndLeavesTheOthersAlone()
    {
        var expired = await AddWindowAsync(Window);
        var open = await AddWindowAsync(TimeSpan.FromMinutes(5));
        var withoutTimeout = await AddWindowAsync(null);
        _clock.Advance(Window);

        var ended = await CreateSweep().SweepAsync(Ct);

        Assert.Equal(1, ended);
        Assert.Equal(ResistancePhase.SelectingTeam, expired.Phase);
        Assert.Null(expired.PlotWindowDeadline);
        Assert.Equal(ResistancePhase.LeaderWindow, open.Phase);
        Assert.Equal(ResistancePhase.LeaderWindow, withoutTimeout.Phase);
    }

    [Fact]
    public async Task Sweep_BeforeTheDeadline_EndsNothing()
    {
        var game = await AddWindowAsync(Window);
        _clock.Advance(Window - TimeSpan.FromSeconds(1));

        Assert.Equal(0, await CreateSweep().SweepAsync(Ct));
        Assert.Equal(ResistancePhase.LeaderWindow, game.Phase);
    }

    [Fact]
    public async Task Sweep_CountsAWindowOnlyOnce()
    {
        await AddWindowAsync(Window);
        _clock.Advance(Window);
        var sweep = CreateSweep();

        Assert.Equal(1, await sweep.SweepAsync(Ct));
        Assert.Equal(0, await sweep.SweepAsync(Ct));
    }
}
