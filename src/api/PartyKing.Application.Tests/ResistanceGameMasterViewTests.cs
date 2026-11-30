using System.Text.Json;
using PartyKing.Application.Mappings;
using PartyKing.Contract.V1.Games.Resistance;
using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Application.Tests;

/// <summary>
/// The chosen spies are a secret even before the game starts, because a guest may watch an open game. No view of the
/// game carries them: the view of every kind of viewer is the same whatever was chosen, and only says who runs the game.
/// </summary>
public class ResistanceGameMasterViewTests
{
    private static readonly DateTimeOffset Now = DateTimeOffset.UnixEpoch;

    private static ResistanceGame NewLobby()
    {
        var game = new ResistanceGame { CreatedAt = Now, IsOpen = true, Rules = ResistanceRules.Default() };
        for (var i = 0; i < 6; i++)
        {
            game.Players.Add(new ResistancePlayer { PlayerId = new Guid(i + 1, 0, 0, new byte[8]), Order = i, Name = $"P{i}" });
        }

        return game;
    }

    private static string Json(ResistanceGame game, ResistancePlayer? you) =>
        JsonSerializer.Serialize(ResistanceGameViewBuilder.Build(game, you, Now));

    [Fact]
    public void TheView_SaysWhoRunsTheGame_ButNotWhichSpiesWereChosen()
    {
        var game = NewLobby();
        game.EnableGameMaster(ResistanceGameMasterCapacity.Admin);
        var viewers = new ResistancePlayer?[] { null, game.Players[0], game.Players[5] };
        var before = viewers.Select(x => Json(game, x)).ToList();

        game.SetSpies(ResistanceGameMasterCapacity.Admin, [game.Players[0].PlayerId, game.Players[3].PlayerId]);

        var after = viewers.Select(x => Json(game, x)).ToList();
        Assert.Equal(before, after);
        Assert.Equal(
            ResistanceGameMasterCapacityDto.Admin, ResistanceGameViewBuilder.Build(game, null, Now).GameMaster);
    }

    [Fact]
    public void ANewGame_ShowsNoGameMaster()
    {
        Assert.Null(ResistanceGameViewBuilder.Build(NewLobby(), null, Now).GameMaster);
    }

    [Fact]
    public void TheGameDto_HasNoMemberThatCouldCarryTheChoice()
    {
        var names = typeof(ResistanceGameDto).GetProperties().Select(x => x.Name).ToList();

        Assert.Contains("GameMaster", names);
        Assert.DoesNotContain(names, x => x.Contains("Spies", StringComparison.Ordinal) && x != "FellowSpies");
    }
}
