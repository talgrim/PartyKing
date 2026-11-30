using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PartyKing.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddKarmicSpyPicking : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "GamesSinceSpy",
                table: "ResistancePlayers",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AlterColumn<string>(
                name: "Rules",
                table: "ResistanceGames",
                type: "TEXT",
                nullable: false,
                defaultValue: "{\"PlayerCounts\":{\"5\":{\"Spies\":2,\"TeamSizes\":[2,3,2,3,3],\"RequiredFails\":[1,1,1,1,1]},\"6\":{\"Spies\":2,\"TeamSizes\":[2,3,4,3,4],\"RequiredFails\":[1,1,1,1,1]},\"7\":{\"Spies\":3,\"TeamSizes\":[2,3,3,4,4],\"RequiredFails\":[1,1,1,2,1]},\"8\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"9\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"10\":{\"Spies\":4,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]}},\"PlotWindowTimeoutSeconds\":null,\"SpyPicking\":0,\"PlotCardsEnabled\":false,\"InquisitorEnabled\":false,\"BlindSpiesEnabled\":false,\"ReverserEnabled\":false,\"ReverserSides\":0,\"ReverserSpyKnowsSpies\":true,\"DefectorEnabled\":false,\"DefectorsKnowEachOther\":false,\"AssassinEnabled\":false,\"BodyGuardEnabled\":false,\"DeepCoverEnabled\":false,\"BlindSpyEnabled\":false,\"FalseCommanderEnabled\":false,\"OptionalSpyCharacters\":0,\"PlotDeck\":{\"OverheardConversation\":2,\"OpinionMaker\":2,\"EstablishConfidence\":1,\"OpenUp\":1,\"NoConfidence\":3,\"KeepingCloseEye\":2,\"StrongLeader\":2,\"InTheSpotlight\":1,\"TakeResponsibility\":1}}",
                oldClrType: typeof(string),
                oldType: "TEXT",
                oldDefaultValue: "{\"PlayerCounts\":{\"5\":{\"Spies\":2,\"TeamSizes\":[2,3,2,3,3],\"RequiredFails\":[1,1,1,1,1]},\"6\":{\"Spies\":2,\"TeamSizes\":[2,3,4,3,4],\"RequiredFails\":[1,1,1,1,1]},\"7\":{\"Spies\":3,\"TeamSizes\":[2,3,3,4,4],\"RequiredFails\":[1,1,1,2,1]},\"8\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"9\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"10\":{\"Spies\":4,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]}},\"PlotWindowTimeoutSeconds\":null,\"PlotCardsEnabled\":false,\"InquisitorEnabled\":false,\"BlindSpiesEnabled\":false,\"ReverserEnabled\":false,\"ReverserSides\":0,\"ReverserSpyKnowsSpies\":true,\"DefectorEnabled\":false,\"DefectorsKnowEachOther\":false,\"AssassinEnabled\":false,\"BodyGuardEnabled\":false,\"DeepCoverEnabled\":false,\"BlindSpyEnabled\":false,\"FalseCommanderEnabled\":false,\"OptionalSpyCharacters\":0,\"PlotDeck\":{\"OverheardConversation\":2,\"OpinionMaker\":2,\"EstablishConfidence\":1,\"OpenUp\":1,\"NoConfidence\":3,\"KeepingCloseEye\":2,\"StrongLeader\":2,\"InTheSpotlight\":1,\"TakeResponsibility\":1}}");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "GamesSinceSpy",
                table: "ResistancePlayers");

            migrationBuilder.AlterColumn<string>(
                name: "Rules",
                table: "ResistanceGames",
                type: "TEXT",
                nullable: false,
                defaultValue: "{\"PlayerCounts\":{\"5\":{\"Spies\":2,\"TeamSizes\":[2,3,2,3,3],\"RequiredFails\":[1,1,1,1,1]},\"6\":{\"Spies\":2,\"TeamSizes\":[2,3,4,3,4],\"RequiredFails\":[1,1,1,1,1]},\"7\":{\"Spies\":3,\"TeamSizes\":[2,3,3,4,4],\"RequiredFails\":[1,1,1,2,1]},\"8\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"9\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"10\":{\"Spies\":4,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]}},\"PlotWindowTimeoutSeconds\":null,\"PlotCardsEnabled\":false,\"InquisitorEnabled\":false,\"BlindSpiesEnabled\":false,\"ReverserEnabled\":false,\"ReverserSides\":0,\"ReverserSpyKnowsSpies\":true,\"DefectorEnabled\":false,\"DefectorsKnowEachOther\":false,\"AssassinEnabled\":false,\"BodyGuardEnabled\":false,\"DeepCoverEnabled\":false,\"BlindSpyEnabled\":false,\"FalseCommanderEnabled\":false,\"OptionalSpyCharacters\":0,\"PlotDeck\":{\"OverheardConversation\":2,\"OpinionMaker\":2,\"EstablishConfidence\":1,\"OpenUp\":1,\"NoConfidence\":3,\"KeepingCloseEye\":2,\"StrongLeader\":2,\"InTheSpotlight\":1,\"TakeResponsibility\":1}}",
                oldClrType: typeof(string),
                oldType: "TEXT",
                oldDefaultValue: "{\"PlayerCounts\":{\"5\":{\"Spies\":2,\"TeamSizes\":[2,3,2,3,3],\"RequiredFails\":[1,1,1,1,1]},\"6\":{\"Spies\":2,\"TeamSizes\":[2,3,4,3,4],\"RequiredFails\":[1,1,1,1,1]},\"7\":{\"Spies\":3,\"TeamSizes\":[2,3,3,4,4],\"RequiredFails\":[1,1,1,2,1]},\"8\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"9\":{\"Spies\":3,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]},\"10\":{\"Spies\":4,\"TeamSizes\":[3,4,4,5,5],\"RequiredFails\":[1,1,1,2,1]}},\"PlotWindowTimeoutSeconds\":null,\"SpyPicking\":0,\"PlotCardsEnabled\":false,\"InquisitorEnabled\":false,\"BlindSpiesEnabled\":false,\"ReverserEnabled\":false,\"ReverserSides\":0,\"ReverserSpyKnowsSpies\":true,\"DefectorEnabled\":false,\"DefectorsKnowEachOther\":false,\"AssassinEnabled\":false,\"BodyGuardEnabled\":false,\"DeepCoverEnabled\":false,\"BlindSpyEnabled\":false,\"FalseCommanderEnabled\":false,\"OptionalSpyCharacters\":0,\"PlotDeck\":{\"OverheardConversation\":2,\"OpinionMaker\":2,\"EstablishConfidence\":1,\"OpenUp\":1,\"NoConfidence\":3,\"KeepingCloseEye\":2,\"StrongLeader\":2,\"InTheSpotlight\":1,\"TakeResponsibility\":1}}");
        }
    }
}
