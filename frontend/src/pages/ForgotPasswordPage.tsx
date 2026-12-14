import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { authApi } from '../api'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await authApi.forgotPassword(email.trim())
      setSent(data.message)
    } catch (err: any) {
      toast.error(err.response?.data?.message || '요청에 실패했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 w-full max-w-sm p-8">
        <div className="text-center mb-6">
          <img src="/logo-full.svg" alt="K-Pickleball" className="w-20 h-24 mx-auto mb-2" />
          <h1 className="text-xl font-bold text-gray-900">비밀번호 찾기</h1>
          <p className="text-gray-500 text-sm mt-1">가입한 이메일로 재설정 링크를 보내드립니다</p>
        </div>

        {sent ? (
          <div className="text-center">
            <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center text-2xl mx-auto mb-4">✉️</div>
            <p className="text-sm text-gray-700 leading-relaxed">{sent}</p>
            <p className="text-xs text-gray-500 mt-3">링크는 1시간 동안 한 번만 사용할 수 있습니다.</p>
            <Link to="/login"
              className="block w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 text-sm mt-6">
              로그인으로 돌아가기
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">이메일</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus
                placeholder="your@email.com"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 text-sm">
              {loading ? '보내는 중...' : '재설정 링크 받기'}
            </button>
            <p className="text-center text-sm text-gray-500">
              <Link to="/login" className="text-green-600 hover:underline">로그인으로 돌아가기</Link>
            </p>
            <p className="text-xs text-gray-400 text-center leading-relaxed">
              메일을 받을 수 없는 경우 운영진에게 임시 비밀번호 발급을 요청하세요.
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
