using System;
using KPickleball.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KPickleball.Infrastructure.Migrations
{
    /// <summary>
    /// 멤버십: 직책(Position), 연락처, 가입 인사, 승인 정보, 운영진 메모 추가
    /// </summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261213190000_AddMembershipPosition")]
    public partial class AddMembershipPosition : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "Position",
                table: "Users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "Phone",
                table: "Users",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "JoinMessage",
                table: "Users",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ApprovedAt",
                table: "Users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ApprovedById",
                table: "Users",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AdminMemo",
                table: "Users",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            // 기존 관리자는 승인 상태로 보정, 기존 승인 회원은 승인일을 가입일로 채움
            migrationBuilder.Sql(@"UPDATE ""Users"" SET ""MemberStatus"" = 1 WHERE ""Role"" = 1;");
            migrationBuilder.Sql(@"UPDATE ""Users"" SET ""ApprovedAt"" = ""CreatedAt"" WHERE ""MemberStatus"" = 1 AND ""ApprovedAt"" IS NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "Position", table: "Users");
            migrationBuilder.DropColumn(name: "Phone", table: "Users");
            migrationBuilder.DropColumn(name: "JoinMessage", table: "Users");
            migrationBuilder.DropColumn(name: "ApprovedAt", table: "Users");
            migrationBuilder.DropColumn(name: "ApprovedById", table: "Users");
            migrationBuilder.DropColumn(name: "AdminMemo", table: "Users");
        }
    }
}
