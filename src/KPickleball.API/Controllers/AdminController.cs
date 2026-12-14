using System.Security.Claims;
using KPickleball.Application.DTOs;
using KPickleball.Application.Interfaces;
using KPickleball.Domain.Authorization;
using KPickleball.Domain.Entities;
using KPickleball.Domain.Enums;
using KPickleball.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KPickleball.API.Controllers;

/// <summary>
/// 회원 관리 API. 권한은 JWT의 perm 클레임(Program.cs의 Policy)으로 검사합니다.
///  - 조회: members.view / 승인·거절·정지·메모: members.approve / 직책 지정: members.roles
///  - 관리자(Admin) 지정·해제는 Admin만 가능
/// </summary>
[ApiController]
[Route("api/admin")]
[Authorize(Policy = Permissions.MembersView)]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IMemberNotificationService _notify;
    private readonly IAuthService _auth;
    private readonly ILogger<AdminController> _logger;

    public AdminController(AppDbContext db, IMemberNotificationService notify, IAuthService auth,
        ILogger<AdminController> logger)
    {
        _db = db;
        _notify = notify;
        _auth = auth;
        _logger = logger;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private bool IsAdmin => User.IsInRole(nameof(UserRole.Admin));

    // ── 통계 ─────────────────────────────────────────
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var users = _db.Users.Where(u => !u.IsDeleted);
        var byStatus = await users.GroupBy(u => u.MemberStatus)
            .Select(g => new { g.Key, Count = g.Count() }).ToListAsync();
        int C(MemberStatus s) => byStatus.FirstOrDefault(x => x.Key == s)?.Count ?? 0;

        var officers = await users.CountAsync(u =>
            u.MemberStatus == MemberStatus.Approved &&
            (u.Position != ClubPosition.None || u.Role == UserRole.Admin));

        return Ok(new MemberStatsDto(
            C(MemberStatus.Pending), C(MemberStatus.Approved), C(MemberStatus.Rejected),
            C(MemberStatus.Suspended), byStatus.Sum(x => x.Count), officers));
    }

    // ── 가입 대기 목록 (기존 엔드포인트 유지) ──────────────
    [HttpGet("pending-members")]
    public Task<IActionResult> GetPendingMembers()
        => GetMembers(status: nameof(MemberStatus.Pending), q: null, officersOnly: false);

    // ── 회원 목록 (검색/필터) ─────────────────────────────
    [HttpGet("members")]
    public async Task<IActionResult> GetMembers(
        [FromQuery] string? status, [FromQuery] string? q, [FromQuery] bool officersOnly = false)
    {
        var query = _db.Users.AsNoTracking().Where(u => !u.IsDeleted);

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<MemberStatus>(status, true, out var st))
            query = query.Where(u => u.MemberStatus == st);

        if (officersOnly)
            query = query.Where(u => u.Position != ClubPosition.None || u.Role == UserRole.Admin);

        if (!string.IsNullOrWhiteSpace(q))
        {
            var k = q.Trim().ToLower();
            query = query.Where(u =>
                u.Nickname.ToLower().Contains(k) || u.Email.Contains(k) ||
                (u.City != null && u.City.ToLower().Contains(k)) ||
                (u.Phone != null && u.Phone.Contains(k)));
        }

        var list = (await query.ToListAsync())
            .OrderBy(u => u.MemberStatus == MemberStatus.Pending ? 0 : 1)
            .ThenBy(u => Permissions.Rank(u.Position))      // 수석회장 → 회장 → 부회장 … → 반장 → 일반
            .ThenByDescending(u => u.CreatedAt)
            .ToList();

        return Ok(list.Select(ToListItem));
    }

    // ── 회원 상세 ─────────────────────────────────────
    [HttpGet("members/{id:int}")]
    public async Task<IActionResult> GetMember(int id)
    {
        var u = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        if (u == null) return NotFound(new { message = "회원을 찾을 수 없습니다." });

        string? approvedBy = null;
        if (u.ApprovedById is int aid)
            approvedBy = await _db.Users.Where(x => x.Id == aid).Select(x => x.Nickname).FirstOrDefaultAsync();

        var postCount = await _db.Posts.CountAsync(p => p.UserId == id && !p.IsDeleted);
        var commentCount = await _db.Comments.CountAsync(c => c.UserId == id && !c.IsDeleted);

        return Ok(new MemberDetailDto(
            u.Id, u.Email, u.Nickname, u.ProfileImageUrl, u.State, u.City, u.Phone,
            u.Level.ToString(), u.Role.ToString(), u.Position.ToString(), u.MemberStatus.ToString(),
            u.JoinMessage, u.AdminMemo, u.CreatedAt, u.ApprovedAt, approvedBy,
            Permissions.For(u.Role, u.Position), postCount, commentCount));
    }

    // ── 승인 ─────────────────────────────────────────
    [HttpPut("approve/{userId:int}")]
    [Authorize(Policy = Permissions.MembersApprove)]
    public async Task<IActionResult> ApproveMember(int userId)
    {
        var user = await FindAsync(userId);
        user.MemberStatus = MemberStatus.Approved;
        user.ApprovedAt = DateTime.UtcNow;
        user.ApprovedById = CurrentUserId;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await SafeNotify(() => _notify.NotifyApprovedAsync(user));
        return Ok(new { message = $"{user.Nickname} 님이 승인되었습니다. (안내 메일 발송)" });
    }

    // ── 거절 ─────────────────────────────────────────
    [HttpPut("reject/{userId:int}")]
    [Authorize(Policy = Permissions.MembersApprove)]
    public async Task<IActionResult> RejectMember(int userId, [FromBody] RejectMemberDto? dto)
    {
        var user = await FindAsync(userId);
        GuardNotSelfOrAdmin(user);

        user.MemberStatus = MemberStatus.Rejected;
        user.UpdatedAt = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(dto?.Reason))
            user.AdminMemo = AppendMemo(user.AdminMemo, $"거절 사유: {dto!.Reason}");
        await _db.SaveChangesAsync();

        await SafeNotify(() => _notify.NotifyRejectedAsync(user, dto?.Reason));
        return Ok(new { message = $"{user.Nickname} 님이 거절되었습니다." });
    }

    // ── 상태 변경 (정지/해제 등) ───────────────────────────
    [HttpPut("members/{id:int}/status")]
    [Authorize(Policy = Permissions.MembersApprove)]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateMemberStatusDto dto)
    {
        if (!Enum.TryParse<MemberStatus>(dto.Status, true, out var status))
            return BadRequest(new { message = "알 수 없는 상태입니다." });

        var user = await FindAsync(id);
        GuardNotSelfOrAdmin(user);

        var wasPending = user.MemberStatus == MemberStatus.Pending;
        user.MemberStatus = status;
        user.UpdatedAt = DateTime.UtcNow;

        if (status == MemberStatus.Approved && user.ApprovedAt == null)
        {
            user.ApprovedAt = DateTime.UtcNow;
            user.ApprovedById = CurrentUserId;
        }
        if (status != MemberStatus.Approved)
        {
            user.RefreshToken = null;   // 정지/거절 시 즉시 재로그인 차단
            user.RefreshTokenExpiry = null;
        }
        if (!string.IsNullOrWhiteSpace(dto.Reason))
            user.AdminMemo = AppendMemo(user.AdminMemo, $"{status} 처리: {dto.Reason}");

        await _db.SaveChangesAsync();

        if (wasPending && status == MemberStatus.Approved)
            await SafeNotify(() => _notify.NotifyApprovedAsync(user));

        return Ok(new { message = "상태가 변경되었습니다.", status = status.ToString() });
    }

    // ── 직책/관리자 지정 ──────────────────────────────────
    [HttpPut("members/{id:int}/role")]
    [Authorize(Policy = Permissions.MembersRoles)]
    public async Task<IActionResult> UpdateRole(int id, [FromBody] UpdateMemberRoleDto dto)
    {
        var user = await FindAsync(id);

        if (dto.Position != null)
        {
            if (!Enum.TryParse<ClubPosition>(dto.Position, true, out var pos))
                return BadRequest(new { message = "알 수 없는 직책입니다." });

            // 수석회장은 1명: 새로 지정하면 기존 수석회장은 회장으로 변경 (회장은 여러 명 가능)
            if (pos == ClubPosition.ChiefPresident && user.Position != ClubPosition.ChiefPresident)
            {
                var current = await _db.Users.Where(u => u.Position == ClubPosition.ChiefPresident && u.Id != id).ToListAsync();
                foreach (var c in current) { c.Position = ClubPosition.President; c.UpdatedAt = DateTime.UtcNow; }
            }
            user.Position = pos;
        }

        if (dto.Role != null)
        {
            if (!Enum.TryParse<UserRole>(dto.Role, true, out var role))
                return BadRequest(new { message = "알 수 없는 권한입니다." });

            if (role != user.Role)
            {
                if (!IsAdmin)
                    return StatusCode(403, new { message = "관리자 지정/해제는 관리자만 할 수 있습니다." });

                if (user.Role == UserRole.Admin && role != UserRole.Admin)
                {
                    var adminCount = await _db.Users.CountAsync(u => u.Role == UserRole.Admin && !u.IsDeleted);
                    if (adminCount <= 1)
                        return BadRequest(new { message = "마지막 관리자는 해제할 수 없습니다." });
                }
                user.Role = role;
            }
        }

        if (user.Position != ClubPosition.None || user.Role == UserRole.Admin)
        {
            if (user.MemberStatus == MemberStatus.Pending)
            {
                user.MemberStatus = MemberStatus.Approved;
                user.ApprovedAt ??= DateTime.UtcNow;
                user.ApprovedById ??= CurrentUserId;
            }
        }

        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new
        {
            message = $"{user.Nickname} 님의 직책/권한이 변경되었습니다. (다음 로그인 또는 토큰 갱신 시 반영)",
            role = user.Role.ToString(),
            position = user.Position.ToString(),
            permissions = Permissions.For(user.Role, user.Position)
        });
    }

    // ── 회원 직접 등록 ─────────────────────────────────
    // 바로 정회원. 직책은 직책 지정 권한(members.roles)이 있을 때만 반영. 관리자(Admin) 지정은 여기서 불가.
    [HttpPost("members")]
    [Authorize(Policy = Permissions.MembersApprove)]
    public async Task<IActionResult> CreateMember([FromBody] CreateMemberDto dto)
    {
        var position = ClubPosition.None;
        if (!string.IsNullOrWhiteSpace(dto.Position) && dto.Position != nameof(ClubPosition.None))
        {
            if (!Enum.TryParse(dto.Position, true, out position))
                return BadRequest(new { message = "알 수 없는 직책입니다." });
            if (!User.HasClaim(Permissions.ClaimType, Permissions.MembersRoles))
                return StatusCode(403, new { message = "직책 지정 권한이 없습니다. 직책 없이 등록한 뒤 회장/관리자에게 요청하세요." });

            // 수석회장은 1명
            if (position == ClubPosition.ChiefPresident)
            {
                var current = await _db.Users.Where(u => u.Position == ClubPosition.ChiefPresident).ToListAsync();
                foreach (var c in current) { c.Position = ClubPosition.President; c.UpdatedAt = DateTime.UtcNow; }
                await _db.SaveChangesAsync();
            }
        }

        var result = await _auth.CreateMemberAsync(dto, position, CurrentUserId);
        return Ok(result);
    }

    // ── 임시 비밀번호 발급 ─────────────────────────────
    // 메일을 받을 수 없는 회원용. 발급한 비밀번호는 이 응답에서 한 번만 보여주고 저장하지 않음.
    [HttpPost("members/{id:int}/temp-password")]
    [Authorize(Policy = Permissions.MembersApprove)]
    public async Task<IActionResult> IssueTempPassword(int id)
    {
        var user = await FindAsync(id);
        GuardNotSelfOrAdmin(user);
        if (user.MemberStatus != MemberStatus.Approved)
            return BadRequest(new { message = "정회원에게만 임시 비밀번호를 발급할 수 있습니다." });

        var temp = await _auth.IssueTemporaryPasswordAsync(id);
        user.AdminMemo = AppendMemo(user.AdminMemo, $"임시 비밀번호 발급 (by {User.FindFirstValue(ClaimTypes.Name)})");
        await _db.SaveChangesAsync();

        return Ok(new { tempPassword = temp, message = $"{user.Nickname} 님의 임시 비밀번호가 발급되었습니다." });
    }

    // ── 운영진 메모 ───────────────────────────────────
    [HttpPut("members/{id:int}/memo")]
    [Authorize(Policy = Permissions.MembersApprove)]
    public async Task<IActionResult> UpdateMemo(int id, [FromBody] UpdateMemberMemoDto dto)
    {
        var user = await FindAsync(id);
        user.AdminMemo = string.IsNullOrWhiteSpace(dto.Memo) ? null : dto.Memo.Trim();
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { message = "메모가 저장되었습니다." });
    }

    // ── 권한표 (화면 표시용) ──────────────────────────────
    [HttpGet("permission-matrix")]
    public IActionResult GetPermissionMatrix()
    {
        var rows = Permissions.DisplayOrder
            .Select(p => new { position = p.ToString(), permissions = Permissions.For(UserRole.Member, p) })
            .Append(new { position = "Admin", permissions = Permissions.For(UserRole.Admin, ClubPosition.None) });
        return Ok(new { all = Permissions.All, rows });
    }

    // ── helpers ──────────────────────────────────────
    private async Task<User> FindAsync(int id)
        => await _db.Users.FirstOrDefaultAsync(u => u.Id == id && !u.IsDeleted)
           ?? throw new KeyNotFoundException("회원을 찾을 수 없습니다.");

    private void GuardNotSelfOrAdmin(User target)
    {
        if (target.Id == CurrentUserId)
            throw new InvalidOperationException("본인 계정의 상태는 변경할 수 없습니다.");
        if (target.Role == UserRole.Admin && !IsAdmin)
            throw new InvalidOperationException("관리자 계정은 관리자만 변경할 수 있습니다.");
    }

    private static string AppendMemo(string? memo, string line)
        => string.IsNullOrWhiteSpace(memo)
            ? $"[{DateTime.UtcNow:yyyy-MM-dd}] {line}"
            : $"{memo}\n[{DateTime.UtcNow:yyyy-MM-dd}] {line}";

    private async Task SafeNotify(Func<Task> send)
    {
        try { await send(); }
        catch (Exception ex) { _logger.LogError(ex, "회원 알림 메일 처리 실패"); }
    }

    private static MemberListItemDto ToListItem(User u) => new(
        u.Id, u.Email, u.Nickname, u.State, u.City, u.Phone,
        u.Level.ToString(), u.Role.ToString(), u.Position.ToString(), u.MemberStatus.ToString(),
        u.CreatedAt, u.ApprovedAt);
}

/// <summary>공개 API: 임원진(회장단/코치) 목록 - 클럽소개 페이지용</summary>
[ApiController]
[Route("api/members")]
public class MembersPublicController : ControllerBase
{
    private readonly AppDbContext _db;
    public MembersPublicController(AppDbContext db) => _db = db;

    [HttpGet("executives")]
    public async Task<IActionResult> GetExecutives()
    {
        var list = await _db.Users.AsNoTracking()
            .Where(u => !u.IsDeleted && u.MemberStatus == MemberStatus.Approved && u.Position != ClubPosition.None)
            .ToListAsync();
        return Ok(list
            .OrderBy(u => Permissions.Rank(u.Position)).ThenBy(u => u.Nickname)
            .Select(u => new ExecutiveDto(u.Nickname, u.Position.ToString(), u.State, u.City, u.ProfileImageUrl)));
    }
}
