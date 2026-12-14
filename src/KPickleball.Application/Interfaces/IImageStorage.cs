namespace KPickleball.Application.Interfaces;

/// <summary>이미지 파일 저장소 (Supabase Storage)</summary>
public interface IImageStorage
{
    bool IsConfigured { get; }

    /// <returns>(공개 URL, 저장소 내부 경로)</returns>
    Task<(string Url, string Path)> UploadAsync(Stream content, string path, string contentType);

    Task DeleteAsync(string path);
}
