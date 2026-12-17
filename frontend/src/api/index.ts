import axios from 'axios'
import { useAuthStore } from '../store/authStore'
import type { TournamentListItem, TournamentDetail, SaveTournament, RecentResult, MemberLookup, Profile, RegisterResult, CreateMemberResult, MemberListItem, MemberDetail, MemberStats, GalleryPhoto, PagedResult, ClubMeeting, SaveClubMeeting, CourtItem, SaveCourt } from '../types'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

// Request 인터셉터 - JWT 자동 첨부
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Response 인터셉터 - 토큰 만료 시 자동 갱신
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    // 로그인/가입 요청의 401은 '승인 대기' 등 안내 메시지이므로 토큰 갱신을 시도하지 않음
    const isAuthCall = typeof original?.url === 'string' && original.url.startsWith('/auth/')
    const refreshToken = useAuthStore.getState().refreshToken

    if (error.response?.status === 401 && !original._retry && !isAuthCall && refreshToken) {
      original._retry = true
      try {
        const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh`, { refreshToken })
        // 직책/권한이 바뀌었을 수 있으므로 사용자 정보도 갱신
        if (data.user) useAuthStore.getState().setAuth(data.user, data.accessToken, data.refreshToken)
        else useAuthStore.getState().setTokens(data.accessToken, data.refreshToken)
        original.headers.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch {
        useAuthStore.getState().logout()
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// ── Auth API ──────────────────────────────────────
export const authApi = {
  register: (data: {
    email: string; password: string; nickname: string
    state?: string; city?: string; phone?: string; joinMessage?: string
  }) => api.post<RegisterResult>('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  googleLogin: (idToken: string) =>
    api.post('/auth/google', { idToken }),
  me: () => api.get('/auth/me'),

  // 비밀번호 찾기 / 재설정
  forgotPassword: (email: string) =>
    api.post<{ message: string }>('/auth/forgot-password', { email }),
  resetPassword: (data: { email: string; token: string; newPassword: string }) =>
    api.post<{ message: string }>('/auth/reset-password', data),

  // 내 정보 / 비밀번호 변경
  getProfile: () => api.get<Profile>('/auth/profile').then(r => r.data),
  updateProfile: (data: { nickname: string; phone?: string; state?: string; city?: string }) =>
    api.put<Profile>('/auth/profile', data).then(r => r.data),
  changePassword: (data: { currentPassword?: string; newPassword: string }) =>
    api.put('/auth/password', data),   // 새 토큰(accessToken, refreshToken, user) 반환
}

// ── Posts API ─────────────────────────────────────
export const postsApi = {
  getList: (params?: { category?: string; page?: number; pageSize?: number }) =>
    api.get('/posts', { params }),
  getById: (id: number) => api.get(`/posts/${id}`),
create: (data: { title: string; content: string; category: number }) =>
    api.post('/posts', data),
  update: (id: number, data: { title: string; content: string }) =>
    api.put(`/posts/${id}`, data),
  delete: (id: number) => api.delete(`/posts/${id}`),
  like: (id: number) => api.post(`/posts/${id}/like`),
  togglePin: (id: number) => api.put(`/posts/${id}/pin`),
  createComment: (postId: number, data: { content: string; parentCommentId?: number }) =>
    api.post(`/posts/${postId}/comments`, data),
  deleteComment: (postId: number, commentId: number) =>
    api.delete(`/posts/${postId}/comments/${commentId}`),
}

// ── Videos API ────────────────────────────────────
// src/api/index.ts (또는 어디든 videosApi가 정의된 곳)

export const videosApi = {
  getList: (params?: { category?: string; page?: number; pageSize?: number; sort?: string }) =>
    api.get('/videos', { params }),
  getById: (id: number) => api.get(`/videos/${id}`),
  reorder: (ids: number[]) => api.put('/videos/order', { ids }),
  create: (data: {
    title: string; 
    description?: string;  // optional
    youTubeVideoId: string; 
    thumbnailUrl?: string;  // optional
    category: number  // ✅ string → number로 변경!
  }) => api.post('/videos', data),
  delete: (id: number) => api.delete(`/videos/${id}`),
}
// ── Clubs API ─────────────────────────────────────
export const clubsApi = {
  getList: (params?: { state?: string; page?: number; pageSize?: number }) =>
    api.get('/clubs', { params }),
  getById: (id: number) => api.get(`/clubs/${id}`),
  create: (data: {
    name: string; description: string; state: string
    city: string; maxMembers: number; isPublic: boolean
  }) => api.post('/clubs', data),
  join: (id: number) => api.post(`/clubs/${id}/join`),
  leave: (id: number) => api.delete(`/clubs/${id}/leave`),
  approveMember: (clubId: number, userId: number) =>
    api.put(`/clubs/${clubId}/members/${userId}/approve`),
}

// ── Tournaments API ───────────────────────────────
export const tournamentsApi = {
  // 조회
  getList: (params?: { kind?: string; when?: 'upcoming' | 'past' | 'all' }) =>
    api.get<TournamentListItem[]>('/tournaments', { params }).then(r => r.data),
  getById: (id: number) => api.get<TournamentDetail>(`/tournaments/${id}`).then(r => r.data),
  recentResults: (take = 5) =>
    api.get<RecentResult[]>('/tournaments/results/recent', { params: { take } }).then(r => r.data),
  lookupMembers: (q: string) =>
    api.get<MemberLookup[]>('/tournaments/members', { params: { q } }).then(r => r.data),

  // 대회 (운영진)
  create: (data: SaveTournament) => api.post<{ id: number; message: string }>('/tournaments', data).then(r => r.data),
  update: (id: number, data: SaveTournament) => api.put(`/tournaments/${id}`, data),
  delete: (id: number) => api.delete(`/tournaments/${id}`),

  // 종목 (운영진)
  addDivision: (id: number, data: { name: string; isDoubles: boolean; maxTeams: number; sortOrder: number }) =>
    api.post(`/tournaments/${id}/divisions`, data),
  updateDivision: (divisionId: number, data: { name: string; isDoubles: boolean; maxTeams: number; sortOrder: number }) =>
    api.put(`/tournaments/divisions/${divisionId}`, data),
  deleteDivision: (divisionId: number) => api.delete(`/tournaments/divisions/${divisionId}`),

  // 참가 신청
  apply: (id: number, data: { divisionId: number; userId?: number; partnerUserId?: number; partnerName?: string; note?: string }) =>
    api.post<{ id: number; message: string }>(`/tournaments/${id}/entries`, data).then(r => r.data),
  cancelEntry: (entryId: number) => api.delete(`/tournaments/entries/${entryId}`),
  updateEntry: (entryId: number, data: { partnerUserId?: number; partnerName?: string; clearPartner?: boolean; note?: string; placement?: number }) =>
    api.put(`/tournaments/entries/${entryId}`, { clearPartner: false, ...data }),
  pair: (entryIdA: number, entryIdB: number) => api.post('/tournaments/entries/pair', { entryIdA, entryIdB }),
}

// ── Courts API ────────────────────────────────────
export const courtsApi = {
  getAll: (params?: { state?: string }) => api.get<CourtItem[]>('/courts', { params }).then(r => r.data),
  create: (data: SaveCourt) => api.post<{ id: number }>('/courts', data).then(r => r.data),
  update: (id: number, data: SaveCourt) => api.put(`/courts/${id}`, data).then(() => ({ id })),
  remove: (id: number) => api.delete(`/courts/${id}`),
  getById: (id: number) => api.get(`/courts/${id}`),
  addReview: (courtId: number, data: { rating: number; comment?: string }) =>
    api.post(`/courts/${courtId}/reviews`, data),
}

// ── 요일별 모임 (클럽목록) API ─────────────────────────
export const meetingsApi = {
  getList: (includeInactive = false) =>
    api.get<ClubMeeting[]>('/meetings', { params: { includeInactive } }).then(r => r.data),
  create: (data: SaveClubMeeting) => api.post<ClubMeeting>('/meetings', data),
  update: (id: number, data: SaveClubMeeting) => api.put<ClubMeeting>(`/meetings/${id}`, data),
  delete: (id: number) => api.delete(`/meetings/${id}`),
}

// ── 사진 갤러리 API ───────────────────────────────────
export const photosApi = {
  getList: (params?: { category?: string; sort?: string; page?: number; pageSize?: number }) =>
    api.get<PagedResult<GalleryPhoto>>('/photos', { params }).then(r => r.data),
  upload: (form: FormData) =>
    api.post('/photos', form, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id: number, data: { title?: string; category?: string; takenAt?: string }) =>
    api.put(`/photos/${id}`, data),
  delete: (id: number) => api.delete(`/photos/${id}`),
  reorder: (ids: number[]) => api.put('/photos/order', { ids }),
}

// ── 회원 관리 API (운영진) ─────────────────────────────
export const membersApi = {
  stats: () => api.get<MemberStats>('/admin/stats').then(r => r.data),
  list: (params?: { status?: string; q?: string; officersOnly?: boolean }) =>
    api.get<MemberListItem[]>('/admin/members', { params }).then(r => r.data),
  get: (id: number) => api.get<MemberDetail>(`/admin/members/${id}`).then(r => r.data),
  approve: (id: number) => api.put(`/admin/approve/${id}`),
  reject: (id: number, reason?: string) => api.put(`/admin/reject/${id}`, { reason }),
  setStatus: (id: number, status: string, reason?: string) =>
    api.put(`/admin/members/${id}/status`, { status, reason }),
  setRole: (id: number, data: { role?: string; position?: string }) =>
    api.put(`/admin/members/${id}/role`, data),
  setMemo: (id: number, memo: string) => api.put(`/admin/members/${id}/memo`, { memo }),
  create: (data: {
    email: string; nickname: string; phone?: string; state?: string; city?: string
    position?: string; sendWelcomeEmail: boolean
  }) => api.post<CreateMemberResult>('/admin/members', data).then(r => r.data),
  tempPassword: (id: number) =>
    api.post<{ tempPassword: string; message: string }>(`/admin/members/${id}/temp-password`).then(r => r.data),
  executives: () =>
    api.get<{ nickname: string; position: string; state?: string; city?: string; profileImageUrl?: string }[]>(
      '/members/executives').then(r => r.data),
}

export default api
