using KPickleball.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KPickleball.Infrastructure.Migrations
{
    /// <summary>
    /// 토요일 모임 담당 이름 정정: 신미자 → 신미영
    /// (AddClubMeetings가 이미 적용된 DB를 위한 보정. 새 DB에는 영향 없음)
    /// </summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261214015500_FixSaturdayLeaderName")]
    public partial class FixSaturdayLeaderName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"UPDATE ""ClubMeetings"" SET ""LeaderName"" = '신미영', ""UpdatedAt"" = NOW()
WHERE ""LeaderName"" = '신미자' AND ""DayOfWeek"" = 6;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
