using System.Security.Claims;
using KPickleball.Application.DTOs;
using KPickleball.Application.Interfaces;
using KPickleball.Domain.Authorization;
using KPickleball.Domain.Entities;
using KPickleball.Domain.Enums;
using KPickleball.Infrastructure.Data;
using KPickleball.Infrastructure.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KPickleball.API.Controllers;

/// <summary>사진 갤러리. 조회는 누구나, 업로드/수정/삭제/순서는 gallery.manage 권한</summary>
[ApiController]
[Route("api/photos")]
public class PhotosController : ControllerBase
{
    private static readonly HashSet<string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
        { "image/jpeg", "image/png", "image/webp", "image/gif" };
    private const long MaxFileBytes = 10 * 1024 * 1024;   // 파일당 10MB

    private readonly AppDbContext _db;
    private readonly IImageStorage _storage;

    public PhotosController(AppDbContext db, IImageStorage storage)
    {
        _db = db;
        _storage = storage;
    }

    // ── 목록 ─────────────────────────────────────────
    [HttpGet]
    public async Task<IActionResult> GetPhotos(
        [FromQuery] string? category, [FromQuery] string? sort,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 24)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var q = _db.GalleryPhotos.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(category) && Enum.TryParse<PhotoCategory>(category, true, out var cat))
            q = q.Where(p => p.Category == cat);

        q = (sort ?? "custom").ToLower() switch
        {
            "latest" => q.OrderByDescending(p => p.TakenAt ?? p.CreatedAt).ThenByDescending(p => p.Id),
            "oldest" => q.OrderBy(p => p.TakenAt ?? p.CreatedAt).ThenBy(p => p.Id),
            _        => q.OrderByDescending(p => p.SortOrder).ThenByDescending(p => p.CreatedAt),
        };

        var total = await q.CountAsync();
        var items = (await q.Skip((page - 1) * pageSize).Take(pageSize).ToListAsync())
            .Select(ToDto).ToList();

        return Ok(new PagedResultDto<GalleryPhotoDto>(items, total, page, pageSize,
            (int)Math.Ceiling(total / (double)pageSize)));
    }

    // ── 업로드 (여러 장) ──────────────────────────────
    [Authorize(Policy = Permissions.GalleryManage)]
    [HttpPost]
    [RequestSizeLimit(100 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 100 * 1024 * 1024)]
    public async Task<IActionResult> Upload(
        [FromForm] List<IFormFile> files, [FromForm] string? title,
        [FromForm] string? category, [FromForm] DateTime? takenAt)
    {
        if (files == null || files.Count == 0)
            return BadRequest(new { message = "업로드할 사진을 선택해주세요." });
        if (files.Count > 30)
            return BadRequest(new { message = "한 번에 30장까지 올릴 수 있습니다." });

        foreach (var f in files)
        {
            if (!AllowedTypes.Contains(f.ContentType))
                return BadRequest(new { message = $"{f.FileName}: JPG, PNG, WEBP, GIF만 올릴 수 있습니다." });
            if (f.Length > MaxFileBytes)
                return BadRequest(new { message = $"{f.FileName}: 파일당 10MB 이하만 올릴 수 있습니다." });
        }

        var cat = Enum.TryParse<PhotoCategory>(category, true, out var c) ? c : PhotoCategory.Event;
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var nextOrder = (await _db.GalleryPhotos.IgnoreQueryFilters().MaxAsync(p => (int?)p.SortOrder) ?? 0) + files.Count;
        var baseTitle = string.IsNullOrWhiteSpace(title) ? null : title.Trim();

        var created = new List<GalleryPhoto>();
        foreach (var f in files)
        {
            var ext = Path.GetExtension(f.FileName).ToLowerInvariant();
            if (string.IsNullOrEmpty(ext)) ext = f.ContentType switch
            {
                "image/png" => ".png", "image/webp" => ".webp", "image/gif" => ".gif", _ => ".jpg"
            };
            var path = $"photos/{DateTime.UtcNow:yyyy/MM}/{Guid.NewGuid():N}{ext}";

            await using var stream = f.OpenReadStream();
            var (url, storedPath) = await _storage.UploadAsync(stream, path, f.ContentType);

            var photo = new GalleryPhoto
            {
                Title = baseTitle ?? Path.GetFileNameWithoutExtension(f.FileName),
                ImageUrl = url,
                StoragePath = storedPath,
                Category = cat,
                TakenAt = takenAt.HasValue ? DateTime.SpecifyKind(takenAt.Value.Date, DateTimeKind.Utc) : null,
                SortOrder = nextOrder--,            // 선택한 순서대로 맨 앞에 배치
                UploadedById = userId
            };
            _db.GalleryPhotos.Add(photo);
            created.Add(photo);
        }
        await _db.SaveChangesAsync();

        return Ok(new { message = $"사진 {created.Count}장이 등록되었습니다.", items = created.Select(ToDto) });
    }

    // ── 제목/분류/날짜 수정 ───────────────────────────
    [Authorize(Policy = Permissions.GalleryManage)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateGalleryPhotoDto dto)
    {
        var p = await _db.GalleryPhotos.FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound(new { message = "사진을 찾을 수 없습니다." });

        if (!string.IsNullOrWhiteSpace(dto.Title)) p.Title = dto.Title.Trim();
        if (dto.Category != null && Enum.TryParse<PhotoCategory>(dto.Category, true, out var cat)) p.Category = cat;
        if (dto.TakenAt.HasValue) p.TakenAt = DateTime.SpecifyKind(dto.TakenAt.Value.Date, DateTimeKind.Utc);
        p.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(ToDto(p));
    }

    // ── 삭제 ─────────────────────────────────────────
    [Authorize(Policy = Permissions.GalleryManage)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var p = await _db.GalleryPhotos.FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound(new { message = "사진을 찾을 수 없습니다." });

        p.IsDeleted = true;
        p.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        if (p.StoragePath != null) await _storage.DeleteAsync(p.StoragePath);
        return NoContent();
    }

    // ── 순서 저장 ─────────────────────────────────────
    [Authorize(Policy = Permissions.GalleryManage)]
    [HttpPut("order")]
    public async Task<IActionResult> Reorder([FromBody] ReorderDto dto)
    {
        await SortOrderHelper.ReorderAsync(_db, _db.GalleryPhotos, dto.Ids,
            p => p.SortOrder, (p, o) => p.SortOrder = o, p => p.CreatedAt);
        return Ok(new { message = "순서가 저장되었습니다." });
    }

    private static GalleryPhotoDto ToDto(GalleryPhoto p) =>
        new(p.Id, p.Title, p.ImageUrl, p.Category.ToString(), p.TakenAt, p.SortOrder, p.CreatedAt);
}
