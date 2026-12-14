using System.Net.Http.Headers;
using System.Net.Http.Json;
using KPickleball.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace KPickleball.Infrastructure.Services;

/// <summary>
/// Supabase Storage(HTTPS API)에 이미지 업로드/삭제.
/// 설정: Supabase:Url (https://xxxx.supabase.co), Supabase:ServiceKey (secret 또는 service_role 키),
///       Supabase:Bucket (기본 "gallery", Public 버킷이어야 함)
/// </summary>
public class SupabaseStorageService : IImageStorage
{
    private readonly HttpClient _http;
    private readonly ILogger<SupabaseStorageService> _logger;
    private readonly string? _url;
    private readonly string? _key;
    private readonly string _bucket;

    public SupabaseStorageService(HttpClient http, IConfiguration config, ILogger<SupabaseStorageService> logger)
    {
        _http = http;
        _logger = logger;
        _url = config["Supabase:Url"]?.TrimEnd('/');
        _key = config["Supabase:ServiceKey"];
        _bucket = string.IsNullOrWhiteSpace(config["Supabase:Bucket"]) ? "gallery" : config["Supabase:Bucket"]!;
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_url) && !string.IsNullOrWhiteSpace(_key);

    private void Authorize(HttpRequestMessage req)
    {
        req.Headers.Add("apikey", _key);
        // 기존 service_role 키(JWT)는 Authorization 헤더도 필요. 새 sb_secret_ 키는 apikey 헤더만 사용.
        if (_key!.StartsWith("eyJ"))
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _key);
    }

    private static string Encode(string path) =>
        string.Join("/", path.Split('/').Select(Uri.EscapeDataString));

    public async Task<(string Url, string Path)> UploadAsync(Stream content, string path, string contentType)
    {
        if (!IsConfigured)
            throw new InvalidOperationException("사진 저장소(Supabase Storage)가 설정되지 않았습니다. 관리자에게 문의하세요.");

        using var req = new HttpRequestMessage(HttpMethod.Post,
            $"{_url}/storage/v1/object/{_bucket}/{Encode(path)}");
        Authorize(req);
        req.Headers.Add("x-upsert", "false");
        req.Headers.Add("cache-control", "max-age=31536000");
        req.Content = new StreamContent(content);
        req.Content.Headers.ContentType = new MediaTypeHeaderValue(contentType);

        using var res = await _http.SendAsync(req);
        if (!res.IsSuccessStatusCode)
        {
            var body = await res.Content.ReadAsStringAsync();
            _logger.LogError("[Storage] 업로드 실패 {Status}: {Body}", (int)res.StatusCode, body);
            throw new InvalidOperationException($"사진 업로드에 실패했습니다. ({(int)res.StatusCode})");
        }

        return ($"{_url}/storage/v1/object/public/{_bucket}/{Encode(path)}", path);
    }

    public async Task DeleteAsync(string path)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(path)) return;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Delete, $"{_url}/storage/v1/object/{_bucket}");
            Authorize(req);
            req.Content = JsonContent.Create(new { prefixes = new[] { path } });
            using var res = await _http.SendAsync(req);
            if (!res.IsSuccessStatusCode)
                _logger.LogWarning("[Storage] 삭제 실패 {Status}: {Body}",
                    (int)res.StatusCode, await res.Content.ReadAsStringAsync());
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "[Storage] 삭제 중 예외: {Path}", path);
        }
    }
}
