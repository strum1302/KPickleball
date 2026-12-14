namespace KPickleball.Application.DTOs;

// Kind: "Internal" | "External"
// Status: "Upcoming" | "RegistrationOpen" | "RegistrationClosed" | "InProgress" | "Completed" | "Cancelled"

public record TournamentListItemDto(
    int Id,
    string Name,
    string Kind,
    string Status,
    DateTime StartDate,
    DateTime EndDate,
    DateTime? RegistrationDeadline,
    string? Venue,
    string? City,
    string? State,
    string? HostName,
    string? ExternalUrl,
    int DivisionCount,
    int EntryCount
);

public record TournamentEntryDto(
    int Id,
    int? DivisionId,
    int UserId,
    string UserNickname,
    int? PartnerUserId,
    string? PartnerNickname,
    string? PartnerName,
    string? Note,
    string Status,
    int? Placement,
    DateTime CreatedAt
);

public record TournamentDivisionDto(
    int Id,
    string Name,
    bool IsDoubles,
    int MaxTeams,
    int SortOrder,
    List<TournamentEntryDto> Entries
);

public record TournamentDetailDto(
    int Id,
    string Name,
    string Kind,
    string Status,
    DateTime StartDate,
    DateTime EndDate,
    DateTime? RegistrationDeadline,
    string? Venue,
    string? City,
    string? State,
    string? Description,
    decimal EntryFee,
    string? HostName,
    string? ExternalUrl,
    string OrganizerNickname,
    bool IsRegistrationOpen,
    List<TournamentDivisionDto> Divisions
);

public record SaveTournamentDto(
    string Name,
    string Kind,
    string Status,
    DateTime StartDate,
    DateTime? EndDate,
    DateTime? RegistrationDeadline,
    string? Venue,
    string? City,
    string? State,
    string? Description,
    decimal EntryFee,
    string? HostName,
    string? ExternalUrl
);

public record SaveDivisionDto(string Name, bool IsDoubles, int MaxTeams, int SortOrder);

/// <summary>UserId: 운영진이 대신 등록할 때만. PartnerUserId(회원) 또는 PartnerName(비회원) 중 하나, 둘 다 없으면 "파트너 구함"</summary>
public record CreateEntryDto(int DivisionId, int? UserId, int? PartnerUserId, string? PartnerName, string? Note);

/// <summary>운영진 수정. Placement: 1~3, 0 = 순위 지움. ClearPartner = 파트너 해제</summary>
public record UpdateEntryDto(int? PartnerUserId, string? PartnerName, bool ClearPartner, string? Note, int? Placement);

public record PairEntriesDto(int EntryIdA, int EntryIdB);

public record RecentResultItemDto(string DivisionName, int Placement, string Team);

public record RecentResultDto(int TournamentId, string TournamentName, string Kind, DateTime Date, List<RecentResultItemDto> Items);

public record MemberLookupDto(int Id, string Nickname, string? City);
