import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useState, useEffect, useRef } from 'react'
import { Menu, X, ChevronDown, User, Settings, LogOut } from 'lucide-react'
import { PERM, hasPerm, displayTitle, isApprovedMember } from '../../lib/membership'

export default function Layout() {
  const { isAuthenticated, user, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  // 페이지 이동 시 드롭다운 닫기
  useEffect(() => { setProfileOpen(false) }, [location.pathname])

  // 바깥 클릭 / ESC로 드롭다운 닫기
  useEffect(() => {
    if (!profileOpen) return
    const onClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setProfileOpen(false) }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [profileOpen])
  const canManage = hasPerm(user, PERM.MembersView)
  const isMember = isApprovedMember(isAuthenticated, user)
  const title = user && (user.role === 'Admin' || (user.position && user.position !== 'None'))
    ? displayTitle(user.role, user.position) : null

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  // membersOnly: 로그인한 승인 회원에게만 보이는 메뉴
  const navLinks = [
    { to: '/', label: 'HOME' },
    { to: '/about', label: '클럽소개' },
    { to: '/board', label: '게시판', membersOnly: true },
    { to: '/tournaments', label: '대회/일정', membersOnly: true },
    { to: '/clubs', label: '클럽목록', membersOnly: true },
    { to: '/videos', label: '갤러리', membersOnly: true },
    { to: '/courts', label: '코트찾기' },
  ].filter(link => !link.membersOnly || isMember)

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* 상단 정보 바 */}
      <div className="bg-gray-800 text-gray-300 text-xs py-1.5 px-4">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <span>문의: info@kpickleballs.com</span>
          <span>Chicago, Illinois, USA</span>
        </div>
      </div>

      {/* 헤더 */}
      <header className="bg-white border-b-2 border-green-600 shadow-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">

          {/* 로고 */}
        <Link to="/" className="flex items-center gap-3">
          <img src="/logo.svg" alt="K-Pickleball" className="w-12 h-14" />
          <div>
            <h1 className="text-xl font-bold text-gray-800">K-Pickleball</h1>
            <p className="hidden xl:block text-xs text-gray-500">Korean Pickleball Association of America</p>
          </div>
        </Link>

          {/* 데스크탑 네비게이션 */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1">
            {navLinks.map(link => (
              <Link key={link.to} to={link.to}
                className={`px-2 xl:px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors rounded ${
                  isActive(link.to)
                    ? 'text-green-600 border-b-2 border-green-600'
                    : 'text-gray-700 hover:text-green-600 hover:bg-green-50'
                }`}>
                {link.label}
              </Link>
            ))}
          </nav>

          {/* 로그인/회원가입 */}
          <div className="hidden lg:flex items-center gap-2 whitespace-nowrap">
            {isAuthenticated ? (
            <div className="relative" ref={profileRef}>
              <button onClick={() => setProfileOpen(o => !o)}
                aria-haspopup="menu" aria-expanded={profileOpen}
                className={`flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-full border transition-colors ${
                  profileOpen ? 'border-green-600 bg-green-50' : 'border-gray-200 hover:border-green-600 hover:bg-green-50'
                }`}>
                <span className="w-7 h-7 rounded-full bg-green-100 text-green-800 text-sm font-bold flex items-center justify-center">
                  {user?.nickname?.charAt(0) || '?'}
                </span>
                <span className="text-sm text-gray-800 font-medium">{user?.nickname}</span>
                {title && <span className="text-xs text-green-800 bg-green-100 px-1.5 py-0.5 rounded">{title}</span>}
                <ChevronDown size={16} className={`text-gray-500 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
              </button>

              {profileOpen && (
                <div role="menu"
                  className="absolute right-0 mt-2 w-48 bg-white rounded-lg border border-gray-200 shadow-lg py-1 z-50">
                  <Link to="/profile" role="menuitem"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-green-700">
                    <User size={16} /> 내 프로필
                  </Link>
                  {canManage && (
                    <Link to="/admin" role="menuitem"
                      className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-green-700">
                      <Settings size={16} /> 회원관리
                    </Link>
                  )}
                  <div className="my-1 border-t border-gray-100"></div>
                  <button onClick={handleLogout} role="menuitem"
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:bg-red-50 hover:text-red-600">
                    <LogOut size={16} /> 로그아웃
                  </button>
                </div>
              )}
            </div>
             ) : (
              <>
                <Link to="/login"
                  className="text-sm text-gray-600 hover:text-green-600 font-medium px-3 py-1.5">
                  로그인
                </Link>
                <Link to="/register"
                  className="bg-green-600 text-white text-sm px-4 py-1.5 rounded hover:bg-green-700 transition-colors font-medium">
                  회원가입
                </Link>
              </>
            )}
          </div>

          {/* 모바일 메뉴 버튼 */}
          <button className="lg:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* 모바일 메뉴 */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-gray-100 bg-white">
            <div className="px-4 py-3 space-y-1">
              {navLinks.map(link => (
                <Link key={link.to} to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block py-2 px-3 rounded text-sm font-medium ${
                    isActive(link.to)
                      ? 'text-green-600 bg-green-50'
                      : 'text-gray-700 hover:text-green-600 hover:bg-green-50'
                  }`}>
                  {link.label}
                </Link>
              ))}
              <div className="flex gap-2 pt-2 border-t border-gray-100">
                {isAuthenticated ? (
                  <>
                    <Link to="/profile" onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 text-center py-2 text-gray-700 border border-gray-200 rounded text-sm">
                      내 프로필
                    </Link>
                    {canManage && (
                      <Link to="/admin" onClick={() => setMobileMenuOpen(false)}
                        className="flex-1 text-center py-2 text-green-800 bg-green-50 rounded text-sm">
                        회원관리
                      </Link>
                    )}
                    <button onClick={handleLogout}
                      className="flex-1 text-center py-2 text-red-500 text-sm">
                      로그아웃
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 text-center py-2 border border-gray-300 rounded text-sm">
                      로그인
                    </Link>
                    <Link to="/register" onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 text-center py-2 bg-green-600 text-white rounded text-sm">
                      회원가입
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* 페이지 콘텐츠 */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>

      {/* 푸터 */}
      <footer className="bg-gray-800 text-gray-400 mt-auto">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div>
              <h4 className="text-white font-bold mb-3">K-Pickleball</h4>
              <p className="text-sm">Korean Pickleball Association of America</p>
              <p className="text-sm mt-1">미국 한인 피클볼 커뮤니티</p>
            </div>
            <div>
              <h4 className="text-white font-bold mb-3">바로가기</h4>
              <ul className="space-y-1 text-sm">
                <li><Link to="/about" className="hover:text-white">클럽소개</Link></li>
                {isMember && (
                  <>
                    <li><Link to="/board" className="hover:text-white">게시판</Link></li>
                    <li><Link to="/tournaments" className="hover:text-white">대회정보</Link></li>
                    <li><Link to="/clubs" className="hover:text-white">클럽목록</Link></li>
                    <li><Link to="/videos" className="hover:text-white">갤러리</Link></li>
                  </>
                )}
                <li><Link to="/courts" className="hover:text-white">코트찾기</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-bold mb-3">연락처</h4>
              <p className="text-sm">Email: info@kpickleballs.com</p>
              <p className="text-sm mt-1">Chicago, Illinois, USA</p>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-4 text-center text-sm">
            © 2026 K-Pickleball. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}
