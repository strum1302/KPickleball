using System.Text.RegularExpressions;
using KPickleball.Application.DTOs;
using KPickleball.Domain.Authorization;
using KPickleball.Domain.Entities;
using KPickleball.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KPickleball.API.Controllers;

/// <summary>
/// 요일별 정기 모임 (클럽목록). 조회는 누구나(클럽소개에도 표시), 등록/수정/삭제는 clubs.manage 권한.
/// </summary>
[ApiController]
[Route("api/meetings")]
public class MeetingsController : ControllerBase
{
    private static readonly Regex TimeRegex = new(@"^([01]\d|2[0-3]):[0-5]\d$");
    private readonly AppDbContext _db;

    public MeetingsController(AppDbContext db) => _db = db;

    // ── 목록 ─────────────────────────────────────────
    [HttpGet]
    public async Task<IActionResult> GetMeetings([FromQuery] bool includeInactive = false)
    {
        var q = _db.ClubMeetings.AsNoTracking().AsQueryable();
        if (!includeInactive) q = q.Where(m => m.IsActive);

        var list = await q
            .OrderBy(m => m.DayOfWeek).ThenBy(m => m.SortOrder).ThenBy(m => m.StartTime).ThenBy(m => m.Id)
            .ToListAsync();
        return Ok(list.Select(ToDto));
    }

    // ── 등록 ─────────────────────────────────────────
    [Authorize(Policy = Permissions.ClubsManage)]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] SaveClubMeetingDto dto)
    {
        var m = new ClubMeeting();
        var error = Apply(m, dto);
        if (error != null) return BadRequest(new { message = error });

        _db.ClubMeetings.Add(m);
        await _db.SaveChangesAsync();
        return Ok(ToDto(m));
    }

    // ── 수정 ─────────────────────────────────────────
    [Authorize(Policy = Permissions.ClubsManage)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] SaveClubMeetingDto dto)
    {
        var m = await _db.ClubMeetings.FirstOrDefaultAsync(x => x.Id == id);
        if (m == null) return NotFound(new { message = "모임을 찾을 수 없습니다." });

        var error = Apply(m, dto);
        if (error != null) return BadRequest(new { message = error });

        m.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(ToDto(m));
    }

    // ── 삭제 ─────────────────────────────────────────
    [Authorize(Policy = Permissions.ClubsManage)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var m = await _db.ClubMeetings.FirstOrDefaultAsync(x => x.Id == id);
        if (m == null) return NotFound(new { message = "모임을 찾을 수 없습니다." });

        m.IsDeleted = true;
        m.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ── helpers ──────────────────────────────────────
    private static readonly string[] DayNames = { "", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일" };

    private static string? Apply(ClubMeeting m, SaveClubMeetingDto dto)
    {
        if (dto.DayOfWeek < 1 || dto.DayOfWeek > 7) return "요일을 선택해주세요.";
        if (string.IsNullOrWhiteSpace(dto.LeaderName)) return "담당 임원 이름을 입력해주세요.";

        string? Time(string? t) => string.IsNullOrWhiteSpace(t) ? null : t.Trim();
        var start = Time(dto.StartTime);
        var end = Time(dto.EndTime);
        if (start != null && !TimeRegex.IsMatch(start)) return "시작 시간 형식이 올바르지 않습니다. (예: 08:00)";
        if (end != null && !TimeRegex.IsMatch(end)) return "종료 시간 형식이 올바르지 않습니다. (예: 10:00)";

        string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

        m.DayOfWeek = dto.DayOfWeek;
        m.Name = Clean(dto.Name) ?? $"{DayNames[dto.DayOfWeek]} 모임";
        m.LeaderName = dto.LeaderName.Trim();
        m.LeaderTitle = Clean(dto.LeaderTitle) ?? "회장";
        m.Location = Clean(dto.Location);
        m.Address = Clean(dto.Address);
        m.StartTime = start;
        m.EndTime = end;
        m.Contact = Clean(dto.Contact);
        m.Note = Clean(dto.Note);
        m.IsActive = dto.IsActive;
        m.SortOrder = dto.SortOrder;
        return null;
    }

    private static ClubMeetingDto ToDto(ClubMeeting m) => new(
        m.Id, m.DayOfWeek, m.Name, m.LeaderName, m.LeaderTitle, m.Location, m.Address,
        m.StartTime, m.EndTime, m.Contact, m.Note, m.IsActive, m.SortOrder);
}
