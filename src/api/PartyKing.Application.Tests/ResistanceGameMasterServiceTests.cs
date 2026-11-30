using ErrorOr;
using PartyKing.Application.Games.Services.Base;
using PartyKing.Contract.V1.Games.Resistance;

namespace PartyKing.Application.Tests;

/// <summary>
/// The game master mode through the lobby service: who may switch it on in which capacity, who chooses and reads the
/// spies, who may not take a seat, and what the start deals.
/// </summary>
public class ResistanceGameMasterServiceTests : ResistanceServiceTestBase
{
    private static readonly CancellationToken Ct = CancellationToken.None;
    private static readonly GameCaller Guest = new("guest", false);

    /// <summary>A host who is an admin too: the session host, so the game knows them as the host.</summary>
    private static readonly GameCaller HostWhoIsAnAdmin = new(HostId, true);

    private Task<ErrorOr<ResistanceGameDto>> EnableAsync(GameCaller caller) =>
        _lobbyService.SetGameMasterAsync(_id, true, caller, Ct);

    private Task<ErrorOr<ResistanceGameDto>> ChooseAsync(GameCaller caller, params Guid[] spies) =>
        _lobbyService.SetSpiesAsync(_id, spies, caller, Ct);

    private async Task<List<Guid>> PlayerIdsAsync() =>
        (await _lobbyService.GetAsync(_id, Admin, Ct)).Value.Players.Select(x => x.Id).ToList();

    [Fact]
    public async Task TheHostSwitchesItOn_AsTheHost_AndAnAdminAsAnAdmin()
    {
        await _lobbyService.CreateAsync(_id, Host, Ct);

        var byTheHost = await EnableAsync(Host);
        var byAnAdmin = await EnableAsync(Admin);

        Assert.Equal(ResistanceGameMasterCapacityDto.Host, byTheHost.Value.GameMaster);
        Assert.Equal(ResistanceGameMasterCapacityDto.Admin, byAnAdmin.Value.GameMaster);
    }

    [Fact]
    public async Task AHostWhoIsAnAdminToo_RunsTheGameAsTheHost()
    {
        await _lobbyService.CreateAsync(_id, Host, Ct);

        var enabled = await EnableAsync(HostWhoIsAnAdmin);

        Assert.Equal(ResistanceGameMasterCapacityDto.Host, enabled.Value.GameMaster);
    }

    [Fact]
    public async Task ANewGame_HasNoGameMaster_AndSwitchingItOffGoesBack()
    {
        var created = await _lobbyService.CreateAsync(_id, Host, Ct);
        Assert.Null(created.Value.GameMaster);
        await EnableAsync(Host);

        var off = await _lobbyService.SetGameMasterAsync(_id, false, Admin, Ct);

        Assert.Null(off.Value.GameMaster);
    }

    [Fact]
    public async Task Enabling_NeedsAGameAndAManager()
    {
        Assert.Equal(ErrorType.NotFound, (await EnableAsync(Host)).FirstError.Type);

        await _lobbyService.CreateAsync(_id, Host, Ct);

        Assert.Equal(ErrorType.Forbidden, (await EnableAsync(Guest)).FirstError.Type);
        Assert.Equal(ErrorType.Forbidden, (await _lobbyService.SetGameMasterAsync(_id, false, Guest, Ct)).FirstError.Type);
    }

    [Fact]
    public async Task Enabling_WhileTheHostHoldsASeat_IsAConflict_ButAnAdminMayStillRunTheGame()
    {
        await OpenGameAsync();
        await _lobbyService.JoinAsync(_id, null, Host, Ct);

        var byTheHost = await EnableAsync(Host);
        var byAnAdmin = await EnableAsync(Admin);

        Assert.Equal(ErrorType.Conflict, byTheHost.FirstError.Type);
        Assert.Equal("Resistance.GameMasterHasSeat", byTheHost.FirstError.Code);
        Assert.Equal(ResistanceGameMasterCapacityDto.Admin, byAnAdmin.Value.GameMaster);
    }

