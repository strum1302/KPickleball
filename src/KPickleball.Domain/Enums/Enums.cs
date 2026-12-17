namespace KPickleball.Domain.Enums;

public enum UserRole
{
    Member = 0,     // 일반 회원
    Admin = 1       // 관리자 (모든 권한)
}

// 회장단/운영진 직책 (UserRole과 별개로 1인 1직책)
public enum ClubPosition
{
    None = 0,           // 없음 (일반)
    President = 1,      // 회장
    VicePresident = 2,  // 부회장
    Secretary = 3,      // 총무
    Auditor = 4,        // 감사
    HeadCoach = 5,      // 수석코치
    Coach = 6,          // 코치
    ChiefPresident = 7, // 수석회장 (1명)
    GroupLeader = 8     // 반장 (요일별 모임 담당 등)
    // ※ DB에는 숫자로 저장되므로 기존 값은 바꾸지 말고 새 직책은 끝에 추가.
    //   화면 표시 순서는 Permissions.Rank()에서 정함.
}

public enum PlayerLevel
{
    Beginner = 0,    // 2.0~2.5
    Novice = 1,      // 3.0
    Intermediate = 2, // 3.5
    Advanced = 3,    // 4.0
    Expert = 4       // 4.5+
}
public enum BoardCategory
{
    Notice = 0,
    Free = 1,
    Tournament = 2,
    Marketplace = 3,
    Court = 4,
    ClubNews = 5,
    Column = 6      // 칼럼 (관리자·임원만 작성)
}
public enum VideoCategory
{
    Lesson = 0,       // 레슨
    Match = 1,        // 경기
    Highlight = 2,    // 하이라이트
    Tips = 3,         // 팁/전략
    Event = 4         // 행사
}

// 사진 갤러리 분류
public enum PhotoCategory
{
    Event = 0,      // 행사
    Meeting = 1,    // 정기모임
    Match = 2,      // 경기/대회
    Etc = 3         // 기타
}

public enum ClubMemberRole
{
    Member = 0,
    Manager = 1,
    Owner = 2
}

public enum ClubMemberStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
    Banned = 3
}

public enum TournamentStatus
{
    Upcoming = 0,
    RegistrationOpen = 1,
    RegistrationClosed = 2,
    InProgress = 3,
    Completed = 4,
    Cancelled = 5
}

public enum TournamentKind
{
    Internal = 0,   // 내부 대회 (클럽 자체)
    External = 1    // 외부 대회 (다른 단체 주최, 우리 회원 참가)
}

public enum EntryStatus
{
    Pending = 0,
    Confirmed = 1,
    Cancelled = 2,
    Waitlisted = 3
}
public enum MemberStatus
{
    Pending = 0,    // 가입 신청 (승인 대기)
    Approved = 1,   // 정회원 (승인 완료)
    Rejected = 2,   // 거절
    Suspended = 3   // 활동 정지
}