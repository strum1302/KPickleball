using System;
using KPickleball.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KPickleball.Infrastructure.Migrations
{
    /// <summary>
    /// 갤러리: 영상 순서(SortOrder), 사진 갤러리 테이블(GalleryPhotos) + 기존 사진 9장 등록
    /// </summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261213230000_AddGallerySortAndPhotos")]
    public partial class AddGallerySortAndPhotos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "SortOrder",
                table: "Videos",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // 기존 영상은 지금처럼 최신 등록순으로 보이도록 Id 값을 순서로 사용
            migrationBuilder.Sql(@"UPDATE ""Videos"" SET ""SortOrder"" = ""Id"";");

            migrationBuilder.CreateTable(
                name: "GalleryPhotos",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ImageUrl = table.Column<string>(type: "text", nullable: false),
                    StoragePath = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    Category = table.Column<int>(type: "integer", nullable: false),
                    TakenAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    UploadedById = table.Column<int>(type: "integer", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GalleryPhotos", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GalleryPhotos_SortOrder",
                table: "GalleryPhotos",
                column: "SortOrder");

            // 기존에 코드에 고정되어 있던 사진 9장 (프론트 public/images/gallery) - 1번이 맨 앞
            migrationBuilder.Sql(@"
INSERT INTO ""GalleryPhotos"" (""Title"", ""ImageUrl"", ""StoragePath"", ""Category"", ""TakenAt"", ""SortOrder"", ""UploadedById"", ""CreatedAt"", ""UpdatedAt"", ""IsDeleted"")
SELECT '2026 6월 21일 8시 모임', '/images/gallery/061926_' || n || '.jpg', NULL, 1,
       TIMESTAMPTZ '2026-06-21 00:00:00+00', 10 - n, NULL, NOW(), NULL, FALSE
FROM generate_series(1, 9) AS n;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "GalleryPhotos");
            migrationBuilder.DropColumn(name: "SortOrder", table: "Videos");
        }
    }
}
