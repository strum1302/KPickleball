import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { KeyRound, UserRound, AlertTriangle } from 'lucide-react'
import { authApi } from '../api'
import PasswordInput from '../components/common/PasswordInput'
import { useAuthStore } from '../store/authStore'
import { US_STATES } from '../lib/usStates'
import { displayTitle, STATUS_LABEL } from '../lib/membership'

const errMsg = (e: any, fallback: string) => e?.response?.data?.message || fallback
const input = 'w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500'

export default function ProfilePage() {
  const { user, setAuth, accessToken, refreshToken } = useAuthStore()
  const queryClient = useQueryClient()

  const { data: profile, isLoading } = useQuery({ queryKey: ['profile'], queryFn: authApi.getProfile })

  // ── 내 정보 ──
  const [info, setInfo] = useState({ nickname: '', phone: '', state: '', city: '' })
  const [savingInfo, setSavingInfo] = useState(false)
  useEffect(() => {
    if (profile) setInfo({
      nickname: profile.nickname, phone: profile.phone ?? '',
      state: profile.state ?? '', city: profile.city ?? '',
    })
  }, [profile])

  const saveInfo = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingInfo(true)
    try {
      const updated = await authApi.updateProfile({
        nickname: info.nickname, phone: info.phone || undefined,
        state: info.state || undefined, city: info.city || undefined,
      })
      queryClient.setQueryData(['profile'], updated)
      // 화면 상단 닉네임 등도 바로 반영
      if (user && accessToken && refreshToken)
        setAuth({ ...user, nickname: updated.nickname, state: updated.state, city: updated.city }, accessToken, refreshToken)
      toast.success('내 정보가 저장되었습니다.')
    } catch (err) {
      toast.error(errMsg(err, '저장에 실패했습니다.'))
    } finally {
      setSavingInfo(false)
    }
  }

  // ── 비밀번호 변경 ──
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [savingPw, setSavingPw] = useState(false)
  const needsCurrent = profile?.hasPassword ?? true
  const mustChange = profile?.mustChangePassword || user?.mustChangePassword

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw.next.length < 6) { toast.error('새 비밀번호는 6자 이상이어야 합니다.'); return }
    if (pw.next !== pw.confirm) { toast.error('새 비밀번호가 서로 다릅니다.'); return }
    setSavingPw(true)
    try {
      const { data } = await authApi.changePassword({
        currentPassword: needsCurrent ? pw.current : undefined, newPassword: pw.next,
      })
      setAuth(data.user, data.accessToken, data.refreshToken)   // 새 토큰 (다른 기기는 로그아웃됨)
      setPw({ current: '', next: '', confirm: '' })
      queryClient.invalidateQueries({ queryKey: ['profile'] })
      toast.success('비밀번호가 변경되었습니다.')
    } catch (err) {
      toast.error(errMsg(err, '비밀번호 변경에 실패했습니다.'))
    } finally {
      setSavingPw(false)
    }
  }

  if (isLoading || !profile) return <div className="py-20 text-center text-gray-400">불러오는 중...</div>

  const status = STATUS_LABEL[profile.memberStatus]

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">내 정보</h1>

      {mustChange && (
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-4 mb-6">
          <AlertTriangle size={20} className="shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold">임시 비밀번호로 로그인했습니다.</p>
            <p>아래에서 본인만 아는 새 비밀번호로 변경해 주세요.</p>
          </div>
        </div>
      )}

      {/* 계정 요약 */}
      <div className="bg-white border border-gray-200 rounded-lg p-5 mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <div><span className="text-gray-500">이메일</span> <span className="ml-2 font-medium text-gray-800">{profile.email}</span></div>
        <div><span className="text-gray-500">직함</span> <span className="ml-2 font-medium text-gray-800">{displayTitle(profile.role, profile.position)}</span></div>
        <div>
          <span className="text-gray-500">상태</span>
          <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${status?.color ?? 'bg-gray-100 text-gray-600'}`}>{status?.label ?? profile.memberStatus}</span>
        </div>
        <div><span className="text-gray-500">가입일</span> <span className="ml-2 text-gray-800">{new Date(profile.createdAt).toLocaleDateString('ko-KR')}</span></div>
      </div>

      {/* 내 정보 수정 */}
      <form onSubmit={saveInfo} className="bg-white border border-gray-200 rounded-lg p-5 mb-6 space-y-4">
        <h2 className="flex items-center gap-2 font-bold text-gray-800"><UserRound size={18} /> 기본 정보</h2>
        <label className="block text-sm">
          <span className="text-gray-700 font-medium">닉네임</span>
          <input value={info.nickname} onChange={e => setInfo(f => ({ ...f, nickname: e.target.value }))}
            required minLength={2} maxLength={50} className={`${input} mt-1`} />
        </label>
        <label className="block text-sm">
          <span className="text-gray-700 font-medium">연락처</span>
          <input type="tel" value={info.phone} onChange={e => setInfo(f => ({ ...f, phone: e.target.value }))}
            maxLength={30} placeholder="예) 847-555-1234" className={`${input} mt-1`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">주(State)</span>
            <select value={info.state} onChange={e => setInfo(f => ({ ...f, state: e.target.value }))} className={`${input} mt-1 bg-white`}>
              <option value="">선택</option>
              {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">도시</span>
            <input value={info.city} onChange={e => setInfo(f => ({ ...f, city: e.target.value }))}
              maxLength={100} className={`${input} mt-1`} />
          </label>
        </div>
        <button type="submit" disabled={savingInfo}
          className="bg-green-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50">
          {savingInfo ? '저장 중...' : '정보 저장'}
        </button>
      </form>

      {/* 비밀번호 변경 */}
      <form onSubmit={savePassword}
        className={`bg-white border rounded-lg p-5 space-y-4 ${mustChange ? 'border-amber-300 ring-1 ring-amber-200' : 'border-gray-200'}`}>
        <h2 className="flex items-center gap-2 font-bold text-gray-800"><KeyRound size={18} /> 비밀번호 변경</h2>
        {needsCurrent ? (
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">{mustChange ? '임시 비밀번호' : '현재 비밀번호'}</span>
            <div className="mt-1">
              <PasswordInput value={pw.current} onChange={e => setPw(f => ({ ...f, current: e.target.value }))}
                required autoComplete="current-password" className={input} />
            </div>
          </label>
        ) : (
          <p className="text-sm text-gray-500">Google로 가입한 계정입니다. 이메일 로그인용 비밀번호를 새로 만들 수 있습니다.</p>
        )}
        <label className="block text-sm">
          <span className="text-gray-700 font-medium">새 비밀번호 (6자 이상)</span>
          <div className="mt-1">
            <PasswordInput value={pw.next} onChange={e => setPw(f => ({ ...f, next: e.target.value }))}
              required minLength={6} autoComplete="new-password" className={input} />
          </div>
        </label>
        <label className="block text-sm">
          <span className="text-gray-700 font-medium">새 비밀번호 확인</span>
          <div className="mt-1">
            <PasswordInput value={pw.confirm} onChange={e => setPw(f => ({ ...f, confirm: e.target.value }))}
              required minLength={6} autoComplete="new-password" className={input} />
          </div>
          {pw.confirm && pw.next !== pw.confirm && <span className="text-xs text-red-500">새 비밀번호가 서로 다릅니다.</span>}
        </label>
        <button type="submit" disabled={savingPw}
          className="bg-green-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50">
          {savingPw ? '변경 중...' : '비밀번호 변경'}
        </button>
        <p className="text-xs text-gray-400">비밀번호를 바꾸면 다른 기기에서는 로그아웃됩니다.</p>
      </form>
    </div>
  )
}