    [Fact]
    public async Task TheGameMasterHost_CannotTakeASeat_ButAnAdminCan()
    {
        await OpenGameAsync();
        await EnableAsync(Host);

        var host = await _lobbyService.JoinAsync(_id, null, Host, Ct);
        var hostWhoIsAnAdmin = await _lobbyService.JoinAsync(_id, null, HostWhoIsAnAdmin, Ct);
        var admin = await _lobbyService.JoinAsync(_id, null, Admin, Ct);

        Assert.Equal(ErrorType.Conflict, host.FirstError.Type);
        Assert.Equal("Resistance.Refused", host.FirstError.Code);
        Assert.True(hostWhoIsAnAdmin.IsError);
        Assert.False(admin.IsError);
    }

    [Fact]
    public async Task TheGameMasterAdmin_CannotTakeASeat_ButTheHostCan()
    {
        await OpenGameAsync();
        await EnableAsync(Admin);

        var admin = await _lobbyService.JoinAsync(_id, null, Admin, Ct);
        var host = await _lobbyService.JoinAsync(_id, null, Host, Ct);

        Assert.Equal("Resistance.Refused", admin.FirstError.Code);
        Assert.False(host.IsError);
    }

    [Fact]
    public async Task Guests_AlwaysJoin()
    {
        await OpenGameAsync();
        await EnableAsync(Host);

        var guest = await _lobbyService.JoinAsync(_id, "Guest", Guest, Ct);

        Assert.False(guest.IsError);
    }

    [Fact]
    public async Task OnlyTheGameMasterChoosesAndReadsTheSpies()
    {
        await OpenGameAndJoinAsync(5);
        await EnableAsync(Host);
        var players = await PlayerIdsAsync();

        var byAnAdmin = await ChooseAsync(Admin, players[0]);
        var byAGuest = await ChooseAsync(Guest, players[0]);
        var byTheGameMaster = await ChooseAsync(Host, players[0], players[1]);

        Assert.Equal(ErrorType.Forbidden, byAnAdmin.FirstError.Type);
        Assert.Equal("Resistance.NotGameMaster", byAnAdmin.FirstError.Code);
        Assert.Equal(ErrorType.Forbidden, byAGuest.FirstError.Type);
        Assert.False(byTheGameMaster.IsError);

        var read = await _lobbyService.GetGameMasterAsync(_id, Host, Ct);
        Assert.Equal(ResistanceGameMasterCapacityDto.Host, read.Value.Capacity);
        Assert.Equal(players.Take(2), read.Value.SpyPlayerIds);
        Assert.Equal("Resistance.NotGameMaster", (await _lobbyService.GetGameMasterAsync(_id, Admin, Ct)).FirstError.Code);
        Assert.Equal(ErrorType.Forbidden, (await _lobbyService.GetGameMasterAsync(_id, Guest, Ct)).FirstError.Type);
    }

    [Fact]
    public async Task TakingTheRoleOver_MakesTheNewGameMasterTheOnlyOneWhoReads_AndStartsWithNoSpies()
    {
        await OpenGameAndJoinAsync(5);
        await EnableAsync(Host);
        var players = await PlayerIdsAsync();
        await ChooseAsync(Host, players[0]);

        await EnableAsync(Admin);

        Assert.Empty((await _lobbyService.GetGameMasterAsync(_id, Admin, Ct)).Value.SpyPlayerIds);
        Assert.Equal(ErrorType.Forbidden, (await _lobbyService.GetGameMasterAsync(_id, Host, Ct)).FirstError.Type);
    }

    [Fact]
    public async Task Reading_NeedsAGameAndTheMode()
    {
        Assert.Equal(ErrorType.NotFound, (await _lobbyService.GetGameMasterAsync(_id, Host, Ct)).FirstError.Type);

        await _lobbyService.CreateAsync(_id, Host, Ct);

        var off = await _lobbyService.GetGameMasterAsync(_id, Host, Ct);
        Assert.Equal(ErrorType.NotFound, off.FirstError.Type);
        Assert.Equal("Resistance.NoGameMaster", off.FirstError.Code);
    }

