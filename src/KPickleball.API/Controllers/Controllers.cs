using KPickleball.Application.DTOs;
using KPickleball.Application.Interfaces;
using KPickleball.Domain.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace KPickleball.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
        => _authService = authService;

    // 가입 신청 (승인 대기 상태로 저장, 신청자/운영진에게 메일 발송)
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        var result = await _authService.RegisterAsync(dto);
        return Ok(result);
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        var result = await _authService.LoginAsync(dto);
        return Ok(result);
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshTokenDto dto)
    {
        var result = await _authService.RefreshTokenAsync(dto.RefreshToken);
        return Ok(result);
    }

    [HttpPost("google")]
    public async Task<IActionResult> GoogleLogin([FromBody] GoogleLoginDto dto)
    {
        var result = await _authService.GoogleLoginAsync(dto.IdToken);
        return Ok(result);
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult Me()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var email = User.FindFirstValue(ClaimTypes.Email);
        var nickname = User.FindFirstValue(ClaimTypes.Name);
        var role = User.FindFirstValue(ClaimTypes.Role);
        var position = User.FindFirstValue("position") ?? "None";
        var permissions = User.FindAll(Permissions.ClaimType).Select(c => c.Value).ToList();
        return Ok(new { userId, email, nickname, role, position, permissions });
    }

    // ── 비밀번호 찾기 / 재설정 ─────────────────────────────
    // 가입 여부를 알 수 없도록 항상 같은 응답
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
    {
        await _authService.ForgotPasswordAsync(dto.Email);
        return Ok(new { message = "가입된 이메일이라면 비밀번호 재설정 링크를 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요." });
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
    {
        await _authService.ResetPasswordAsync(dto);
        return Ok(new { message = "비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요." });
    }

    // ── 내 정보 / 비밀번호 변경 (로그인 필요) ───────────────
    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [Authorize]
    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile()
        => Ok(await _authService.GetProfileAsync(CurrentUserId));

    [Authorize]
    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto)
        => Ok(await _authService.UpdateProfileAsync(CurrentUserId, dto));

    [Authorize]
    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        => Ok(await _authService.ChangePasswordAsync(CurrentUserId, dto));   // 새 토큰 반환
}

// ── Posts Controller ─────────────────────────────
[ApiController]
[Route("api/[controller]")]
public class PostsController : ControllerBase
{
    private readonly IPostRepository _postRepo;
    private readonly KPickleball.Infrastructure.Data.AppDbContext _db;
    public PostsController(IPostRepository postRepo, KPickleball.Infrastructure.Data.AppDbContext db)
    {
        _postRepo = postRepo;
        _db = db;
    }
        

