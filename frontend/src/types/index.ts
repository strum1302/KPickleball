// ── Auth ──────────────────────────────────────────
export interface User {
  id: number
  email: string
  nickname: string
  profileImageUrl?: string
  state?: string
  city?: string
  level: string
  role: string                 // 'Member' | 'Admin'
  position?: string            // 'None' | 'President' | 'VicePresident' | 'Secretary' | 'Auditor' | 'HeadCoach' | 'Coach'
  memberStatus?: string        // 'Pending' | 'Approved' | 'Rejected' | 'Suspended'
  permissions?: string[]
  mustChangePassword?: boolean // 임시 비밀번호로 로그인한 경우
}

export interface Profile {
  id: number
  email: string
  nickname: string
  profileImageUrl?: string
  phone?: string
  state?: string
  city?: string
  level: string
  role: string
  position: string
  memberStatus: string
  createdAt: string
  hasPassword: boolean
  mustChangePassword: boolean
}

export interface RegisterResult {
  message: string
  email: string
  nickname: string
  memberStatus: string
}

// ── 회원 관리 ──────────────────────────────────────
export interface MemberListItem {
  id: number
  email: string
  nickname: string
  state?: string
  city?: string
  phone?: string
  level: string
  role: string
  position: string
  status: string
  createdAt: string
  approvedAt?: string
}

export interface MemberDetail extends MemberListItem {
  profileImageUrl?: string
  joinMessage?: string
  adminMemo?: string
  approvedByNickname?: string
  permissions: string[]
  postCount: number
  commentCount: number
}

export interface CreateMemberResult {
  id: number
  email: string
  nickname: string
  tempPassword: string
  welcomeEmailSent: boolean
  message: string
}

export interface MemberStats {
  pending: number
  approved: number
  rejected: number
  suspended: number
  total: number
  officers: number
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  user: User
}

// ── Post ──────────────────────────────────────────
export type BoardCategory = 'Notice' | 'Free' | 'Tournament' | 'Marketplace' | 'Court' | 'ClubNews' | 'Column'

export interface PostList {
  id: number
  title: string
  authorNickname: string
  category: BoardCategory
  viewCount: number
  likeCount: number
  commentCount: number
  isPinned: boolean
  createdAt: string
}

export interface PostDetail extends PostList {
  content: string
  authorProfileImageUrl?: string
  isLikedByMe: boolean
  comments: Comment[]
  attachments: Attachment[]
}

export interface Comment {
  id: number
  content: string
  authorNickname: string
  authorProfileImageUrl?: string
  parentCommentId?: number
  createdAt: string
  replies: Comment[]
}

export interface Attachment {
  id: number
  fileName: string
  fileUrl: string
  fileSize: number
}

// ── Video ──────────────────────────────────────────
export type VideoCategory = 'Lesson' | 'Match' | 'Highlight' | 'Tips' | 'Event'

export interface VideoList {
  id: number
  title: string
  youTubeVideoId: string
  thumbnailUrl: string
  category: VideoCategory | number   // API는 숫자(enum 값)로 보냄
  authorNickname: string
  viewCount: number
  createdAt: string
}

// ── Club ──────────────────────────────────────────
export interface ClubList {
  id: number
  name: string
  logoUrl?: string
  state: string
  city: string
  memberCount: number
  maxMembers: number
  isPublic: boolean
  createdAt: string
}

// ── Tournament ─────────────────────────────────────
export type TournamentKind = 'Internal' | 'External'
export type TournamentStatus =
  'Upcoming' | 'RegistrationOpen' | 'RegistrationClosed' | 'InProgress' | 'Completed' | 'Cancelled'

export interface TournamentListItem {
  id: number
  name: string
  kind: TournamentKind
  status: TournamentStatus
  startDate: string
  endDate: string
  registrationDeadline?: string
  venue?: string
  city?: string
  state?: string
  hostName?: string
  externalUrl?: string
  divisionCount: number
  entryCount: number
}

export interface TournamentEntry {
  id: number
  divisionId?: number
  userId: number
  userNickname: string
  partnerUserId?: number
  partnerNickname?: string
  partnerName?: string
  note?: string
  status: 'Pending' | 'Confirmed' | 'Cancelled' | 'Waitlisted'
  placement?: number
  createdAt: string
}

export interface TournamentDivision {
  id: number            // 0 = 종목 없는 참가자 묶음("기타")
  name: string
  isDoubles: boolean
  maxTeams: number
  sortOrder: number
  entries: TournamentEntry[]
}

export interface TournamentDetail extends Omit<TournamentListItem, 'divisionCount' | 'entryCount'> {
  description?: string
  entryFee: number
  organizerNickname: string
  isRegistrationOpen: boolean
  divisions: TournamentDivision[]
}

export interface SaveTournament {
  name: string
  kind: TournamentKind
  status: TournamentStatus
  startDate: string
  endDate?: string
  registrationDeadline?: string
  venue?: string
  city?: string
  state?: string
  description?: string
  entryFee: number
  hostName?: string
  externalUrl?: string
}

export interface RecentResult {
  tournamentId: number
  tournamentName: string
  kind: TournamentKind
  date: string
  items: { divisionName: string; placement: number; team: string }[]
}

export interface MemberLookup {
  id: number
  nickname: string
  city?: string
}

// ── Common ─────────────────────────────────────────
// ── 요일별 모임 (클럽목록) ──────────────────────────────
export interface ClubMeeting {
  id: number
  dayOfWeek: number        // 1=월 ... 6=토, 7=일
  name: string
  leaderName: string
  leaderTitle: string
  location?: string
  address?: string
  startTime?: string       // "08:00"
  endTime?: string
  contact?: string
  note?: string
  isActive: boolean
  sortOrder: number
}

export type SaveClubMeeting = Omit<ClubMeeting, 'id'>

// ── 사진 갤러리 ────────────────────────────────────
export type PhotoCategory = 'Event' | 'Meeting' | 'Match' | 'Etc'

export interface GalleryPhoto {
  id: number
  title: string
  imageUrl: string
  category: PhotoCategory
  takenAt?: string
  sortOrder: number
  createdAt: string
}

export interface PagedResult<T> {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

// ── Court (코트찾기) ─────────────────────────────────
export interface CourtItem {
  id: number
  name: string
  address: string
  state: string
  city: string
  latitude: number
  longitude: number
  numberOfCourts: number
  isIndoor: boolean
  isFree: boolean
  reviewCount: number
  averageRating: number
  notes?: string | null
}

export interface SaveCourt {
  name: string
  address: string
  city?: string
  state?: string
  latitude: number
  longitude: number
  numberOfCourts: number
  isIndoor: boolean
  isFree: boolean
  notes?: string
}
