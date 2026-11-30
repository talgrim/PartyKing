namespace PartyKing.Domain.Entities.Games.Resistance;

/// <summary>
/// Why a Resistance action did not happen. One member per distinct answer the caller gets: two actions that refuse
/// for a similar reason in different words have their own member (for example the three "not a player" ones), because
/// the error codes and messages built from them are pinned by the tests.
/// </summary>
public enum ResistanceFailure
{
    NoGame,
    NotStarted,
    GameOver,

    /// <summary>The rules are refreshed only before the game is open to guests.</summary>
    RulesLocked,

    /// <summary>The plot cards are switched only before the game starts.</summary>
    PlotCardsLocked,

    NotOpen,
    AlreadyStarted,

    /// <summary>Fewer than <see cref="ResistanceGame.MinPlayers"/> players joined.</summary>
    NotEnoughPlayers,

    /// <summary>The game is still being played; only a finished one restarts.</summary>
    NotOver,

    /// <summary>The caller is not the player leading the mission, so they don't pick the team.</summary>
    NotLeaderToPick,

    TeamSubmitted,

    /// <summary>No team can be picked now: the game waits in a window where nobody has picked a team yet.</summary>
    NotSelectingTeam,

    /// <summary>The leader still has to hand out the plot cards.</summary>
    CardsNotDealt,

    /// <summary>Not exactly <see cref="ResistanceRules.TeamSize"/> distinct players.</summary>
    WrongTeamSize,

    UnknownTeamPlayer,

    /// <summary>The caller is not the player leading the mission, so they don't hand out the plot cards.</summary>
    NotLeaderToDeal,

    /// <summary>No cards are waiting to be handed out (add-on off, or already dealt).</summary>
    NotDealing,

    /// <summary>A card that was not drawn, is kept by the leader, or is given twice.</summary>
    UnknownDealCard,

    /// <summary>A receiver that is not a player, or the leader themselves.</summary>
    InvalidReceiver,

    /// <summary>Some of the cards to hand out are left.</summary>
    IncompleteDeal,

    /// <summary>The immediate cards are not being played.</summary>
    NotResolving,

    /// <summary>In the Spotlight is played while the mission cards are played, and the mission is not.</summary>
    NotPlayingMission,

    /// <summary>No such card, or it is not one that can be played this way.</summary>
    UnknownCard,

    /// <summary>The caller does not hold the card (to play it), or is not the one it shows the identity card to.</summary>
    NotYourCard,

    /// <summary>The card was played already (to play it), or has not been played yet (to confirm it).</summary>
    CardState,

    /// <summary>The target is not a legal one for the card.</summary>
    InvalidTarget,

    /// <summary>The card can't be played in this step of the round.</summary>
    CardNotPlayableNow,

    /// <summary>The caller did not join the game (a host or admin who only watches), so they don't confirm.</summary>
    NotPlayerToConfirm,

    /// <summary>The target has a face-up Opinion Maker and cards in hand, and the caller did not say which to take.</summary>
    ChoiceRequired,

    /// <summary>The caller did not join the game (a host or admin who only watches), so they don't vote.</summary>
    NotPlayerToVote,

    /// <summary>No team is up for a vote: it is not picked yet, or the votes are already in.</summary>
    NotVoting,

    /// <summary>The caller is an Opinion Maker and already revealed their vote, which can't be changed.</summary>
    VoteLocked,

    /// <summary>An Opinion Maker in play has not revealed their vote yet, so the others wait.</summary>
    OpinionMakersFirst,

    /// <summary>The caller did not join the game (a host or admin who only watches), so they don't play the mission.</summary>
    NotPlayerToPlay,

    /// <summary>No approved team is playing a mission.</summary>
    NoApprovedTeam,

    /// <summary>The caller is not on the team.</summary>
    NotOnTeam,

    AlreadyPlayed,

    /// <summary>A member of the resistance may only play Success.</summary>
    MustSucceed,

