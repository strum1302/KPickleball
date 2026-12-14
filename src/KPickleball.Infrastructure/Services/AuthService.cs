using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Google.Apis.Auth;
using KPickleball.Application.DTOs;
using KPickleball.Application.Interfaces;
using KPickleball.Domain.Authorization;
using KPickleball.Domain.Entities;
using KPickleball.Domain.Enums;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;

namespace KPickleball.Infrastructure.Services;

public class AuthService : IAuthService
{
    private readonly IUserRepository _userRepo;
    private readonly IConfiguration _config;
    private readonly IMemberNotificationService _notify;
    private readonly ILogger<AuthService> _logger;

    public AuthService(IUserRepository userRepo, IConfiguration config,
        IMemberNotificationService notify, ILogger<AuthService> logger)
    {
        _userRepo = userRepo;
        _config = config;
        _notify = notify;
        _logger = logger;
    }

    /// <summary>가입 신청: 승인 대기 상태로 저장하고 신청자/운영진에게 메일 발송. 토큰은 발급하지 않음.</summary>
    public async Task<RegisterResultDto> RegisterAsync(RegisterDto dto)
    {
        var email = dto.Email.Trim().ToLower();
        var nickname = dto.Nickname.Trim();

        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
            throw new InvalidOperationException("올바른 이메일을 입력해주세요.");
        if (string.IsNullOrWhiteSpace(nickname))
            throw new InvalidOperationException("닉네임을 입력해주세요.");
        if (string.IsNullOrEmpty(dto.Password) || dto.Password.Length < 6)
            throw new InvalidOperationException("비밀번호는 6자 이상이어야 합니다.");

        if (await _userRepo.EmailExistsAsync(email))
            throw new InvalidOperationException("이미 사용 중인 이메일입니다.");

        if (await _userRepo.NicknameExistsAsync(nickname))
            throw new InvalidOperationException("이미 사용 중인 닉네임입니다.");

        var user = new User
        {
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Nickname = nickname,
            State = dto.State,
            City = dto.City,
            Phone = dto.Phone?.Trim(),
            JoinMessage = dto.JoinMessage?.Trim(),
            Role = UserRole.Member,
            Position = ClubPosition.None,
            MemberStatus = MemberStatus.Pending
        };

        await _userRepo.AddAsync(user);
        await _userRepo.SaveChangesAsync();

        await SafeNotifyRegistrationAsync(user);

        return new RegisterResultDto(
            "가입 신청이 접수되었습니다. 운영진 승인 후 이메일로 안내드립니다.",
            user.Email, user.Nickname, user.MemberStatus.ToString());
    }

    private async Task SafeNotifyRegistrationAsync(User user)
    {
        try { await _notify.NotifyRegistrationAsync(user); }
        catch (Exception ex) { _logger.LogError(ex, "가입 알림 메일 처리 실패: {Email}", user.Email); }
    }

    private static void EnsureCanSignIn(User user)
    {
        switch (user.MemberStatus)
        {
            case MemberStatus.Pending:
                throw new UnauthorizedAccessException("가입 승인 대기 중입니다. 관리자 승인 후 이용 가능합니다.");
            case MemberStatus.Rejected:
                throw new UnauthorizedAccessException("가입이 거절되었습니다. 관리자에게 문의하세요.");
            case MemberStatus.Suspended:
                throw new UnauthorizedAccessException("활동이 정지된 계정입니다. 관리자에게 문의하세요.");
        }
        if (user.IsDeleted)
            throw new UnauthorizedAccessException("탈퇴한 계정입니다.");
    }

