import type { User } from '../types'

// ── 권한 키 (백엔드 Domain/Authorization/Permissions.cs 와 동일) ──
export const PERM = {
  MembersView: 'members.view',
  MembersApprove: 'members.approve',
  MembersRoles: 'members.roles',
  NoticeWrite: 'notice.write',
  PostModerate: 'post.moderate',
  LessonUpload: 'lesson.upload',
  GalleryManage: 'gallery.manage',
  ClubsManage: 'clubs.manage',
} as const
export type Permission = typeof PERM[keyof typeof PERM]

export const PERMISSION_LABEL: Record<string, string> = {
  'members.view': '회원 조회',
  'members.approve': '가입 승인·정지',
  'members.roles': '직책 지정',
  'notice.write': '공지 작성',
  'post.moderate': '게시글 관리',
  'lesson.upload': '레슨 영상 등록',
  'gallery.manage': '갤러리 관리',
  'clubs.manage': '모임 관리',
}

// ── 요일 ──
export const DAY_NAMES: Record<number, string> = {
  1: '월요일', 2: '화요일', 3: '수요일', 4: '목요일', 5: '금요일', 6: '토요일', 7: '일요일',
}

/** "08:00" → "오전 8:00" */
export function formatTime(t?: string): string {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  if (Number.isNaN(h)) return t
  const ampm = h < 12 ? '오전' : '오후'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${ampm} ${h12}:${String(m ?? 0).padStart(2, '0')}`
}

export function formatTimeRange(start?: string, end?: string): string {
  if (!start && !end) return ''
  if (start && end) return `${formatTime(start)} ~ ${formatTime(end)}`
  return formatTime(start || end)
}

// ── 역할/직책/상태 라벨 ──
export const ROLE_LABEL: Record<string, string> = {
  Member: '일반',
  Admin: '관리자',
}

export const POSITIONS = [
  'None', 'ChiefPresident', 'President', 'VicePresident', 'Secretary', 'Auditor', 'HeadCoach', 'Coach', 'GroupLeader',
] as const
export type Position = typeof POSITIONS[number]

export const POSITION_LABEL: Record<string, string> = {
  None: '없음',
  ChiefPresident: '수석회장',
  President: '회장',
  VicePresident: '부회장',
  Secretary: '총무',
  Auditor: '감사',
  HeadCoach: '수석코치',
  Coach: '코치',
  GroupLeader: '반장',
}

export const POSITION_COLOR: Record<string, string> = {
  ChiefPresident: 'bg-red-100 text-red-800',
  President: 'bg-amber-100 text-amber-800',
  VicePresident: 'bg-orange-100 text-orange-700',
  Secretary: 'bg-sky-100 text-sky-700',
  Auditor: 'bg-slate-100 text-slate-700',
  HeadCoach: 'bg-emerald-100 text-emerald-800',
  Coach: 'bg-green-100 text-green-700',
  GroupLeader: 'bg-teal-100 text-teal-700',
}

export const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  Pending:   { label: '승인 대기', color: 'bg-yellow-100 text-yellow-700' },
  Approved:  { label: '정회원',   color: 'bg-green-100 text-green-700' },
  Rejected:  { label: '거절',     color: 'bg-red-100 text-red-700' },
  Suspended: { label: '활동 정지', color: 'bg-gray-200 text-gray-700' },
}

/** 로그인한 승인 회원인지 (회원 전용 메뉴/페이지 노출 기준) */
export function isApprovedMember(isAuthenticated: boolean, user: User | null | undefined): boolean {
  if (!isAuthenticated || !user) return false
  // 예전 로그인 정보에는 memberStatus가 없음 → 로그인 자체가 승인 회원만 가능하므로 허용
  return !user.memberStatus || user.memberStatus === 'Approved'
}

/** 로그인 사용자의 권한 확인. 예전 로그인 정보(permissions 없음)는 Admin이면 전체 허용 */
export function hasPerm(user: User | null | undefined, perm: Permission): boolean {
  if (!user) return false
  if (user.role === 'Admin') return true
  return user.permissions?.includes(perm) ?? false
}

/** 화면 표시용 직함: 직책 우선, 없으면 관리자/일반 */
export function displayTitle(role?: string, position?: string): string {
  if (position && position !== 'None') return POSITION_LABEL[position] ?? position
  return ROLE_LABEL[role ?? 'Member'] ?? '일반'
}
