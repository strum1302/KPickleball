import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi } from '../api'
import type { RegisterResult } from '../types'
import toast from 'react-hot-toast'

const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut',
  'Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa',
  'Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan',
  'Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada',
  'New Hampshire','New Jersey','New Mexico','New York','North Carolina',
  'North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island',
  'South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont',
  'Virginia','Washington','West Virginia','Wisconsin','Wyoming'
]

export default function RegisterPage() {
  const [form, setForm] = useState({
    email: '', password: '', confirmPassword: '',
    nickname: '', state: '', city: '', phone: '', joinMessage: '',
  })
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [done, setDone] = useState<RegisterResult | null>(null)
  const navigate = useNavigate()

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password !== form.confirmPassword) {
      toast.error('비밀번호가 일치하지 않습니다.')
      return
    }
    if (form.password.length < 6) {
      toast.error('비밀번호는 6자 이상이어야 합니다.')
      return
    }
    setLoading(true)
    try {
      const { data } = await authApi.register({
        email: form.email,
        password: form.password,
        nickname: form.nickname,
        state: form.state,
        city: form.city,
        phone: form.phone || undefined,
        joinMessage: form.joinMessage || undefined,
      })
      // 승인 전에는 로그인되지 않음 → 신청 완료 화면 표시
      setDone(data)
    } catch (err: any) {
      toast.error(err.response?.data?.message || '회원가입에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 w-full max-w-sm p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">✉️</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">가입 신청 완료</h1>
          <p className="text-sm text-gray-600 leading-relaxed">
            <b>{done.nickname}</b>님의 가입 신청이 접수되었습니다.<br />
            운영진 승인 후 <b>{done.email}</b>로<br />안내 메일을 보내드립니다.
          </p>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-xs text-yellow-800 mt-5 text-left">
            승인 전에는 로그인할 수 없습니다. 메일이 보이지 않으면 스팸함도 확인해 주세요.
          </div>
          <button onClick={() => navigate('/')}
            className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 text-sm mt-6">
            홈으로
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 w-full max-w-sm p-8">

        {/* 로고 */}
        <div className="text-center mb-8">
          <img src="/logo-full.svg" alt="K-Pickleball" className="w-24 h-28 mx-auto mb-2" />
          <h1 className="text-2xl font-bold text-gray-900">회원가입</h1>
          <p className="text-gray-500 text-sm mt-1">가입 신청 후 운영진 승인을 거쳐 이용할 수 있습니다</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              이메일 <span className="text-red-500">*</span>
            </label>
            <input type="email" name="email" value={form.email}
              onChange={handleChange} required placeholder="your@email.com"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              닉네임 <span className="text-red-500">*</span>
            </label>
            <input type="text" name="nickname" value={form.nickname}
              onChange={handleChange} required placeholder="사용할 닉네임 (2~20자)"
              minLength={2} maxLength={20}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              비밀번호 <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} name="password"
                value={form.password} onChange={handleChange} required
                placeholder="6자 이상 입력"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent pr-16" />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600">
                {showPassword ? '숨기기' : '보기'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              비밀번호 확인 <span className="text-red-500">*</span>
            </label>
            <input type="password" name="confirmPassword" value={form.confirmPassword}
              onChange={handleChange} required placeholder="비밀번호 재입력"
              className={`w-full px-4 py-3 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent ${
                form.confirmPassword && form.password !== form.confirmPassword
                  ? 'border-red-400 bg-red-50' : 'border-gray-300'
              }`} />
            {form.confirmPassword && form.password !== form.confirmPassword && (
              <p className="text-xs text-red-500 mt-1">비밀번호가 일치하지 않습니다.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">주 (State)</label>
              <select name="state" value={form.state} onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white">
                <option value="">선택</option>
                {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">도시 (City)</label>
              <input type="text" name="city" value={form.city}
                onChange={handleChange} placeholder="예) Chicago"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">연락처</label>
            <input type="tel" name="phone" value={form.phone}
              onChange={handleChange} placeholder="예) 847-555-1234" maxLength={30}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">가입 인사 / 자기소개</label>
            <textarea name="joinMessage" value={form.joinMessage}
              onChange={handleChange} rows={3} maxLength={1000}
              placeholder="피클볼 경력, 소속 클럽, 가입 동기 등을 적어주시면 승인에 도움이 됩니다."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none" />
          </div>

          <button type="submit" disabled={loading}
            className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 transition-colors text-sm mt-2">
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                </svg>
                신청 중...
              </span>
            ) : '가입 신청'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          이미 계정이 있으신가요?{' '}
          <Link to="/login" className="text-green-600 hover:underline font-medium">로그인</Link>
        </p>
        <p className="text-center mt-3">
          <Link to="/" className="text-xs text-gray-400 hover:text-gray-600">← 홈으로 돌아가기</Link>
        </p>
      </div>
    </div>
  )
}