    [Fact]
    public async Task ChoosingTheSpies_WithoutTheModeOrWithBadIds_IsRefused()
    {
        await OpenGameAndJoinAsync(5);
        var players = await PlayerIdsAsync();

        Assert.Equal("Resistance.GameMasterOff", (await ChooseAsync(Host, players[0])).FirstError.Code);

        await EnableAsync(Host);

        Assert.Equal("Resistance.InvalidSpyCount", (await _lobbyService.SetSpiesAsync(_id, null, Host, Ct)).FirstError.Code);
        Assert.Equal("Resistance.InvalidSpyCount", (await ChooseAsync(Host, players.ToArray())).FirstError.Code);
        Assert.Equal("Resistance.UnknownSpy", (await ChooseAsync(Host, Guid.NewGuid())).FirstError.Code);
    }

    [Fact]
    public async Task TheGameCannotStart_UntilTheGameMasterHasChosen()
    {
        await OpenGameAndJoinAsync(5);
        await EnableAsync(Host);

        var refused = await _roundService.StartAsync(_id, Host, Ct);

        Assert.Equal(ErrorType.Conflict, refused.FirstError.Type);
        Assert.Equal("Resistance.SpiesNotChosen", refused.FirstError.Code);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    [InlineData(4)]
    public async Task TheStart_MakesTheChosenPlayersTheSpies_AndTheGameMasterHasNoRole(int spies)
    {
        var callers = await OpenGameAndJoinAsync(5);
        await EnableAsync(Host);
        var chosen = callers.Take(spies).Select(x => x.PlayerId!.Value).ToArray();
        await ChooseAsync(Host, chosen);

        var started = await _roundService.StartAsync(_id, Host, Ct);

        Assert.False(started.IsError);
        Assert.Null(started.Value.YourPlayerId);
        Assert.Null(started.Value.YourRole);
        foreach (var caller in callers)
        {
            var role = (await _lobbyService.GetAsync(_id, caller, Ct)).Value.YourRole;
            Assert.Equal(
                chosen.Contains(caller.PlayerId!.Value) ? ResistanceRoleDto.Spy : ResistanceRoleDto.Resistance, role);
        }
    }

    [Fact]
    public async Task KickingAChosenSpy_DropsThemFromTheChoice()
    {
        await OpenGameAndJoinAsync(6);
        await EnableAsync(Host);
        var players = await PlayerIdsAsync();
        await ChooseAsync(Host, players[0], players[1]);

        await _lobbyService.KickAsync(_id, players[0], Host, Ct);

        Assert.Equal([players[1]], (await _lobbyService.GetGameMasterAsync(_id, Host, Ct)).Value.SpyPlayerIds);
    }

    [Fact]
    public async Task AfterTheStart_TheModeAndTheChoiceAreLocked_AndAbortingClearsTheSpies()
    {
        await OpenGameAndJoinAsync(5);
        await EnableAsync(Host);
        var players = await PlayerIdsAsync();
        await ChooseAsync(Host, players[0], players[1]);
        await _roundService.StartAsync(_id, Host, Ct);

        Assert.Equal(ErrorType.Conflict, (await ChooseAsync(Host, players[2])).FirstError.Type);
        Assert.Equal(ErrorType.Conflict, (await _lobbyService.SetGameMasterAsync(_id, false, Host, Ct)).FirstError.Type);

        await _roundService.AbortAsync(_id, Host, Ct);

        var afterwards = await _lobbyService.GetGameMasterAsync(_id, Host, Ct);
        Assert.Empty(afterwards.Value.SpyPlayerIds);
        Assert.Equal(ResistanceGameMasterCapacityDto.Host, (await _lobbyService.GetAsync(_id, Host, Ct)).Value.GameMaster);
    }
}
