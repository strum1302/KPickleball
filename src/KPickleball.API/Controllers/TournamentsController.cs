using System.Security.Claims;
using KPickleball.Application.DTOs;
using KPickleball.Domain.Authorization;
using KPickleball.Domain.Entities;
using KPickleball.Domain.Enums;
using KPickleball.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KPickleball.API.Controllers;

/// <summary>
/// 대회/일정. 내부·외부 대회, 종목(부문), 참가 신청(복식 파트너), 입상 순위.
///  - 조회/참가 신청: 로그인한 회원
///  - 대회·종목 등록, 참가자 관리, 결과 입력: tournaments.manage
///  - 최근 대회 결과(홈 화면용): 누구나
/// </summary>
[ApiController]
[Route("api/tournaments")]
public class TournamentsController : ControllerBase
{
    private readonly AppDbContext _db;
    public TournamentsController(AppDbContext db) => _db = db;

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private bool CanManage => User.HasClaim(Permissions.ClaimType, Permissions.TournamentsManage);

    // ═══ 조회 ═══════════════════════════════════════════

    [Authorize]
    [HttpGet]
    public async Task<IActionResult> GetList([FromQuery] string? kind, [FromQuery] string? when)
    {
        var q = _db.Tournaments.AsNoTracking().AsQueryable();
        if (Enum.TryParse<TournamentKind>(kind, true, out var k)) q = q.Where(t => t.Kind == k);

        var today = DateTime.UtcNow.Date;
        // when: upcoming(기본) = 끝나지 않은 대회, past = 지난/완료 대회, all
        q = (when ?? "upcoming").ToLower() switch
        {
            "past" => q.Where(t => t.Status == TournamentStatus.Completed || t.EndDate < today),
            "all"  => q,
            _      => q.Where(t => t.Status != TournamentStatus.Completed && t.Status != TournamentStatus.Cancelled && t.EndDate >= today),
        };
        var past = (when ?? "").ToLower() == "past";
        q = past ? q.OrderByDescending(t => t.StartDate) : q.OrderBy(t => t.StartDate);

        var list = await q.Select(t => new TournamentListItemDto(
                t.Id, t.Name, t.Kind.ToString(), t.Status.ToString(), t.StartDate, t.EndDate,
                t.RegistrationDeadline == t.StartDate ? null : t.RegistrationDeadline,
                t.Venue, t.City, t.State, t.HostName, t.ExternalUrl,
                t.Divisions.Count(d => !d.IsDeleted),
                t.Entries.Count(e => !e.IsDeleted)))
            .ToListAsync();
        return Ok(list);
    }

    [Authorize]
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetDetail(int id)
    {
        var t = await _db.Tournaments.AsNoTracking()
            .Include(x => x.Organizer)
            .Include(x => x.Divisions)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (t == null) return NotFound(new { message = "대회를 찾을 수 없습니다." });

        var entries = await _db.TournamentEntries.AsNoTracking()
            .Include(e => e.User).Include(e => e.PartnerUser)
            .Where(e => e.TournamentId == id)
            .OrderBy(e => e.CreatedAt)
            .ToListAsync();

        var divisions = t.Divisions.OrderBy(d => d.SortOrder).ThenBy(d => d.Id)
            .Select(d => new TournamentDivisionDto(d.Id, d.Name, d.IsDoubles, d.MaxTeams, d.SortOrder,
                entries.Where(e => e.DivisionId == d.Id)
                    .OrderBy(e => e.Placement ?? int.MaxValue).ThenBy(e => e.CreatedAt)
                    .Select(ToEntryDto).ToList()))
            .ToList();

        // 종목 없이 등록된 참가자(예: 외부 대회 기록)는 "기타"로 묶어 보여줌
        var noDivision = entries.Where(e => e.DivisionId == null).ToList();
        if (noDivision.Count > 0)
            divisions.Add(new TournamentDivisionDto(0, "기타", false, 0, int.MaxValue, noDivision.Select(ToEntryDto).ToList()));

        return Ok(new TournamentDetailDto(
            t.Id, t.Name, t.Kind.ToString(), t.Status.ToString(), t.StartDate, t.EndDate,
            t.RegistrationDeadline == t.StartDate ? null : t.RegistrationDeadline,
            t.Venue, t.City, t.State, t.Description, t.EntryFee, t.HostName, t.ExternalUrl,
            t.Organizer?.Nickname ?? "", IsRegistrationOpen(t), divisions));
    }

