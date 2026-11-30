using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Domain.Tests;

/// <summary>
/// The plot card windows wait only for the players who hold a card in their hand, and may end by themselves once their
/// deadline passes.
/// </summary>
public class ResistanceGamePlotWindowTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 30, 20, 0, 0, TimeSpan.Zero);

    private readonly ResistanceGame _game = NewGame();

    private static ResistanceGame NewGame()
    {
        var game = new ResistanceGame
        {
            SessionId = Guid.NewGuid(),
            IsOpen = true,
            StartedAt = Now,
            Phase = ResistancePhase.SelectingTeam,
        };
        game.Rules.PlotCardsEnabled = true;
        for (var i = 0; i < 5; i++)
        {
            game.Players.Add(new ResistancePlayer { PlayerId = Guid.NewGuid(), Order = i, Role = ResistanceRole.Resistance });
        }

        game.LeaderPlayerId = game.Players[0].PlayerId;

        return game;
    }

    private ResistancePlotCard AddCard(
        ResistancePlotCardType type, ResistancePlotCardLocation location, ResistancePlayer holder)
    {
        var card = new ResistancePlotCard
        {
            SessionId = _game.SessionId,
            CardId = _game.PlotCards.Count,
            Type = type,
            Location = location,
            HolderPlayerId = holder.PlayerId,
        };
        _game.PlotCards.Add(card);

        return card;
    }

    private void OpenLeaderWindow()
    {
        // A rejected team opens the leader window for the next leader when a card is in a hand
        ResistanceFlow.RejectTeam(_game);
    }

    [Fact]
    public void OpeningAWindow_CountsThePlayersWithoutAHandCardAsConfirmed()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        AddCard(ResistancePlotCardType.OpinionMaker, ResistancePlotCardLocation.InPlay, _game.Players[3]);

        OpenLeaderWindow();

        Assert.Equal(ResistancePhase.LeaderWindow, _game.Phase);
        // Only the player with a card in their hand is waited for; the face-up Opinion Maker is not in a hand
        Assert.Equal(new[] { true, true, false, true, true }, _game.Players.Select(x => x.PassedLeaderWindow));
    }

    [Fact]
    public void OpeningAWindow_ForgetsTheClockOfTheLastOne()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        _game.PlotWindowOpenedAt = Now.AddMinutes(-5);
        _game.PlotWindowDeadline = Now.AddMinutes(-4);

        OpenLeaderWindow();

        Assert.Null(_game.PlotWindowOpenedAt);
        Assert.Null(_game.PlotWindowDeadline);
    }

    [Fact]
    public void AConfirmationOfSomeoneWithoutACard_DoesNotEndTheWindowForTheHolders()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        OpenLeaderWindow();

        Assert.Null(_game.PassLeaderWindow(_game.Players[4].PlayerId).Failure);

        Assert.Equal(ResistancePhase.LeaderWindow, _game.Phase);
    }

    [Fact]
    public void TheWindow_EndsWhenTheOnlyHolderConfirms()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        OpenLeaderWindow();

        Assert.Null(_game.PassLeaderWindow(_game.Players[2].PlayerId).Failure);

        Assert.Equal(ResistancePhase.SelectingTeam, _game.Phase);
    }

    [Fact]
    public void PlayingTheLastCardOfAHand_EndsTheWindowWhenNobodyElseIsWaitedFor()
    {
        // The confidence window: the holder's only card is In the Spotlight, played on a team member
        _game.Phase = ResistancePhase.ConfidenceWindow;
        _game.Players[1].IsOnTeam = true;
        _game.Players[2].IsOnTeam = true;
        var card = AddCard(ResistancePlotCardType.InTheSpotlight, ResistancePlotCardLocation.Hand, _game.Players[1]);
        foreach (var player in _game.Players.Where(x => x != _game.Players[1]))
        {
            player.PassedLeaderWindow = true;
        }

        var outcome = _game.PlayPlotCard(_game.Players[1].PlayerId, card.CardId, _game.Players[2].PlayerId, Now);

        Assert.Null(outcome.Failure);
        Assert.Equal(ResistancePhase.PlayingMission, _game.Phase);
    }

    [Fact]
    public void ArmPlotWindow_StartsTheClockOfAWindowWithTheSiteTimeout()
    {
        _game.Phase = ResistancePhase.LeaderWindow;

        _game.ArmPlotWindow(Now, siteTimeoutSeconds: 60);

        Assert.Equal(Now, _game.PlotWindowOpenedAt);
        Assert.Equal(Now.AddSeconds(60), _game.PlotWindowDeadline);
    }

    [Fact]
    public void ArmPlotWindow_PrefersTheTimeoutOfTheGame()
    {
        _game.Phase = ResistancePhase.PeekWindow;
        _game.Rules.PlotWindowTimeoutSeconds = 20;

        _game.ArmPlotWindow(Now, siteTimeoutSeconds: 60);

        Assert.Equal(Now.AddSeconds(20), _game.PlotWindowDeadline);
    }

    [Theory]
    [InlineData(null, 0)]
    [InlineData(0, 60)]
    public void ArmPlotWindow_WithTheTimeoutOff_SetsNoDeadline(int? gameSeconds, int siteSeconds)
    {
        _game.Phase = ResistancePhase.ConfidenceWindow;
        _game.Rules.PlotWindowTimeoutSeconds = gameSeconds;

        _game.ArmPlotWindow(Now, siteSeconds);

        Assert.Equal(Now, _game.PlotWindowOpenedAt);
        Assert.Null(_game.PlotWindowDeadline);
    }

    [Fact]
    public void ArmPlotWindow_CalledAgain_KeepsTheFirstDeadline()
    {
        _game.Phase = ResistancePhase.LeaderWindow;
        _game.ArmPlotWindow(Now, 60);

        _game.ArmPlotWindow(Now.AddSeconds(30), 120);

        Assert.Equal(Now, _game.PlotWindowOpenedAt);
        Assert.Equal(Now.AddSeconds(60), _game.PlotWindowDeadline);
    }

    [Fact]
    public void ArmPlotWindow_OutsideAWindow_ClearsTheClock()
    {
        _game.Phase = ResistancePhase.SelectingTeam;
        _game.PlotWindowOpenedAt = Now;
        _game.PlotWindowDeadline = Now.AddSeconds(60);

        _game.ArmPlotWindow(Now, 60);

        Assert.Null(_game.PlotWindowOpenedAt);
        Assert.Null(_game.PlotWindowDeadline);
    }

    [Fact]
    public void ExpirePlotWindow_BeforeTheDeadline_ChangesNothing()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        OpenLeaderWindow();
        _game.ArmPlotWindow(Now, 60);

        var outcome = _game.ExpirePlotWindow(Now.AddSeconds(59));

        Assert.False(outcome.Changed);
        Assert.Equal(ResistancePhase.LeaderWindow, _game.Phase);
    }

    [Fact]
    public void ExpirePlotWindow_AtTheDeadline_CountsTheHoldersWhoDidNotAnswerAsNotPlaying()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        AddCard(ResistancePlotCardType.StrongLeader, ResistancePlotCardLocation.Hand, _game.Players[3]);
        OpenLeaderWindow();
        _game.ArmPlotWindow(Now, 60);
        _game.PassLeaderWindow(_game.Players[2].PlayerId);

        var outcome = _game.ExpirePlotWindow(Now.AddSeconds(60));

        Assert.True(outcome.Changed);
        Assert.Equal(ResistancePhase.SelectingTeam, _game.Phase);
        Assert.Null(_game.PlotWindowOpenedAt);
        Assert.Null(_game.PlotWindowDeadline);
        // The cards stay where they were: the holders only did not play them in this window
        Assert.All(_game.PlotCards, x => Assert.Equal(ResistancePlotCardLocation.Hand, x.Location));
    }

    [Fact]
    public void ExpirePlotWindow_WithoutADeadline_ChangesNothing()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        OpenLeaderWindow();
        _game.ArmPlotWindow(Now, siteTimeoutSeconds: 0);

        var outcome = _game.ExpirePlotWindow(Now.AddDays(1));

        Assert.False(outcome.Changed);
        Assert.Equal(ResistancePhase.LeaderWindow, _game.Phase);
    }

    [Fact]
    public void ExpirePlotWindow_OutsideAWindow_ChangesNothing()
    {
        _game.PlotWindowDeadline = Now.AddSeconds(-1);

        var outcome = _game.ExpirePlotWindow(Now);

        Assert.False(outcome.Changed);
    }

    [Fact]
    public void Abort_InAnOpenWindow_DropsTheClockTheCardsAndTheConfirmationsSoTheSweepFindsNothing()
    {
        AddCard(ResistancePlotCardType.NoConfidence, ResistancePlotCardLocation.Hand, _game.Players[2]);
        AddCard(ResistancePlotCardType.StrongLeader, ResistancePlotCardLocation.Hand, _game.Players[3]);
        OpenLeaderWindow();
        _game.ArmPlotWindow(Now, 60);
        _game.PassLeaderWindow(_game.Players[2].PlayerId);

        var outcome = _game.Abort();
        // The state the plot window sweep acts on, as the action runner leaves it after the save
        _game.ArmPlotWindow(Now, 60);
        var late = _game.ExpirePlotWindow(Now.AddDays(1));

        Assert.True(outcome.Changed);
        Assert.Equal(ResistancePhase.SelectingTeam, _game.Phase);
        Assert.Null(_game.PlotWindowOpenedAt);
        Assert.Null(_game.PlotWindowDeadline);
        Assert.Empty(_game.PlotCards);
        Assert.All(_game.Players, x => Assert.False(x.PassedLeaderWindow));
        Assert.False(late.Changed);
        Assert.Equal(ResistanceFailure.NotStarted, late.Failure);
    }

    [Theory]
    [InlineData(null)]
    [InlineData(0)]
    [InlineData(10)]
    [InlineData(600)]
    public void SetPlotWindowTimeout_TakesTheSiteValueTheOffValueOrASecondsInRange(int? seconds)
    {
        var game = new ResistanceGame { SessionId = Guid.NewGuid() };

        var outcome = game.SetPlotWindowTimeout(seconds);

        Assert.Null(outcome.Failure);
        Assert.Equal(seconds, game.Rules.PlotWindowTimeoutSeconds);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(1)]
    [InlineData(9)]
    [InlineData(601)]
    public void SetPlotWindowTimeout_OutOfRange_IsRefusedAndChangesNothing(int seconds)
    {
        var game = new ResistanceGame { SessionId = Guid.NewGuid() };

        var outcome = game.SetPlotWindowTimeout(seconds);

        Assert.Equal(ResistanceFailure.InvalidPlotWindowTimeout, outcome.Failure);
        Assert.Null(game.Rules.PlotWindowTimeoutSeconds);
    }

    [Fact]
    public void SetPlotWindowTimeout_OnceTheGameStarted_IsLocked()
    {
        var outcome = _game.SetPlotWindowTimeout(30);

        Assert.Equal(ResistanceFailure.PlotWindowTimeoutLocked, outcome.Failure);
        Assert.Null(_game.Rules.PlotWindowTimeoutSeconds);
    }
}
