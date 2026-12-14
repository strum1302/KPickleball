using KPickleball.Domain.Common;

namespace KPickleball.Domain.Entities;

/// <summary>
/// 요일별 정기 모임 (클럽목록 / 클럽소개 임원진에 표시)
/// </summary>
public class ClubMeeting : BaseEntity
{
    /// <summary>요일: 1=월 ... 6=토, 7=일</summary>
    public int DayOfWeek { get; set; }
    public string Name { get; set; } = string.Empty;          // 모임 이름 (예: 월요일 모임)
    public string LeaderName { get; set; } = string.Empty;    // 담당 임원 이름
    public string LeaderTitle { get; set; } = "회장";          // 회장 / 반장 등
    public string? Location { get; set; }                     // 장소명 (예: Tamarack Trails Park)
    public string? Address { get; set; }                      // 주소 (지도 링크용)
    public string? StartTime { get; set; }                    // "08:00"
    public string? EndTime { get; set; }                      // "10:00"
    public string? Contact { get; set; }                      // 연락처
    public string? Note { get; set; }                         // 비고
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }                        // 같은 요일 안에서의 순서
}