    /// <summary>홈 화면 '지난 대회 결과' (로그인 불필요)</summary>
    [HttpGet("results/recent")]
    public async Task<IActionResult> GetRecentResults([FromQuery] int take = 5)
    {
        take = Math.Clamp(take, 1, 20);
        var ids = await _db.TournamentEntries.AsNoTracking()
            .Where(e => e.Placement != null && e.Placement > 0)
            .Select(e => e.TournamentId).Distinct().ToListAsync();

        var tournaments = await _db.Tournaments.AsNoTracking()
            .Where(t => ids.Contains(t.Id))
            .OrderByDescending(t => t.StartDate)
            .Take(take)
            .ToListAsync();
        var tIds = tournaments.Select(t => t.Id).ToList();

        var entries = await _db.TournamentEntries.AsNoTracking()
            .Include(e => e.User).Include(e => e.PartnerUser).Include(e => e.Division)
            .Where(e => tIds.Contains(e.TournamentId) && e.Placement != null && e.Placement > 0)
            .ToListAsync();

        var result = tournaments.Select(t => new RecentResultDto(
            t.Id, t.Name, t.Kind.ToString(), t.StartDate,
            entries.Where(e => e.TournamentId == t.Id)
                .OrderBy(e => e.Division?.SortOrder ?? int.MaxValue).ThenBy(e => e.Placement)
                .Select(e => new RecentResultItemDto(e.Division?.Name ?? "", e.Placement!.Value, TeamName(e)))
                .ToList())).ToList();
        return Ok(result);
    }

