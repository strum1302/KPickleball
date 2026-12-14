using KPickleball.Application.DTOs;
using KPickleball.Domain.Entities;

namespace KPickleball.Application.Interfaces;

public interface IAuthService
{
    Task<RegisterResultDto> RegisterAsync(RegisterDto dto);
    Task<AuthResponseDto> LoginAsync(LoginDto dto);
    Task<AuthResponseDto> RefreshTokenAsync(string refreshToken);
    Task<AuthResponseDto> GoogleLoginAsync(string idToken);

    // 비밀번호 / 내 정보
    Task ForgotPasswordAsync(string email);
    Task ResetPasswordAsync(ResetPasswordDto dto);
    Task<AuthResponseDto> ChangePasswordAsync(int userId, ChangePasswordDto dto);
    Task<ProfileDto> GetProfileAsync(int userId);
    Task<ProfileDto> UpdateProfileAsync(int userId, UpdateProfileDto dto);
    /// <summary>운영진용: 임시 비밀번호 발급 (다음 로그인 때 변경 필요). 발급한 비밀번호 원문을 반환</summary>
    Task<string> IssueTemporaryPasswordAsync(int userId);
    /// <summary>운영진용: 회원 직접 등록 (정회원 + 임시 비밀번호, 선택 시 비밀번호 설정 메일)</summary>
    Task<CreateMemberResultDto> CreateMemberAsync(CreateMemberDto dto, Domain.Enums.ClubPosition position, int createdById);
    string GenerateAccessToken(User user);
    string GenerateRefreshToken();
 
}


public interface ICourtService
{
    // 반환 타입이 DTO입니다!
    Task<IEnumerable<CourtListDto>> GetAllCourtsAsync(string? state);
    Task<CourtDetailDto?> GetCourtByIdAsync(int id);
}
public interface ITokenService
{
    string GenerateAccessToken(User user);
    string GenerateRefreshToken();
    int? GetUserIdFromToken(string token);
}

public interface IEmailService
{
    Task SendVerificationEmailAsync(string email, string token);
    Task SendPasswordResetEmailAsync(string email, string token);
}

public interface IFileService
{
    Task<string> UploadAsync(Stream fileStream, string fileName, string contentType);
    Task DeleteAsync(string fileUrl);
}

public interface IYouTubeService
{
    Task<string?> GetThumbnailUrlAsync(string videoId);
    bool IsValidVideoId(string videoId);
}
