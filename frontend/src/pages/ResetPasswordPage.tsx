import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { authApi } from '../api'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''
  const token = params.get('token') ?? ''
  const navigate = useNavigate()

  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  const invalidLink = !email || !token

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw.length < 6) { toast.error('비밀번호는 6자 이상이어야 합니다.'); return }
    if (pw !== pw2) { toast.error('비밀번호가 서로 다릅니다.'); return }
    setLoading(true)
    try {
      const { data } = await authApi.resetPassword({ email, token, newPassword: pw })
      toast.success(data.message)
      navigate('/login', { replace: true })
    } catch (err: any) {
      toast.error(err.response?.data?.message || '비밀번호 변경에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const input = 'w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent'

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 w-full max-w-sm p-8">
        <div className="text-center mb-6">
          <img src="/logo-full.svg" alt="K-Pickleball" className="w-20 h-24 mx-auto mb-2" />
          <h1 className="text-xl font-bold text-gray-900">새 비밀번호 설정</h1>
          {!invalidLink && <p className="text-gray-500 text-sm mt-1">{email}</p>}
        </div>

        {invalidLink ? (
          <div className="text-center">
            <p className="text-sm text-gray-700">재설정 링크가 올바르지 않습니다. 메일의 버튼을 다시 눌러주세요.</p>
            <Link to="/forgot-password"
              className="block w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 text-sm mt-6">
              비밀번호 찾기 다시 하기
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">새 비밀번호 (6자 이상)</label>
              <input type={show ? 'text' : 'password'} value={pw} onChange={e => setPw(e.target.value)}
                required minLength={6} autoFocus autoComplete="new-password" className={input} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">새 비밀번호 확인</label>
              <input type={show ? 'text' : 'password'} value={pw2} onChange={e => setPw2(e.target.value)}
                required minLength={6} autoComplete="new-password" className={input} />
              {pw2 && pw !== pw2 && <p className="text-xs text-red-500 mt-1">비밀번호가 서로 다릅니다.</p>}
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> 비밀번호 보기
            </label>
            <button type="submit" disabled={loading}
              className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 text-sm">
              {loading ? '변경 중...' : '비밀번호 변경'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
