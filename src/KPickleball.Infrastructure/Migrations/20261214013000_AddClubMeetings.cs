using System;
using KPickleball.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KPickleball.Infrastructure.Migrations
{
    /// <summary>
    /// 요일별 정기 모임 테이블(ClubMeetings) + 현재 임원진 6개 모임 등록
    /// (장소/시간은 클럽목록 화면에서 운영진이 입력)
    /// </summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261214013000_AddClubMeetings")]
    public partial class AddClubMeetings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ClubMeetings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DayOfWeek = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    LeaderName = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    LeaderTitle = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Location = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    Address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    StartTime = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: true),
                    EndTime = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: true),
                    Contact = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    Note = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClubMeetings", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ClubMeetings_DayOfWeek_SortOrder",
                table: "ClubMeetings",
                columns: new[] { "DayOfWeek", "SortOrder" });

            migrationBuilder.Sql(@"
INSERT INTO ""ClubMeetings"" (""DayOfWeek"", ""Name"", ""LeaderName"", ""LeaderTitle"", ""IsActive"", ""SortOrder"", ""CreatedAt"", ""IsDeleted"") VALUES
(1, '월요일 모임', '변문수', '회장', TRUE, 0, NOW(), FALSE),
(2, '화요일 모임', '이미자', '반장', TRUE, 0, NOW(), FALSE),
(3, '수요일 모임', '김준영', '회장', TRUE, 0, NOW(), FALSE),
(4, '목요일 모임', '윤동회', '회장', TRUE, 0, NOW(), FALSE),
(5, '금요일 모임', '김준영', '회장', TRUE, 0, NOW(), FALSE),
(6, '토요일 모임', '신미영', '반장', TRUE, 0, NOW(), FALSE);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "ClubMeetings");
        }
    }
}
