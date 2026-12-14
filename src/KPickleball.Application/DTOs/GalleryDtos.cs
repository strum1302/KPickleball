namespace KPickleball.Application.DTOs;

public record GalleryPhotoDto(
    int Id,
    string Title,
    string ImageUrl,
    string Category,
    DateTime? TakenAt,
    int SortOrder,
    DateTime CreatedAt
);

public record UpdateGalleryPhotoDto(string? Title, string? Category, DateTime? TakenAt);

/// <summary>화면에 보이는 순서대로 나열한 id 목록</summary>
public record ReorderDto(List<int> Ids);
