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
            Permissions.For(user.Role, user.Position)
        )
    );
}
