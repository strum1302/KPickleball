namespace KPickleball.Application.DTOs;

public record MemberListItemDto(
    int Id,
    string Email,
    string Nickname,
    string? State,
    string? City,
    string? Phone,
    string Level,
    string Role,
    string Position,
    string Status,
    DateTime CreatedAt,
    DateTime? ApprovedAt
);

public record MemberDetailDto(
    int Id,
    string Email,
    string Nickname,
    string? ProfileImageUrl,
    string? State,
    string? City,
    string? Phone,
    string Level,
    string Role,
    string Position,
    string Status,
    string? JoinMessage,
    string? AdminMemo,
    DateTime CreatedAt,
    DateTime? ApprovedAt,
    string? ApprovedByNickname,
    IReadOnlyList<string> Permissions,
    int PostCount,
    int CommentCount
);

public record MemberStatsDto(int Pending, int Approved, int Rejected, int Suspended, int Total, int Officers);

/// <summary>Role: "Member" | "Admin", Position: ClubPosition 이름 (예: "President")</summary>
public record UpdateMemberRoleDto(string? Role, string? Position);

/// <summary>Status: "Approved" | "Suspended" | "Rejected" | "Pending"</summary>
public record UpdateMemberStatusDto(string Status, string? Reason);

public record RejectMemberDto(string? Reason);

public record UpdateMemberMemoDto(string? Memo);

/// <summary>운영진이 직접 회원 등록 (바로 정회원). Position은 직책 지정 권한이 있을 때만 반영</summary>
public record CreateMemberDto(
    string Email,
    string Nickname,
    string? Phone,
    string? State,
    string? City,
    string? Position,
    bool SendWelcomeEmail = true
);

/// <summary>TempPassword는 이 응답에서 한 번만 전달 (서버에 원문 저장 안 함)</summary>
public record CreateMemberResultDto(
    int Id,
    string Email,
    string Nickname,
    string TempPassword,
    bool WelcomeEmailSent,
    string Message
);

public record ExecutiveDto(string Nickname, string Position, string? State, string? City, string? ProfileImageUrl);