    [HttpGet]
    public async Task<IActionResult> GetPosts(
        [FromQuery] KPickleball.Domain.Enums.BoardCategory? category,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var (posts, total) = await _postRepo.GetPagedAsync(category, page, pageSize);
        var items = posts.Select(p => new PostListDto(
            p.Id, p.Title, p.User?.Nickname ?? "",
            p.Category, p.ViewCount,
            p.Likes?.Count ?? 0, p.Comments?.Count ?? 0,
            p.IsPinned, p.CreatedAt
        )).ToList();

        return Ok(new PagedResultDto<PostListDto>(
            items, total, page, pageSize,
            (int)Math.Ceiling(total / (double)pageSize)));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetPost(int id)
    {
        var post = await _postRepo.GetWithDetailsAsync(id);
        if (post == null) return NotFound();

        var myId = int.TryParse(
            User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : 0;

        var dto = new PostDetailDto(
            post.Id, post.Title, post.Content,
            post.User.Nickname, post.User.ProfileImageUrl,
            post.Category, post.ViewCount,
            post.Likes?.Count ?? 0, post.IsPinned,
            post.Likes?.Any(l => l.UserId == myId) ?? false,
            post.CreatedAt,
            MapComments(post.Comments?.Where(c => c.ParentCommentId == null).ToList()),
            post.Attachments?.Select(a => new AttachmentDto(
                a.Id, a.FileName, a.FileUrl, a.FileSize)).ToList() ?? []
        );
        return Ok(dto);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreatePost([FromBody] CreatePostDto dto)
    {
        if (dto.Category == KPickleball.Domain.Enums.BoardCategory.Notice &&
            !User.HasClaim(Permissions.ClaimType, Permissions.NoticeWrite))
            return StatusCode(403, new { message = "공지사항 작성 권한이 없습니다." });

        if (dto.Category == KPickleball.Domain.Enums.BoardCategory.Column &&
            !User.HasClaim(Permissions.ClaimType, Permissions.ColumnWrite))
            return StatusCode(403, new { message = "칼럼은 관리자와 임원만 작성할 수 있습니다." });

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var post = new KPickleball.Domain.Entities.Post
        {
            Title = dto.Title,
            Content = dto.Content,
            Category = dto.Category,
            UserId = userId
        };
        await _postRepo.AddAsync(post);
        await _postRepo.SaveChangesAsync();
        return CreatedAtAction(nameof(GetPost), new { id = post.Id }, post.Id);
    }

    [Authorize]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdatePost(int id, [FromBody] UpdatePostDto dto)
    {
        var post = await _postRepo.GetByIdAsync(id);
        if (post == null) return NotFound();

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        if (post.UserId != userId) return Forbid();

        post.Title = dto.Title;
        post.Content = dto.Content;
        await _postRepo.UpdateAsync(post);
        await _postRepo.SaveChangesAsync();
        return NoContent();
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeletePost(int id)
    {
        var post = await _postRepo.GetByIdAsync(id);
        if (post == null) return NotFound();

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var canModerate = User.HasClaim(Permissions.ClaimType, Permissions.PostModerate);
        if (post.UserId != userId && !canModerate) return Forbid();

        post.IsDeleted = true;
        await _postRepo.SaveChangesAsync();
        return NoContent();
    }


    [Authorize(Policy = Permissions.PostModerate)]
    [HttpPut("{id}/pin")]
    public async Task<IActionResult> TogglePin(int id)
    {
        var post = await _postRepo.GetByIdAsync(id);
        if (post == null) return NotFound();

        post.IsPinned = !post.IsPinned;
        await _postRepo.SaveChangesAsync();
        return Ok(new { isPinned = post.IsPinned });
    }

    // ── 댓글 작성 ─────────────────────────────────────
    [Authorize]
    [HttpPost("{postId}/comments")]
    public async Task<IActionResult> CreateComment(int postId, [FromBody] CreateCommentDto dto)
    {
        var post = await _postRepo.GetByIdAsync(postId);
        if (post == null) return NotFound();

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var comment = new KPickleball.Domain.Entities.Comment
        {
            Content = dto.Content,
            PostId = postId,
            UserId = userId,
            ParentCommentId = dto.ParentCommentId
        };

        await _db.Comments.AddAsync(comment);
        await _db.SaveChangesAsync();
        return Ok(new { message = "댓글이 등록됐습니다.", id = comment.Id });
    }

    // ── 댓글 삭제 ─────────────────────────────────────
    [Authorize]
    [HttpDelete("{postId}/comments/{commentId}")]
    public async Task<IActionResult> DeleteComment(int postId, int commentId)
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var canModerate = User.HasClaim(Permissions.ClaimType, Permissions.PostModerate);

        var comment = await _db.Comments.FindAsync(commentId);
        if (comment == null) return NotFound();

        if (comment.UserId != userId && !canModerate) return Forbid();

        comment.IsDeleted = true;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static List<CommentDto> MapComments(
        List<KPickleball.Domain.Entities.Comment>? comments) =>
        comments?.Select(c => new CommentDto(
            c.Id, c.Content, c.User?.Nickname ?? "",
            c.User?.ProfileImageUrl, c.ParentCommentId, c.CreatedAt,
            MapComments(c.Replies?.ToList())
        )).ToList() ?? [];
}

// ── Videos Controller ────────────────────────────
[ApiController]
[Route("api/[controller]")]
public class VideosController : ControllerBase
{
    private readonly IVideoRepository _videoRepo;
    private readonly IYouTubeService _youtubeService;

    public VideosController(IVideoRepository videoRepo, IYouTubeService youtubeService)
    {
        _videoRepo = videoRepo;
        _youtubeService = youtubeService;
    }

    [HttpGet]
    public async Task<IActionResult> GetVideos(
        [FromQuery] KPickleball.Domain.Enums.VideoCategory? category,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? sort = null)   // custom(기본) | latest | oldest | views
    {
        var (videos, total) = await _videoRepo.GetPagedAsync(category, page, pageSize, sort);
        var items = videos.Select(v => new VideoListDto(
            v.Id, v.Title, v.YouTubeVideoId, v.ThumbnailUrl,
            v.Category, v.User?.Nickname ?? "", v.ViewCount, v.CreatedAt
        )).ToList();

        return Ok(new PagedResultDto<VideoListDto>(
            items, total, page, pageSize,
            (int)Math.Ceiling(total / (double)pageSize)));
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateVideo([FromBody] CreateVideoDto dto)
    {
        if (dto.Category == KPickleball.Domain.Enums.VideoCategory.Lesson &&
            !User.HasClaim(Permissions.ClaimType, Permissions.LessonUpload))
            return StatusCode(403, new { message = "레슨 영상은 코치/운영진만 등록할 수 있습니다." });

        if (!_youtubeService.IsValidVideoId(dto.YouTubeVideoId))
            return BadRequest("Invalid YouTube video ID.");

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var thumbnail = await _youtubeService.GetThumbnailUrlAsync(dto.YouTubeVideoId)
            ?? dto.ThumbnailUrl;

        var video = new KPickleball.Domain.Entities.Video
        {
            Title = dto.Title,
            Description = dto.Description,
            YouTubeVideoId = dto.YouTubeVideoId,
            ThumbnailUrl = thumbnail,
            Category = dto.Category,
            UserId = userId,
            SortOrder = await _videoRepo.GetMaxSortOrderAsync() + 1   // 새 영상은 맨 앞
        };

        await _videoRepo.AddAsync(video);
        await _videoRepo.SaveChangesAsync();
        return CreatedAtAction(nameof(GetVideos), new { id = video.Id }, video.Id);
    }

    // 영상 상세 (팝업 플레이어에서 열 때 호출 → 조회수 +1)
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetVideo(int id)
    {
        var v = await _videoRepo.GetWithUserAsync(id);
        if (v == null) return NotFound(new { message = "영상을 찾을 수 없습니다." });

        v.ViewCount++;
        await _videoRepo.SaveChangesAsync();

        return Ok(new VideoDetailDto(
            v.Id, v.Title, v.Description, v.YouTubeVideoId, v.ThumbnailUrl,
            v.Category, v.User?.Nickname ?? "", v.ViewCount, v.CreatedAt));
    }

    // 운영진: 화면 순서대로 id 목록을 받아 순서 저장
    [Authorize(Policy = Permissions.GalleryManage)]
    [HttpPut("order")]
    public async Task<IActionResult> Reorder([FromBody] ReorderDto dto)
    {
        await _videoRepo.ReorderAsync(dto.Ids);
        return Ok(new { message = "순서가 저장되었습니다." });
    }

    // 등록자 본인 또는 갤러리 관리 권한자
    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteVideo(int id)
    {
        var video = await _videoRepo.GetByIdAsync(id);
        if (video == null) return NotFound();

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        if (video.UserId != userId && !User.HasClaim(Permissions.ClaimType, Permissions.GalleryManage))
            return StatusCode(403, new { message = "삭제 권한이 없습니다." });

        video.IsDeleted = true;
        await _videoRepo.SaveChangesAsync();
        return NoContent();
    }
}
[ApiController]
[Route("api/[controller]")]
public class CourtsController : ControllerBase
{
    private readonly ICourtService _courtService;
    private readonly ICourtRepository _courtRepo;

    public CourtsController(ICourtService courtService, ICourtRepository courtRepo)
    {
        _courtService = courtService;
        _courtRepo = courtRepo;
    }

    [HttpGet]
    public async Task<IActionResult> GetAllCourts([FromQuery] string? state) 
        => Ok(await _courtService.GetAllCourtsAsync(state)); // React는 여기서 CourtListDto 배열을 받습니다.

    [HttpGet("{id}")]
    public async Task<IActionResult> GetCourtById(int id)
    {
        var courtDto = await _courtService.GetCourtByIdAsync(id);
        return courtDto == null ? NotFound(new { message = "코트를 찾을 수 없습니다." }) : Ok(courtDto);
    }

    // ── 운영진: 코트 등록/수정/삭제 ──

    [Authorize(Policy = Permissions.CourtsManage)]
    [HttpPost]
    public async Task<IActionResult> CreateCourt([FromBody] SaveCourtDto dto)
    {
        var error = Validate(dto);
        if (error != null) return BadRequest(new { message = error });

        var court = new KPickleball.Domain.Entities.Court();
        Apply(court, dto);
        await _courtRepo.AddAsync(court);
        await _courtRepo.SaveChangesAsync();
        return Ok(new { id = court.Id });
    }

    [Authorize(Policy = Permissions.CourtsManage)]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateCourt(int id, [FromBody] SaveCourtDto dto)
    {
        var error = Validate(dto);
        if (error != null) return BadRequest(new { message = error });

        var court = await _courtRepo.GetByIdAsync(id);
        if (court == null) return NotFound(new { message = "코트를 찾을 수 없습니다." });

        Apply(court, dto);
        court.UpdatedAt = DateTime.UtcNow;
        await _courtRepo.SaveChangesAsync();
        return NoContent();
    }

    [Authorize(Policy = Permissions.CourtsManage)]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteCourt(int id)
    {
        var court = await _courtRepo.GetByIdAsync(id);
        if (court == null) return NotFound(new { message = "코트를 찾을 수 없습니다." });

        court.IsDeleted = true;   // 리뷰 기록이 있을 수 있어 실제 삭제 대신 숨김
        court.UpdatedAt = DateTime.UtcNow;
        await _courtRepo.SaveChangesAsync();
        return NoContent();
    }

    private static string? Validate(SaveCourtDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name)) return "코트 이름을 입력하세요.";
        if (string.IsNullOrWhiteSpace(dto.Address)) return "주소를 입력하세요.";
        if (dto.Latitude is < -90 or > 90 || dto.Longitude is < -180 or > 180 ||
            (dto.Latitude == 0 && dto.Longitude == 0))
            return "지도 위치를 지정하세요. (주소로 찾기 또는 지도 클릭)";
        if (dto.NumberOfCourts is < 0 or > 200) return "코트 수를 확인하세요.";
        return null;
    }

    private static void Apply(KPickleball.Domain.Entities.Court court, SaveCourtDto dto)
    {
        court.Name = dto.Name.Trim();
        court.Address = dto.Address.Trim();
        court.City = dto.City?.Trim() ?? string.Empty;
        court.State = dto.State?.Trim() ?? string.Empty;
        court.Latitude = dto.Latitude;
        court.Longitude = dto.Longitude;
        court.NumberOfCourts = dto.NumberOfCourts;
        court.IsIndoor = dto.IsIndoor;
        court.IsFree = dto.IsFree;
        court.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim();
    }
}