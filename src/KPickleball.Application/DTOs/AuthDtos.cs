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
    IReadOnlyList<string> Permissions
);

public record RefreshTokenDto(string RefreshToken);

public record GoogleLoginDto(string IdToken);
