using System.Net;
using KPickleball.Application.Interfaces;
using KPickleball.Domain.Authorization;
using KPickleball.Domain.Entities;
using KPickleball.Domain.Enums;
using KPickleball.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace KPickleball.Infrastructure.Services;

/// <summary>
/// 가입 신청 / 승인 / 거절 시 자동 이메일.
/// - 신청자: 접수 확인 메일
/// - 운영진(가입 승인 권한자 + Email:AdminNotify): 신규 신청 알림 (관리 화면 링크 포함)
/// </summary>
public class MemberNotificationService : IMemberNotificationService
{
    private readonly IEmailSender _email;
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public MemberNotificationService(IEmailSender email, AppDbContext db, IConfiguration config)
    {
        _email = email;
        _db = db;
        _config = config;
    }

    private string SiteUrl =>
        (_config["Frontend:PublicUrl"]
         ?? _config.GetSection("Frontend:Urls").GetChildren()
                .Select(c => c.Value).FirstOrDefault(u => u != null && u.StartsWith("https"))
         ?? _config["Frontend:Url"]
         ?? "https://k-pickleball.vercel.app").TrimEnd('/');

    private static string H(string? s) => WebUtility.HtmlEncode(s ?? "");

    public async Task NotifyRegistrationAsync(User u)
    {
        // 1) 신청자에게 접수 안내
        await _email.SendAsync(new[] { u.Email },
            "[K-Pickleball] 회원 가입 신청이 접수되었습니다",
            Wrap($@"
<p><b>{H(u.Nickname)}</b>님, K-Pickleball 회원 가입 신청이 접수되었습니다.</p>
<p>운영진 확인 후 승인되면 이메일로 다시 알려드립니다. 승인 전에는 로그인할 수 없습니다.</p>"));

        // 2) 운영진에게 신규 신청 알림
        var adminEmails = await GetApproverEmailsAsync();
        if (adminEmails.Count == 0) return;

        var region = string.Join(" ", new[] { u.City, u.State }.Where(x => !string.IsNullOrWhiteSpace(x)));
        await _email.SendAsync(adminEmails,
            $"[K-Pickleball] 신규 가입 신청: {u.Nickname}",
            Wrap($@"
<p>새 회원 가입 신청이 들어왔습니다.</p>
<table cellpadding=""6"" style=""border-collapse:collapse;font-size:14px"">
  <tr><td style=""color:#6b7280"">닉네임</td><td><b>{H(u.Nickname)}</b></td></tr>
  <tr><td style=""color:#6b7280"">이메일</td><td>{H(u.Email)}</td></tr>
  <tr><td style=""color:#6b7280"">연락처</td><td>{H(u.Phone)}</td></tr>
  <tr><td style=""color:#6b7280"">지역</td><td>{H(region)}</td></tr>
  <tr><td style=""color:#6b7280"">신청일</td><td>{u.CreatedAt:yyyy-MM-dd HH:mm} (UTC)</td></tr>
  <tr><td style=""color:#6b7280;vertical-align:top"">인사말</td><td>{H(u.JoinMessage).Replace("\n", "<br>")}</td></tr>
</table>
<p style=""margin-top:20px"">
  <a href=""{SiteUrl}/admin"" style=""background:#16a34a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none"">회원 관리에서 승인하기</a>
</p>"));
    }

    public Task NotifyApprovedAsync(User u) =>
        _email.SendAsync(new[] { u.Email },
            "[K-Pickleball] 회원 가입이 승인되었습니다 🎉",
            Wrap($@"
<p><b>{H(u.Nickname)}</b>님, K-Pickleball 정회원 가입이 승인되었습니다!</p>
<p>이제 로그인하여 게시판, 영상, 대회 등 모든 서비스를 이용하실 수 있습니다.</p>
<p style=""margin-top:20px"">
  <a href=""{SiteUrl}/login"" style=""background:#16a34a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none"">로그인하기</a>
</p>"));

    public Task NotifyRejectedAsync(User u, string? reason) =>
        _email.SendAsync(new[] { u.Email },
            "[K-Pickleball] 회원 가입 신청 결과 안내",
            Wrap($@"
<p><b>{H(u.Nickname)}</b>님, 죄송하지만 이번 가입 신청은 승인되지 않았습니다.</p>
{(string.IsNullOrWhiteSpace(reason) ? "" : $"<p>사유: {H(reason)}</p>")}
<p>문의 사항은 운영진에게 연락해 주세요.</p>"));

    public Task SendPasswordResetAsync(User u, string token)
    {
        var link = $"{SiteUrl}/reset-password?email={Uri.EscapeDataString(u.Email)}&token={Uri.EscapeDataString(token)}";
        return _email.SendAsync(new[] { u.Email },
            "[K-Pickleball] 비밀번호 재설정 안내",
            Wrap($@"
<p><b>{H(u.Nickname)}</b>님, 비밀번호 재설정을 요청하셨습니다.</p>
<p>아래 버튼을 눌러 새 비밀번호를 설정해 주세요. 이 링크는 <b>1시간 동안 한 번만</b> 사용할 수 있습니다.</p>
<p style=""margin-top:20px"">
  <a href=""{link}"" style=""background:#16a34a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none"">비밀번호 재설정하기</a>
</p>
<p style=""color:#6b7280;font-size:13px;margin-top:20px"">본인이 요청하지 않았다면 이 메일을 무시하세요. 비밀번호는 바뀌지 않습니다.</p>"));
    }

    /// <summary>운영진이 등록한 회원에게: 계정 생성 안내 + 비밀번호 설정 링크</summary>
    public Task<bool> SendWelcomeAsync(User u, string token, int validDays)
    {
        var link = $"{SiteUrl}/reset-password?email={Uri.EscapeDataString(u.Email)}&token={Uri.EscapeDataString(token)}";
        return _email.SendAsync(new[] { u.Email },
            "[K-Pickleball] 회원 등록 안내 - 비밀번호를 설정해 주세요",
            Wrap($@"
<p><b>{H(u.Nickname)}</b>님, K-Pickleball 운영진이 회원으로 등록해 드렸습니다. 환영합니다!</p>
<p>아래 버튼을 눌러 비밀번호를 설정하면 바로 로그인할 수 있습니다. (링크는 <b>{validDays}일 동안 한 번만</b> 사용 가능)</p>
<p style=""margin-top:20px"">
  <a href=""{link}"" style=""background:#16a34a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none"">비밀번호 설정하기</a>
</p>
<p style=""color:#6b7280;font-size:13px;margin-top:20px"">로그인 이메일: {H(u.Email)}<br>
링크가 만료되면 로그인 화면의 '비밀번호 찾기'를 이용하거나 운영진에게 문의하세요.</p>"));
    }

    /// <summary>가입 승인 권한이 있는 승인된 회원 + 설정의 추가 수신자</summary>
    private async Task<List<string>> GetApproverEmailsAsync()
    {
        var approverPositions = Enum.GetValues<ClubPosition>()
            .Where(p => Permissions.Has(UserRole.Member, p, Permissions.MembersApprove))
            .ToList();

        var emails = await _db.Users
            .Where(x => !x.IsDeleted && x.MemberStatus == MemberStatus.Approved &&
                        (x.Role == UserRole.Admin || approverPositions.Contains(x.Position)))
            .Select(x => x.Email)
            .ToListAsync();

        var extra = (_config["Email:AdminNotify"] ?? "")
            .Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        return emails.Concat(extra).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
    }

    private static string Wrap(string body) => $@"
<div style=""font-family:-apple-system,'Segoe UI','Malgun Gothic',sans-serif;max-width:560px;margin:0 auto;color:#111827"">
  <div style=""border-bottom:3px solid #16a34a;padding:12px 0;margin-bottom:16px"">
    <b style=""font-size:18px;color:#16a34a"">K-Pickleball</b>
  </div>
  {body}
  <p style=""color:#9ca3af;font-size:12px;margin-top:32px"">이 메일은 발신 전용입니다.</p>
</div>";
}