    /// <summary>파트너 선택용 회원 검색</summary>
    [Authorize]
    [HttpGet("members")]
    public async Task<IActionResult> LookupMembers([FromQuery] string? q)
    {
        var query = _db.Users.AsNoTracking().Where(u => !u.IsDeleted && u.MemberStatus == MemberStatus.Approved);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var k = q.Trim().ToLower();
            query = query.Where(u => u.Nickname.ToLower().Contains(k));
        }
        var list = await query.OrderBy(u => u.Nickname).Take(20)
            .Select(u => new MemberLookupDto(u.Id, u.Nickname, u.City)).ToListAsync();
        return Ok(list);
    }

    // ═══ 대회 등록/수정/삭제 (운영진) ═════════════════════

    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] SaveTournamentDto dto)
    {
        var t = new Tournament { OrganizerId = CurrentUserId };
        var err = Apply(t, dto);
        if (err != null) return BadRequest(new { message = err });

        _db.Tournaments.Add(t);
        await _db.SaveChangesAsync();
        return Ok(new { id = t.Id, message = "대회가 등록되었습니다." });
    }

    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] SaveTournamentDto dto)
    {
        var t = await _db.Tournaments.FirstOrDefaultAsync(x => x.Id == id);
        if (t == null) return NotFound(new { message = "대회를 찾을 수 없습니다." });

        var err = Apply(t, dto);
        if (err != null) return BadRequest(new { message = err });
        t.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { id = t.Id, message = "저장되었습니다." });
    }

    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var t = await _db.Tournaments.FirstOrDefaultAsync(x => x.Id == id);
        if (t == null) return NotFound(new { message = "대회를 찾을 수 없습니다." });
        t.IsDeleted = true;
        t.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ═══ 종목(부문) (운영진) ═══════════════════════════════

    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpPost("{id:int}/divisions")]
    public async Task<IActionResult> AddDivision(int id, [FromBody] SaveDivisionDto dto)
    {
        if (!await _db.Tournaments.AnyAsync(t => t.Id == id))
            return NotFound(new { message = "대회를 찾을 수 없습니다." });
        if (string.IsNullOrWhiteSpace(dto.Name)) return BadRequest(new { message = "종목 이름을 입력해주세요." });

        var d = new TournamentDivision
        {
            TournamentId = id, Name = dto.Name.Trim(), IsDoubles = dto.IsDoubles,
            MaxTeams = Math.Max(0, dto.MaxTeams), SortOrder = dto.SortOrder,
        };
        _db.TournamentDivisions.Add(d);
        await _db.SaveChangesAsync();
        return Ok(new { id = d.Id, message = "종목이 추가되었습니다." });
    }

    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpPut("divisions/{divisionId:int}")]
    public async Task<IActionResult> UpdateDivision(int divisionId, [FromBody] SaveDivisionDto dto)
    {
        var d = await _db.TournamentDivisions.FirstOrDefaultAsync(x => x.Id == divisionId);
        if (d == null) return NotFound(new { message = "종목을 찾을 수 없습니다." });
        if (string.IsNullOrWhiteSpace(dto.Name)) return BadRequest(new { message = "종목 이름을 입력해주세요." });

        d.Name = dto.Name.Trim();
        d.IsDoubles = dto.IsDoubles;
        d.MaxTeams = Math.Max(0, dto.MaxTeams);
        d.SortOrder = dto.SortOrder;
        d.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { message = "저장되었습니다." });
    }

    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpDelete("divisions/{divisionId:int}")]
    public async Task<IActionResult> DeleteDivision(int divisionId)
    {
        var d = await _db.TournamentDivisions.FirstOrDefaultAsync(x => x.Id == divisionId);
        if (d == null) return NotFound(new { message = "종목을 찾을 수 없습니다." });
        if (await _db.TournamentEntries.AnyAsync(e => e.DivisionId == divisionId))
            return BadRequest(new { message = "참가자가 있는 종목은 삭제할 수 없습니다. 참가자를 먼저 정리해주세요." });

        d.IsDeleted = true;
        d.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ═══ 참가 신청 ═══════════════════════════════════════

    /// <summary>회원 본인 신청, 또는 운영진이 UserId를 지정해 대신 등록</summary>
    [Authorize]
    [HttpPost("{id:int}/entries")]
    public async Task<IActionResult> Apply(int id, [FromBody] CreateEntryDto dto)
    {
        var t = await _db.Tournaments.FirstOrDefaultAsync(x => x.Id == id);
        if (t == null) return NotFound(new { message = "대회를 찾을 수 없습니다." });

        var division = await _db.TournamentDivisions.FirstOrDefaultAsync(d => d.Id == dto.DivisionId && d.TournamentId == id);
        if (division == null) return BadRequest(new { message = "종목을 선택해주세요." });

        var me = CurrentUserId;
        var onBehalf = dto.UserId.HasValue && dto.UserId.Value != me;
        if (onBehalf && !CanManage)
            return StatusCode(403, new { message = "다른 회원을 대신 등록할 권한이 없습니다." });
        if (!CanManage && !IsRegistrationOpen(t))
            return BadRequest(new { message = "참가 신청 기간이 아닙니다." });

        var userId = dto.UserId ?? me;
        if (!await _db.Users.AnyAsync(u => u.Id == userId && !u.IsDeleted && u.MemberStatus == MemberStatus.Approved))
            return BadRequest(new { message = "참가자를 찾을 수 없습니다." });

        int? partnerId = null;
        string? partnerName = null;
        if (division.IsDoubles)
        {
            if (dto.PartnerUserId.HasValue)
            {
                if (dto.PartnerUserId.Value == userId)
                    return BadRequest(new { message = "본인을 파트너로 지정할 수 없습니다." });
                if (!await _db.Users.AnyAsync(u => u.Id == dto.PartnerUserId && !u.IsDeleted && u.MemberStatus == MemberStatus.Approved))
                    return BadRequest(new { message = "파트너 회원을 찾을 수 없습니다." });
                partnerId = dto.PartnerUserId;
            }
            else if (!string.IsNullOrWhiteSpace(dto.PartnerName))
            {
                partnerName = dto.PartnerName.Trim();
                if (partnerName.Length > 50) return BadRequest(new { message = "파트너 이름이 너무 깁니다." });
            }
        }

        // 같은 종목에 이미 (신청자 또는 파트너로) 들어가 있는지
        var people = new List<int> { userId };
        if (partnerId.HasValue) people.Add(partnerId.Value);
        var dup = await _db.TournamentEntries.AnyAsync(e => e.DivisionId == division.Id &&
            ((people.Contains(e.UserId)) || (e.PartnerUserId != null && people.Contains(e.PartnerUserId.Value))));
        if (dup) return BadRequest(new { message = "이미 이 종목에 신청된 회원이 있습니다." });

        var count = await _db.TournamentEntries.CountAsync(e => e.DivisionId == division.Id && e.Status != EntryStatus.Waitlisted);
        var entry = new TournamentEntry
        {
            TournamentId = id,
            DivisionId = division.Id,
            UserId = userId,
            PartnerUserId = partnerId,
            PartnerName = partnerName,
            Note = string.IsNullOrWhiteSpace(dto.Note) ? null : dto.Note.Trim(),
            Status = division.MaxTeams > 0 && count >= division.MaxTeams ? EntryStatus.Waitlisted : EntryStatus.Confirmed,
            RegisteredById = onBehalf ? me : null,
        };
        _db.TournamentEntries.Add(entry);
        await _db.SaveChangesAsync();

        return Ok(new
        {
            id = entry.Id,
            message = entry.Status == EntryStatus.Waitlisted
                ? "정원이 차서 대기자로 등록되었습니다."
                : "참가 신청이 완료되었습니다.",
        });
    }

    /// <summary>신청 취소: 본인(신청자/파트너) 또는 운영진</summary>
    [Authorize]
    [HttpDelete("entries/{entryId:int}")]
    public async Task<IActionResult> CancelEntry(int entryId)
    {
        var e = await _db.TournamentEntries.Include(x => x.Tournament).FirstOrDefaultAsync(x => x.Id == entryId);
        if (e == null) return NotFound(new { message = "신청 내역을 찾을 수 없습니다." });

        var me = CurrentUserId;
        var mine = e.UserId == me || e.PartnerUserId == me;
        if (!mine && !CanManage) return StatusCode(403, new { message = "취소 권한이 없습니다." });
        if (!CanManage && !IsRegistrationOpen(e.Tournament))
            return BadRequest(new { message = "신청 기간이 지나 취소할 수 없습니다. 운영진에게 문의하세요." });

        e.IsDeleted = true;
        e.Status = EntryStatus.Cancelled;
        e.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        await PromoteWaitlistAsync(e.DivisionId);
        return NoContent();
    }

    /// <summary>운영진: 파트너 지정/해제, 메모, 입상 순위</summary>
    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpPut("entries/{entryId:int}")]
    public async Task<IActionResult> UpdateEntry(int entryId, [FromBody] UpdateEntryDto dto)
    {
        var e = await _db.TournamentEntries.Include(x => x.Division).FirstOrDefaultAsync(x => x.Id == entryId);
        if (e == null) return NotFound(new { message = "신청 내역을 찾을 수 없습니다." });

        if (dto.ClearPartner)
        {
            e.PartnerUserId = null;
            e.PartnerName = null;
        }
        else if (dto.PartnerUserId.HasValue)
        {
            if (dto.PartnerUserId.Value == e.UserId) return BadRequest(new { message = "본인을 파트너로 지정할 수 없습니다." });
            var dup = await _db.TournamentEntries.AnyAsync(x => x.Id != e.Id && x.DivisionId == e.DivisionId &&
                (x.UserId == dto.PartnerUserId || x.PartnerUserId == dto.PartnerUserId));
            if (dup) return BadRequest(new { message = "그 회원은 이미 이 종목에 다른 팀으로 신청되어 있습니다. '팀 묶기'를 이용하세요." });
            e.PartnerUserId = dto.PartnerUserId;
            e.PartnerName = null;
        }
        else if (!string.IsNullOrWhiteSpace(dto.PartnerName))
        {
            e.PartnerUserId = null;
            e.PartnerName = dto.PartnerName.Trim();
        }

        if (dto.Note != null) e.Note = string.IsNullOrWhiteSpace(dto.Note) ? null : dto.Note.Trim();
        if (dto.Placement.HasValue)
        {
            if (dto.Placement < 0 || dto.Placement > 3) return BadRequest(new { message = "순위는 1~3위만 입력할 수 있습니다." });
            e.Placement = dto.Placement == 0 ? null : dto.Placement;
        }

        e.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { message = "저장되었습니다." });
    }

    /// <summary>운영진: 파트너 없이 신청한 두 회원을 한 팀으로 묶기 (A 신청에 B를 파트너로, B 신청은 정리)</summary>
    [Authorize(Policy = Permissions.TournamentsManage)]
    [HttpPost("entries/pair")]
    public async Task<IActionResult> Pair([FromBody] PairEntriesDto dto)
    {
        var a = await _db.TournamentEntries.Include(x => x.Division).FirstOrDefaultAsync(x => x.Id == dto.EntryIdA);
        var b = await _db.TournamentEntries.FirstOrDefaultAsync(x => x.Id == dto.EntryIdB);
        if (a == null || b == null || a.Id == b.Id) return BadRequest(new { message = "묶을 두 신청을 선택해주세요." });
        if (a.DivisionId != b.DivisionId || a.Division == null || !a.Division.IsDoubles)
            return BadRequest(new { message = "같은 복식 종목의 신청끼리만 묶을 수 있습니다." });
        if (a.PartnerUserId != null || a.PartnerName != null || b.PartnerUserId != null || b.PartnerName != null)
            return BadRequest(new { message = "파트너가 없는 신청끼리만 묶을 수 있습니다." });

        a.PartnerUserId = b.UserId;
        if (!string.IsNullOrWhiteSpace(b.Note))
            a.Note = string.IsNullOrWhiteSpace(a.Note) ? b.Note : $"{a.Note} / {b.Note}";
        a.UpdatedAt = DateTime.UtcNow;
        b.IsDeleted = true;
        b.Status = EntryStatus.Cancelled;
        b.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        await PromoteWaitlistAsync(a.DivisionId);
        return Ok(new { message = "한 팀으로 묶었습니다." });
    }

    // ═══ helpers ════════════════════════════════════════

    private static bool IsRegistrationOpen(Tournament t)
    {
        if (t.Status != TournamentStatus.Upcoming && t.Status != TournamentStatus.RegistrationOpen) return false;
        var deadline = t.RegistrationDeadline == default ? t.StartDate : t.RegistrationDeadline;
        return DateTime.UtcNow <= deadline.Date.AddDays(1);   // 마감일 당일까지
    }

    /// <summary>자리가 나면 가장 먼저 대기한 팀을 확정으로</summary>
    private async Task PromoteWaitlistAsync(int? divisionId)
    {
        if (divisionId == null) return;
        var d = await _db.TournamentDivisions.FirstOrDefaultAsync(x => x.Id == divisionId);
        if (d == null || d.MaxTeams <= 0) return;

        var confirmed = await _db.TournamentEntries.CountAsync(e => e.DivisionId == divisionId && e.Status != EntryStatus.Waitlisted);
        var free = d.MaxTeams - confirmed;
        if (free <= 0) return;

        var waiting = await _db.TournamentEntries
            .Where(e => e.DivisionId == divisionId && e.Status == EntryStatus.Waitlisted)
            .OrderBy(e => e.CreatedAt).Take(free).ToListAsync();
        foreach (var w in waiting) { w.Status = EntryStatus.Confirmed; w.UpdatedAt = DateTime.UtcNow; }
        if (waiting.Count > 0) await _db.SaveChangesAsync();
    }

    private static string? Apply(Tournament t, SaveTournamentDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name)) return "대회 이름을 입력해주세요.";
        if (!Enum.TryParse<TournamentKind>(dto.Kind, true, out var kind)) return "대회 구분을 선택해주세요.";
        if (!Enum.TryParse<TournamentStatus>(dto.Status, true, out var status)) return "대회 상태를 선택해주세요.";
        if (dto.StartDate == default) return "대회 날짜를 입력해주세요.";

        static DateTime Utc(DateTime d) => DateTime.SpecifyKind(d.Date, DateTimeKind.Utc);
        static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

        var start = Utc(dto.StartDate);
        var end = dto.EndDate.HasValue ? Utc(dto.EndDate.Value) : start;
        if (end < start) return "종료일이 시작일보다 빠릅니다.";

        t.Name = dto.Name.Trim();
        t.Kind = kind;
        t.Status = status;
        t.StartDate = start;
        t.EndDate = end;
        t.RegistrationDeadline = dto.RegistrationDeadline.HasValue ? Utc(dto.RegistrationDeadline.Value) : start;
        t.Venue = Clean(dto.Venue) ?? "";
        t.City = Clean(dto.City) ?? "";
        t.State = Clean(dto.State) ?? "";
        t.Description = Clean(dto.Description) ?? "";
        t.EntryFee = Math.Max(0, dto.EntryFee);
        t.HostName = Clean(dto.HostName);
        t.ExternalUrl = Clean(dto.ExternalUrl);
        if (t.ExternalUrl != null && !t.ExternalUrl.StartsWith("http", StringComparison.OrdinalIgnoreCase))
            t.ExternalUrl = "https://" + t.ExternalUrl;
        return null;
    }

    private static string TeamName(TournamentEntry e)
    {
        var partner = e.PartnerUser?.Nickname ?? e.PartnerName;
        return partner == null ? e.User?.Nickname ?? "" : $"{e.User?.Nickname} / {partner}";
    }

    private static TournamentEntryDto ToEntryDto(TournamentEntry e) => new(
        e.Id, e.DivisionId, e.UserId, e.User?.Nickname ?? "", e.PartnerUserId, e.PartnerUser?.Nickname,
        e.PartnerName, e.Note, e.Status.ToString(), e.Placement, e.CreatedAt);
}