    /// <summary>Neither the leader nor a manager, so they don't continue.</summary>
    NotAllowedToContinue,

    /// <summary>The votes are not in yet, or the approved team's mission is still being played.</summary>
    NothingToContinue,

    /// <summary>The seat to release or take over is not a player of the game.</summary>
    UnknownSeat,

    /// <summary>The seat of the host or of an admin is never handed to a guest, so it can't be released.</summary>
    ManagerSeat,

    /// <summary>The seat was not released by the host or an admin (to take it over).</summary>
    SeatNotReleased,

    /// <summary>A device of the player is connected, so the seat is not free (to release it, or to take it over).</summary>
    SeatOnline,

    /// <summary>The Inquisitor module is switched only before the game starts.</summary>
    InquisitorLocked,

    /// <summary>Nobody is being examined: the game is not in the Inquisition step.</summary>
    NotInquisition,

    /// <summary>The caller does not hold the Inquisitor token (to examine), or is not the one who examined (to confirm).</summary>
    NotInquisitor,

    /// <summary>The player to examine is the holder, held the token before, or is not a player.</summary>
    InvalidExamineTarget,

    /// <summary>The holder already picked the player to examine; only the confirmation is left.</summary>
    AlreadyExamined,

    /// <summary>The holder has not picked a player to examine yet, so there is nothing to confirm.</summary>
    NotExamined,

    /// <summary>The Blind Spies variant is switched only before the game starts.</summary>
    BlindSpiesLocked,

    /// <summary>The Reverser module is switched only before the game starts.</summary>
    ReverserLocked,

    /// <summary>Only a Reverser plays a Reverse card.</summary>
    NotReverser,

    /// <summary>A Reverser among the spies plays Success or Reverse, never Fail.</summary>
    ReverserCannotFail,

    /// <summary>The Defector module is switched only before the game starts.</summary>
    DefectorLocked,

    /// <summary>The Assassin module is switched only before the game starts.</summary>
    AssassinLocked,

    /// <summary>The Assassin module does not combine with the Defector, the Reverser or Blind Spies.</summary>
    AssassinConflict,

    /// <summary>The game is not waiting for the Assassin's guess.</summary>
    NotAssassination,

    /// <summary>Only the Assassin names the Commander.</summary>
    NotAssassin,

    /// <summary>The player to name is the Assassin themselves or is not a player.</summary>
    InvalidAssassinationTarget,

    /// <summary>The optional spy characters (Deep Cover, Blind Spy, False Commander) do not all fit among the spies, next to the Assassin.</summary>
    TooManySpyCharacters,

    /// <summary>With 5 players the Body Guard needs Deep Cover or False Commander.</summary>
    BodyGuardNeedsCover,

    /// <summary>The timeout of the plot card windows is set only before the game starts.</summary>
    PlotWindowTimeoutLocked,

    /// <summary>The timeout is neither 0 (off) nor between the minimum and the maximum number of seconds.</summary>
    InvalidPlotWindowTimeout,

    /// <summary>How the spies are picked is set only before the game starts.</summary>
    SpyPickingLocked,
    /// <summary>The game master mode and the chosen spies are set only before the game starts.</summary>
    GameMasterLocked,

    /// <summary>Somebody in the game master's capacity holds a seat, so the game would play without its own game master.</summary>
    GameMasterHasSeat,

    /// <summary>The spies are chosen only in the game master mode.</summary>
    GameMasterOff,

    /// <summary>Only the game master, in the capacity that runs the game, chooses the spies.</summary>
    NotGameMaster,

    /// <summary>A chosen spy is not a player of the game, or is chosen twice.</summary>
    UnknownSpy,

    /// <summary>No spy is chosen, or every player is.</summary>
    InvalidSpyCount,

    /// <summary>The game master has not chosen valid spies among the players of the game yet.</summary>
    SpiesNotChosen,
}
