using KPickleball.Domain.Common;
using KPickleball.Domain.Enums;

namespace KPickleball.Domain.Entities;

// ── Club ──────────────────────────────────────────
public class Club : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? LogoUrl { get; set; }
    public string State { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public int MaxMembers { get; set; } = 50;
    public bool IsPublic { get; set; } = true;

    public int OwnerId { get; set; }
    public User Owner { get; set; } = null!;

    public ICollection<ClubMember> Members { get; set; } = new List<ClubMember>();
    public ICollection<Post> Posts { get; set; } = new List<Post>();
}

public class ClubMember : BaseEntity
{
    public ClubMemberRole Role { get; set; } = ClubMemberRole.Member;
    public ClubMemberStatus Status { get; set; } = ClubMemberStatus.Pending;
    public DateTime? ApprovedAt { get; set; }

    public int ClubId { get; set; }
    public Club Club { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;
}

// ── Video ──────────────────────────────────────────
public class Video : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string YouTubeVideoId { get; set; } = string.Empty;  // YouTube video ID
    public string ThumbnailUrl { get; set; } = string.Empty;
    public VideoCategory Category { get; set; }
    public int ViewCount { get; set; } = 0;
    public int SortOrder { get; set; } = 0;   // 운영진 지정 순서 (큰 값이 앞)

    public int UserId { get; set; }
    public User User { get; set; } = null!;
}

// ── Tournament ─────────────────────────────────────
public class Tournament : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Venue { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public DateTime RegistrationDeadline { get; set; }
    public decimal EntryFee { get; set; }
    public int MaxParticipants { get; set; }
    public TournamentStatus Status { get; set; } = TournamentStatus.Upcoming;

    public TournamentKind Kind { get; set; } = TournamentKind.Internal;   // 내부/외부 대회
    public string? HostName { get; set; }      // 주최 (외부 대회: 예) USA Pickleball)
    public string? ExternalUrl { get; set; }   // 외부 대회 안내/신청 링크

    public int OrganizerId { get; set; }       // 등록한 운영진
    public User Organizer { get; set; } = null!;

    public ICollection<TournamentEntry> Entries { get; set; } = new List<TournamentEntry>();
    public ICollection<TournamentDivision> Divisions { get; set; } = new List<TournamentDivision>();
}

/// <summary>대회 종목/부문 (예: 남자복식 3.5, 혼합복식)</summary>
public class TournamentDivision : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public bool IsDoubles { get; set; } = true;
    public int MaxTeams { get; set; }          // 0 = 제한 없음
    public int SortOrder { get; set; }

    public int TournamentId { get; set; }
    public Tournament Tournament { get; set; } = null!;
}

/// <summary>참가 신청 1건 = 1팀 (단식은 1명, 복식은 신청자 + 파트너)</summary>
public class TournamentEntry : BaseEntity
{
    public EntryStatus Status { get; set; } = EntryStatus.Pending;
    public string? StripePaymentId { get; set; }
    public bool IsPaid { get; set; } = false;

    public int? DivisionId { get; set; }
    public TournamentDivision? Division { get; set; }

    public int? PartnerUserId { get; set; }    // 파트너가 회원인 경우
    public User? PartnerUser { get; set; }
    public string? PartnerName { get; set; }   // 파트너가 비회원이면 이름만
    public string? Note { get; set; }
    public int? Placement { get; set; }        // 입상 순위 1/2/3 (결과)
    public int? RegisteredById { get; set; }   // 운영진이 대신 등록한 경우

    public int TournamentId { get; set; }
    public Tournament Tournament { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;
}

// ── Court ──────────────────────────────────────────
public class Court : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public int NumberOfCourts { get; set; }
    public bool IsIndoor { get; set; }
    public bool IsFree { get; set; }
    public string? Notes { get; set; }

    public ICollection<CourtReview> Reviews { get; set; } = new List<CourtReview>();
}

public class CourtReview : BaseEntity
{
    public int Rating { get; set; }  // 1~5
    public string? Comment { get; set; }

    public int CourtId { get; set; }
    public Court Court { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;
}
