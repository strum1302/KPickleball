using System.Net.Http.Json;
using System.Net.Mail;
using KPickleball.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace KPickleball.Infrastructure.Services;

/// <summary>
/// Brevo(https://www.brevo.com) HTTPS API로 메일 발송.
/// Railway Hobby 요금제는 SMTP(587/465)가 막혀 있어 HTTPS API 방식을 사용합니다.
/// 설정: Email:BrevoApiKey, Email:From ("이름 &lt;주소&gt;" 형식)
/// 키가 없으면 로그만 남기고 건너뜁니다 (가입/승인 흐름은 정상 진행).
/// </summary>
public class BrevoEmailService : IEmailSender
{
    private const string DefaultFrom = "K-Pickleball <noreply@kpickleballs.com>";

    private readonly HttpClient _http;
    private readonly IConfiguration _config;
    private readonly ILogger<BrevoEmailService> _logger;

    public BrevoEmailService(HttpClient http, IConfiguration config, ILogger<BrevoEmailService> logger)
    {
        _http = http;
        _config = config;
        _logger = logger;
    }

    public async Task<bool> SendAsync(IEnumerable<string> to, string subject, string html)
    {
        var recipients = to.Where(e => !string.IsNullOrWhiteSpace(e))
                           .Select(e => e.Trim())
                           .Distinct(StringComparer.OrdinalIgnoreCase)
                           .ToArray();
        if (recipients.Length == 0) return false;

        var apiKey = _config["Email:BrevoApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            _logger.LogWarning("[Email] Email:BrevoApiKey 미설정 - 발송 생략. To={To}, Subject={Subject}",
                string.Join(",", recipients), subject);
            return false;
        }

        var sender = ParseSender(_config["Email:From"]);

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
            req.Headers.Add("api-key", apiKey);
            req.Headers.Add("accept", "application/json");
            req.Content = JsonContent.Create(new
            {
                sender = new { name = sender.DisplayName, email = sender.Address },
                to = recipients.Select(e => new { email = e }).ToArray(),
                subject,
                htmlContent = html
            });

            using var res = await _http.SendAsync(req);
            if (res.IsSuccessStatusCode)
            {
                _logger.LogInformation("[Email] 발송 완료. To={To}, Subject={Subject}",
                    string.Join(",", recipients), subject);
                return true;
            }

            var body = await res.Content.ReadAsStringAsync();
            _logger.LogError("[Email] Brevo 발송 실패 {Status}: {Body}", (int)res.StatusCode, body);
            return false;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[Email] 발송 중 예외. Subject={Subject}", subject);
            return false;
        }
    }

    /// <summary>"K-Pickleball &lt;noreply@kpickleballs.com&gt;" 또는 "noreply@kpickleballs.com"</summary>
    private static MailAddress ParseSender(string? from)
    {
        try
        {
            var addr = new MailAddress(string.IsNullOrWhiteSpace(from) ? DefaultFrom : from.Trim());
            return string.IsNullOrWhiteSpace(addr.DisplayName)
                ? new MailAddress(addr.Address, "K-Pickleball")
                : addr;
        }
        catch (FormatException)
        {
            return new MailAddress("noreply@kpickleballs.com", "K-Pickleball");
        }
    }
}
