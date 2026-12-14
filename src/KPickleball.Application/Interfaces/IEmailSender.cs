namespace KPickleball.Application.Interfaces;

public interface IEmailSender
{
    /// <summary>이메일 발송. 실패해도 예외를 던지지 않고 false를 반환합니다 (가입/승인 흐름을 막지 않기 위해).</summary>
    Task<bool> SendAsync(IEnumerable<string> to, string subject, string html);
}

/// <summary>회원 가입/승인 관련 알림 메일</summary>
public interface IMemberNotificationService
{
    Task NotifyRegistrationAsync(Domain.Entities.User applicant);
    Task NotifyApprovedAsync(Domain.Entities.User member);
    Task NotifyRejectedAsync(Domain.Entities.User member, string? reason);
    Task SendPasswordResetAsync(Domain.Entities.User member, string token);
    Task<bool> SendWelcomeAsync(Domain.Entities.User member, string token, int validDays);
}