    public async Task<AuthResponseDto> LoginAsync(LoginDto dto)
    {
        var user = await _userRepo.GetByEmailAsync(dto.Email.Trim().ToLower())
            ?? throw new UnauthorizedAccessException("이메일 또는 비밀번호가 올바르지 않습니다.");

        if (string.IsNullOrEmpty(user.PasswordHash) ||
            !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
            throw new UnauthorizedAccessException("이메일 또는 비밀번호가 올바르지 않습니다.");

        EnsureCanSignIn(user);

        user.RefreshToken = GenerateRefreshToken();
        user.RefreshTokenExpiry = DateTime.UtcNow.AddDays(30);
        await _userRepo.SaveChangesAsync();

        return BuildAuthResponse(user);
    }

    public async Task<AuthResponseDto> RefreshTokenAsync(string refreshToken)
    {
        var users = await _userRepo.FindAsync(u => u.RefreshToken == refreshToken);
        var user = users.FirstOrDefault()
            ?? throw new UnauthorizedAccessException("Invalid refresh token.");

        if (user.RefreshTokenExpiry < DateTime.UtcNow)
            throw new UnauthorizedAccessException("Refresh token expired.");

        // 정지/거절된 회원은 토큰 갱신 불가 (직책/권한 변경도 갱신 시 반영됨)
        EnsureCanSignIn(user);

        user.RefreshToken = GenerateRefreshToken();
        user.RefreshTokenExpiry = DateTime.UtcNow.AddDays(30);
        await _userRepo.SaveChangesAsync();

        return BuildAuthResponse(user);
    }

    public async Task<AuthResponseDto> GoogleLoginAsync(string idToken)
    {
        var payload = await GoogleJsonWebSignature.ValidateAsync(idToken);

        var user = await _userRepo.GetByGoogleIdAsync(payload.Subject);
        var isNew = false;

        if (user == null)
        {
            // 이메일로 기존 계정 확인
            user = await _userRepo.GetByEmailAsync(payload.Email.ToLower());
            if (user != null)
            {
                user.GoogleId = payload.Subject;
            }
            else
            {
                // 신규 가입
                var nickname = payload.Name ?? payload.Email.Split('@')[0];
                if (await _userRepo.NicknameExistsAsync(nickname))
                    nickname = $"{nickname}{Random.Shared.Next(100, 999)}";

                user = new User
                {
                    Email = payload.Email.ToLower(),
                    PasswordHash = string.Empty,
                    Nickname = nickname,
                    ProfileImageUrl = payload.Picture,
                    GoogleId = payload.Subject,
                    IsEmailVerified = true,
                    MemberStatus = MemberStatus.Pending   // Google 가입도 승인 필요
                };
                await _userRepo.AddAsync(user);
                isNew = true;
            }
        }

        if (isNew)
        {
            await _userRepo.SaveChangesAsync();
            await SafeNotifyRegistrationAsync(user);
        }

        EnsureCanSignIn(user);

        user.RefreshToken = GenerateRefreshToken();
        user.RefreshTokenExpiry = DateTime.UtcNow.AddDays(30);
        await _userRepo.SaveChangesAsync();

        return BuildAuthResponse(user);
    }

    public string GenerateAccessToken(User user)
    {
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(_config["Jwt:Secret"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Name, user.Nickname),
            new Claim(ClaimTypes.Role, user.Role.ToString()),
            new Claim("position", user.Position.ToString())
        };
        claims.AddRange(Permissions.For(user.Role, user.Position)
            .Select(p => new Claim(Permissions.ClaimType, p)));

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(
                int.Parse(_config["Jwt:ExpiryMinutes"] ?? "60")),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public string GenerateRefreshToken()
    {
        var bytes = new byte[64];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(bytes);
        return Convert.ToBase64String(bytes);
    }

    private AuthResponseDto BuildAuthResponse(User user) => new(
        AccessToken: GenerateAccessToken(user),
        RefreshToken: user.RefreshToken!,
        User: new UserDto(
            user.Id, user.Email, user.Nickname,
            user.ProfileImageUrl, user.State, user.City,
            user.Level.ToString(), user.Role.ToString(),
            user.Position.ToString(), user.MemberStatus.ToString(),
            Permissions.For(user.Role, user.Position),
            user.MustChangePassword
        )
    );

    // ══ 비밀번호 / 내 정보 ═══════════════════════════════
    private const int MinPasswordLength = 6;
    private static readonly TimeSpan ResetTokenLifetime = TimeSpan.FromHours(1);

    private static void ValidateNewPassword(string? pw)
    {
        if (string.IsNullOrEmpty(pw) || pw.Length < MinPasswordLength)
            throw new InvalidOperationException($"비밀번호는 {MinPasswordLength}자 이상이어야 합니다.");
        if (pw.Length > 100)
            throw new InvalidOperationException("비밀번호가 너무 깁니다.");
    }

    private static string Sha256Hex(string s) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(s)));

