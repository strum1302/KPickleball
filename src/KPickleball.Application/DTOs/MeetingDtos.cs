namespace KPickleball.Application.DTOs;

public record ClubMeetingDto(
    int Id,
    int DayOfWeek,
    string Name,
    string LeaderName,
    string LeaderTitle,
    string? Location,
    string? Address,
    string? StartTime,
    string? EndTime,
    string? Contact,
    string? Note,
    bool IsActive,
    int SortOrder
);

public record SaveClubMeetingDto(
    int DayOfWeek,
    string? Name,
    string LeaderName,
    string? LeaderTitle,
    string? Location,
    string? Address,
    string? StartTime,
    string? EndTime,
    string? Contact,
    string? Note,
    bool IsActive = true,
    int SortOrder = 0
);
