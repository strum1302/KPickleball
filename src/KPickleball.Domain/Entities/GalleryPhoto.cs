using KPickleball.Domain.Common;
using KPickleball.Domain.Enums;

namespace KPickleball.Domain.Entities;

/// <summary>사진 갤러리 (이미지 파일은 Supabase Storage, 기존 사진은 프론트 /images/gallery)</summary>
public class GalleryPhoto : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;   // 표시용 URL (절대/상대)
    public string? StoragePath { get; set; }               // Storage 내부 경로 (삭제용). 기존 정적 사진은 null
    public PhotoCategory Category { get; set; } = PhotoCategory.Event;
    public DateTime? TakenAt { get; set; }                 // 촬영/행사 날짜
    public int SortOrder { get; set; } = 0;                // 운영진 지정 순서 (큰 값이 앞)
    public int? UploadedById { get; set; }
}
