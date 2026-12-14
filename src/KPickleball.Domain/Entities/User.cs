using KPickleball.Domain.Common;
using KPickleball.Domain.Enums;

namespace KPickleball.Domain.Entities;

public class User : BaseEntity
{
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Nickname { get; set; } = string.Empty;
    public string? ProfileImageUrl { get; set; }
    public string? State { get; set; }           // 미국 주 (CA, NY, TX 등)
    public string? City { get; set; }
    public PlayerLevel Level { get; set; } = PlayerLevel.Beginner;
    public UserRole Role { get; set; } = UserRole.Member;
    public string? GoogleId { get; set; }
    public string? FacebookId { get; set; }
    public bool IsEmailVerified { get; set; } = false;
    public string? RefreshToken { get; set; }
    public DateTime? RefreshTokenExpiry { get; set; }
    public MemberStatus MemberStatus { get; set; } = MemberStatus.Pending;

    // ── 멤버십 ──
    public ClubPosition Position { get; set; } = ClubPosition.None;  // 회장단/코치 직책
    public string? Phone { get; set; }
    public string? JoinMessage { get; set; }      // 가입 신청 시 인사/소개
    public DateTime? ApprovedAt { get; set; }
    public int? ApprovedById { get; set; }
    public string? AdminMemo { get; set; }        // 운영진 전용 메모

    // ── 비밀번호 재설정 ──
    public string? PasswordResetTokenHash { get; set; }   // 재설정 링크 토큰의 SHA-256 해시 (원문은 메일로만 전달)
    public DateTime? PasswordResetExpiry { get; set; }
    public bool MustChangePassword { get; set; }          // 임시 비밀번호 발급 후 변경 필요

    // Navigation
    public ICollection<Post> Posts { get; set; } = new List<Post>();
    public ICollection<Comment> Comments { get; set; } = new List<Comment>();
    public ICollection<ClubMember> ClubMembers { get; set; } = new List<ClubMember>();
    public ICollection<Video> Videos { get; set; } = new List<Video>();
    public ICollection<TournamentEntry> TournamentEntries { get; set; } = new List<TournamentEntry>();
}