    private static string NewUrlSafeToken(int bytes = 32) =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(bytes))
            .TrimEnd('=').Replace('+', '-').Replace('/', '_');

    /// <summary>
    /// 비밀번호 찾기: 승인된 회원이면 1시간짜리 재설정 링크를 메일로 보냄.
    /// 가입 여부를 알 수 없도록 결과와 상관없이 같은 응답을 주며, 예외도 던지지 않음.
    /// </summary>
    public async Task ForgotPasswordAsync(string email)
    {
        if (string.IsNullOrWhiteSpace(email)) return;
        var user = await _userRepo.GetByEmailAsync(email.Trim().ToLower());
        if (user == null || user.IsDeleted || user.MemberStatus != MemberStatus.Approved) return;

        // 1분 안에 다시 요청하면 무시 (메일 폭탄 방지)
        if (user.PasswordResetExpiry.HasValue &&
            user.PasswordResetExpiry.Value - ResetTokenLifetime > DateTime.UtcNow.AddMinutes(-1))
            return;

        var token = NewUrlSafeToken();
        user.PasswordResetTokenHash = Sha256Hex(token);
        user.PasswordResetExpiry = DateTime.UtcNow.Add(ResetTokenLifetime);
        await _userRepo.SaveChangesAsync();

        try { await _notify.SendPasswordResetAsync(user, token); }
        catch (Exception ex) { _logger.LogError(ex, "비밀번호 재설정 메일 처리 실패: {Email}", user.Email); }
    }

    public async Task ResetPasswordAsync(ResetPasswordDto dto)
    {
        const string invalid = "재설정 링크가 올바르지 않거나 만료되었습니다. 비밀번호 찾기를 다시 해주세요.";
        ValidateNewPassword(dto.NewPassword);

        var user = await _userRepo.GetByEmailAsync((dto.Email ?? "").Trim().ToLower());
        if (user == null || string.IsNullOrEmpty(user.PasswordResetTokenHash) ||
            user.PasswordResetExpiry == null || user.PasswordResetExpiry < DateTime.UtcNow ||
            string.IsNullOrWhiteSpace(dto.Token))
            throw new InvalidOperationException(invalid);

        var given = Encoding.ASCII.GetBytes(Sha256Hex(dto.Token.Trim()));
        var stored = Encoding.ASCII.GetBytes(user.PasswordResetTokenHash);
        if (!CryptographicOperations.FixedTimeEquals(given, stored))
            throw new InvalidOperationException(invalid);

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        user.PasswordResetTokenHash = null;      // 한 번만 사용
        user.PasswordResetExpiry = null;
        user.MustChangePassword = false;
        user.RefreshToken = null;                // 다른 기기 로그인 해제
        user.RefreshTokenExpiry = null;
        user.UpdatedAt = DateTime.UtcNow;
        await _userRepo.SaveChangesAsync();
    }

    public async Task<AuthResponseDto> ChangePasswordAsync(int userId, ChangePasswordDto dto)
    {
        var user = await _userRepo.GetByIdAsync(userId)
            ?? throw new KeyNotFoundException("회원을 찾을 수 없습니다.");
        ValidateNewPassword(dto.NewPassword);

        if (!string.IsNullOrEmpty(user.PasswordHash))
        {
            if (string.IsNullOrEmpty(dto.CurrentPassword) ||
                !BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
                throw new InvalidOperationException("현재 비밀번호가 올바르지 않습니다.");
            if (dto.CurrentPassword == dto.NewPassword)
                throw new InvalidOperationException("새 비밀번호가 현재 비밀번호와 같습니다.");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        user.MustChangePassword = false;
        user.PasswordResetTokenHash = null;
        user.PasswordResetExpiry = null;
        // 새 Refresh Token 발급 → 다른 기기의 로그인은 해제되고 지금 기기는 유지
        user.RefreshToken = GenerateRefreshToken();
        user.RefreshTokenExpiry = DateTime.UtcNow.AddDays(30);
        user.UpdatedAt = DateTime.UtcNow;
        await _userRepo.SaveChangesAsync();

        return BuildAuthResponse(user);
    }

    public async Task<ProfileDto> GetProfileAsync(int userId)
    {
        var user = await _userRepo.GetByIdAsync(userId)
            ?? throw new KeyNotFoundException("회원을 찾을 수 없습니다.");
        return ToProfile(user);
    }

    public async Task<ProfileDto> UpdateProfileAsync(int userId, UpdateProfileDto dto)
    {
        var user = await _userRepo.GetByIdAsync(userId)
            ?? throw new KeyNotFoundException("회원을 찾을 수 없습니다.");

        var nickname = (dto.Nickname ?? "").Trim();
        if (nickname.Length < 2 || nickname.Length > 50)
            throw new InvalidOperationException("닉네임은 2~50자로 입력해주세요.");
        if (!string.Equals(nickname, user.Nickname, StringComparison.Ordinal) &&
            await _userRepo.NicknameExistsAsync(nickname))
            throw new InvalidOperationException("이미 사용 중인 닉네임입니다.");

        string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
        user.Nickname = nickname;
        user.Phone = Clean(dto.Phone);
        user.State = Clean(dto.State);
        user.City = Clean(dto.City);
        user.UpdatedAt = DateTime.UtcNow;
        await _userRepo.SaveChangesAsync();
        return ToProfile(user);
    }

    public async Task<string> IssueTemporaryPasswordAsync(int userId)
    {
        var user = await _userRepo.GetByIdAsync(userId)
            ?? throw new KeyNotFoundException("회원을 찾을 수 없습니다.");

        var temp = NewTempPassword();

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(temp);
        user.MustChangePassword = true;
        user.PasswordResetTokenHash = null;
        user.PasswordResetExpiry = null;
        user.RefreshToken = null;          // 기존 로그인 해제
        user.RefreshTokenExpiry = null;
        user.UpdatedAt = DateTime.UtcNow;
        await _userRepo.SaveChangesAsync();
        return temp;
    }

    // 헷갈리는 문자(0/O, 1/l/I) 제외한 10자리
    private static string NewTempPassword()
    {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
        return new string(Enumerable.Range(0, 10)
            .Select(_ => chars[RandomNumberGenerator.GetInt32(chars.Length)]).ToArray());
    }

    private const int WelcomeLinkDays = 3;

    public async Task<CreateMemberResultDto> CreateMemberAsync(CreateMemberDto dto, ClubPosition position, int createdById)
    {
        var email = (dto.Email ?? "").Trim().ToLower();
        var nickname = (dto.Nickname ?? "").Trim();
        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@') || email.Length > 200)
            throw new InvalidOperationException("올바른 이메일을 입력해주세요.");
        if (nickname.Length < 2 || nickname.Length > 50)
            throw new InvalidOperationException("닉네임은 2~50자로 입력해주세요.");
        if (await _userRepo.EmailExistsAsync(email))
            throw new InvalidOperationException("이미 가입된 이메일입니다.");
        if (await _userRepo.NicknameExistsAsync(nickname))
            throw new InvalidOperationException("이미 사용 중인 닉네임입니다.");

        string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
        var temp = NewTempPassword();
        var user = new User
        {
            Email = email,
            Nickname = nickname,
            Phone = Clean(dto.Phone),
            State = Clean(dto.State),
            City = Clean(dto.City),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(temp),
            MustChangePassword = true,
            Role = UserRole.Member,
            Position = position,
            MemberStatus = MemberStatus.Approved,
            ApprovedAt = DateTime.UtcNow,
            ApprovedById = createdById,
            AdminMemo = $"[{DateTime.UtcNow:yyyy-MM-dd}] 운영진이 직접 등록",
        };

        string? token = null;
        if (dto.SendWelcomeEmail)
        {
            token = NewUrlSafeToken();
            user.PasswordResetTokenHash = Sha256Hex(token);
            user.PasswordResetExpiry = DateTime.UtcNow.AddDays(WelcomeLinkDays);
        }

        await _userRepo.AddAsync(user);
        await _userRepo.SaveChangesAsync();

        var sent = false;
        if (token != null)
        {
            try { sent = await _notify.SendWelcomeAsync(user, token, WelcomeLinkDays); }
            catch (Exception ex) { _logger.LogError(ex, "환영 메일 처리 실패: {Email}", user.Email); }
        }

        var msg = $"{nickname} 님을 정회원으로 등록했습니다." +
                  (dto.SendWelcomeEmail
                      ? (sent ? " 비밀번호 설정 메일을 보냈습니다." : " (메일 발송 실패 - 임시 비밀번호를 직접 전달해 주세요)")
                      : "");
        return new CreateMemberResultDto(user.Id, user.Email, user.Nickname, temp, sent, msg);
    }

    private static ProfileDto ToProfile(User u) => new(
        u.Id, u.Email, u.Nickname, u.ProfileImageUrl, u.Phone, u.State, u.City,
        u.Level.ToString(), u.Role.ToString(), u.Position.ToString(), u.MemberStatus.ToString(),
        u.CreatedAt, !string.IsNullOrEmpty(u.PasswordHash), u.MustChangePassword);
}
