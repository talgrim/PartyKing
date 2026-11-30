using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PartyKing.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddResistanceGameRecords : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "InitialRole",
                table: "ResistancePlayers",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ResistanceGameRecords",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    SessionId = table.Column<Guid>(type: "TEXT", nullable: false),
                    StartedAt = table.Column<DateTimeOffset>(type: "TEXT", nullable: false),
                    Winner = table.Column<int>(type: "INTEGER", nullable: false),
                    Modules = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ResistanceGameRecords", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ResistanceGameRecords_ResistanceGames_SessionId",
                        column: x => x.SessionId,
                        principalTable: "ResistanceGames",
                        principalColumn: "SessionId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ResistanceGameRecordPlayers",
                columns: table => new
                {
                    GameRecordId = table.Column<Guid>(type: "TEXT", nullable: false),
                    PlayerId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    InitialRole = table.Column<int>(type: "INTEGER", nullable: false),
                    FinalRole = table.Column<int>(type: "INTEGER", nullable: false),
                    Character = table.Column<int>(type: "INTEGER", nullable: false),
                    Won = table.Column<bool>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ResistanceGameRecordPlayers", x => new { x.GameRecordId, x.PlayerId });
                    table.ForeignKey(
                        name: "FK_ResistanceGameRecordPlayers_ResistanceGameRecords_GameRecordId",
                        column: x => x.GameRecordId,
                        principalTable: "ResistanceGameRecords",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ResistanceGameRecords_SessionId_StartedAt",
                table: "ResistanceGameRecords",
                columns: new[] { "SessionId", "StartedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ResistanceGameRecordPlayers");

            migrationBuilder.DropTable(
                name: "ResistanceGameRecords");

            migrationBuilder.DropColumn(
                name: "InitialRole",
                table: "ResistancePlayers");
        }
    }
}
