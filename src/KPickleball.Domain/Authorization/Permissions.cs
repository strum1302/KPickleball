using KPickleball.Domain.Enums;

namespace KPickleball.Domain.Authorization;

/// <summary>
/// 권한 키 정의 및 역할/직책별 권한 매핑.
/// JWT에 "perm" 클레임으로 들어가고, API는 같은 이름의 Authorization Policy로 검사합니다.
/// </summary>
public static class Permissions
{
    public const string ClaimType = "perm";

    public const string MembersView    = "members.view";     // 회원 목록/상세 조회
    public const string MembersApprove = "members.approve";  // 가입 승인/거절, 정지/해제, 메모
    public const string MembersRoles   = "members.roles";    // 직책 지정 (관리자 지정은 Admin만)
    public const string NoticeWrite    = "notice.write";     // 공지사항 작성
    public const string PostModerate   = "post.moderate";    // 타인 글/댓글 삭제, 상단 고정
    public const string LessonUpload   = "lesson.upload";    // 레슨 영상 등록
    public const string GalleryManage  = "gallery.manage";   // 사진 업로드/삭제, 갤러리 순서 지정
    public const string ClubsManage    = "clubs.manage";     // 요일별 모임(클럽목록) 등록/수정
    public const string TournamentsManage = "tournaments.manage"; // 대회 등록, 참가자 관리, 결과 입력
    public const string ColumnWrite    = "column.write";     // 칼럼 작성 (관리자 + 직책이 있는 임원 전원)
    public const string CourtsManage   = "courts.manage";    // 코트 정보 등록/수정/삭제

    public static readonly string[] All =
    {
        MembersView, MembersApprove, MembersRoles, NoticeWrite, PostModerate, LessonUpload, GalleryManage, ClubsManage, TournamentsManage, ColumnWrite, CourtsManage
    };

    private static readonly Dictionary<ClubPosition, string[]> ByPosition = new()
    {
        [ClubPosition.ChiefPresident] = new[] { MembersView, MembersApprove, MembersRoles, NoticeWrite, PostModerate, LessonUpload, GalleryManage, ClubsManage, TournamentsManage, ColumnWrite, CourtsManage },
        [ClubPosition.President]     = new[] { MembersView, MembersApprove, MembersRoles, NoticeWrite, PostModerate, LessonUpload, GalleryManage, ClubsManage, TournamentsManage, ColumnWrite, CourtsManage },
        [ClubPosition.VicePresident] = new[] { MembersView, MembersApprove, NoticeWrite, PostModerate, GalleryManage, ClubsManage, TournamentsManage, ColumnWrite, CourtsManage },
        [ClubPosition.Secretary]     = new[] { MembersView, MembersApprove, NoticeWrite, PostModerate, GalleryManage, ClubsManage, TournamentsManage, ColumnWrite, CourtsManage },
        [ClubPosition.Auditor]       = new[] { MembersView, ColumnWrite },
        [ClubPosition.HeadCoach]     = new[] { MembersView, NoticeWrite, LessonUpload, TournamentsManage, ColumnWrite },
        [ClubPosition.Coach]         = new[] { LessonUpload, TournamentsManage, ColumnWrite },
        [ClubPosition.GroupLeader]   = new[] { NoticeWrite, TournamentsManage, ColumnWrite },
        [ClubPosition.None]          = Array.Empty<string>(),
    };

    public static IReadOnlyList<string> For(UserRole role, ClubPosition position)
    {
        if (role == UserRole.Admin) return All;
        return ByPosition.TryGetValue(position, out var perms) ? perms : Array.Empty<string>();
    }

    public static bool Has(UserRole role, ClubPosition position, string permission)
        => For(role, position).Contains(permission);

    /// <summary>화면 표시 순서 (작을수록 앞). enum 숫자와 별개.</summary>
    public static readonly ClubPosition[] DisplayOrder =
    {
        ClubPosition.ChiefPresident, ClubPosition.President, ClubPosition.VicePresident,
        ClubPosition.Secretary, ClubPosition.Auditor, ClubPosition.HeadCoach,
        ClubPosition.Coach, ClubPosition.GroupLeader, ClubPosition.None,
    };

    public static int Rank(ClubPosition p)
    {
        var i = Array.IndexOf(DisplayOrder, p);
        return i < 0 ? DisplayOrder.Length : i;
    }
}
