namespace KPickleball.Application.DTOs;

public record RegisterDto(
    string Email,
    string Password,
    string Nickname,
    string? State,
    string? City,
    string? Phone = null,
    string? JoinMessage = null
);

/// <summary>가입 신청 결과 (승인 전이므로 토큰을 발급하지 않음)</summary>
public record RegisterResultDto(
    string Message,
    string Email,
    string Nickname,
    string MemberStatus
);

public record LoginDto(
    string Email,
    string Password
);

public record AuthResponseDto(
    string AccessToken,
    string RefreshToken,
    UserDto User
);

public record UserDto(
    int Id,
    string Email,
    string Nickname,
    string? ProfileImageUrl,
    string? State,
    string? City,
    string Level,
    string Role,
    string Position,
    string MemberStatus,
    IReadOnlyList<string> Permissions,
    bool MustChangePassword = false
);

public record RefreshTokenDto(string RefreshToken);

public record GoogleLoginDto(string IdToken);

// ── 비밀번호 / 내 정보 ─────────────────────────────────
public record ForgotPasswordDto(string Email);

public record ResetPasswordDto(string Email, string Token, string NewPassword);

/// <summary>CurrentPassword: Google 가입 등 비밀번호가 없는 계정은 생략 가능</summary>
public record ChangePasswordDto(string? CurrentPassword, string NewPassword);

public record UpdateProfileDto(string Nickname, string? Phone, string? State, string? City);

public record ProfileDto(
    int Id,
    string Email,
    string Nickname,
    string? ProfileImageUrl,
    string? Phone,
    string? State,
    string? City,
    string Level,
    string Role,
    string Position,
    string MemberStatus,
    DateTime CreatedAt,
    bool HasPassword,
    bool MustChangePassword
);
