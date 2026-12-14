using System;
using KPickleball.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KPickleball.Infrastructure.Migrations
{
    /// <summary>
    /// 대회: 내부/외부 구분, 종목(부문), 참가 신청의 파트너·결과(순위)
    /// </summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261214030000_AddTournamentDivisionsAndResults")]
    public partial class AddTournamentDivisionsAndResults : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ── Tournaments ──
            migrationBuilder.AddColumn<int>(
                name: "Kind", table: "Tournaments", type: "integer", nullable: false, defaultValue: 0);
            migrationBuilder.AddColumn<string>(
                name: "HostName", table: "Tournaments", type: "character varying(200)", maxLength: 200, nullable: true);
            migrationBuilder.AddColumn<string>(
                name: "ExternalUrl", table: "Tournaments", type: "character varying(500)", maxLength: 500, nullable: true);

            // ── TournamentDivisions ──
            migrationBuilder.CreateTable(
                name: "TournamentDivisions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    IsDoubles = table.Column<bool>(type: "boolean", nullable: false),
                    MaxTeams = table.Column<int>(type: "integer", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    TournamentId = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TournamentDivisions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TournamentDivisions_Tournaments_TournamentId",
                        column: x => x.TournamentId,
                        principalTable: "Tournaments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TournamentDivisions_TournamentId",
                table: "TournamentDivisions",
                column: "TournamentId");

            // ── TournamentEntries ──
            migrationBuilder.AddColumn<int>(
                name: "DivisionId", table: "TournamentEntries", type: "integer", nullable: true);
            migrationBuilder.AddColumn<int>(
                name: "PartnerUserId", table: "TournamentEntries", type: "integer", nullable: true);
            migrationBuilder.AddColumn<string>(
                name: "PartnerName", table: "TournamentEntries", type: "character varying(50)", maxLength: 50, nullable: true);
            migrationBuilder.AddColumn<string>(
                name: "Note", table: "TournamentEntries", type: "character varying(500)", maxLength: 500, nullable: true);
            migrationBuilder.AddColumn<int>(
                name: "Placement", table: "TournamentEntries", type: "integer", nullable: true);
            migrationBuilder.AddColumn<int>(
                name: "RegisteredById", table: "TournamentEntries", type: "integer", nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_TournamentEntries_DivisionId", table: "TournamentEntries", column: "DivisionId");
            migrationBuilder.CreateIndex(
                name: "IX_TournamentEntries_PartnerUserId", table: "TournamentEntries", column: "PartnerUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_TournamentEntries_TournamentDivisions_DivisionId",
                table: "TournamentEntries", column: "DivisionId",
                principalTable: "TournamentDivisions", principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
            migrationBuilder.AddForeignKey(
                name: "FK_TournamentEntries_Users_PartnerUserId",
                table: "TournamentEntries", column: "PartnerUserId",
                principalTable: "Users", principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(name: "FK_TournamentEntries_TournamentDivisions_DivisionId", table: "TournamentEntries");
            migrationBuilder.DropForeignKey(name: "FK_TournamentEntries_Users_PartnerUserId", table: "TournamentEntries");
            migrationBuilder.DropTable(name: "TournamentDivisions");
            migrationBuilder.DropIndex(name: "IX_TournamentEntries_DivisionId", table: "TournamentEntries");
            migrationBuilder.DropIndex(name: "IX_TournamentEntries_PartnerUserId", table: "TournamentEntries");
            foreach (var c in new[] { "DivisionId", "PartnerUserId", "PartnerName", "Note", "Placement", "RegisteredById" })
                migrationBuilder.DropColumn(name: c, table: "TournamentEntries");
            foreach (var c in new[] { "Kind", "HostName", "ExternalUrl" })
                migrationBuilder.DropColumn(name: c, table: "Tournaments");
        }
    }
}
