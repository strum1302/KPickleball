import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Play, Building2, Users, MapPin, ArrowRight, PenLine, MessageSquare } from 'lucide-react'
import { postsApi, videosApi, tournamentsApi } from '../api'
import { PLACEMENT_LABEL } from '../lib/membership'
import type { PostList } from '../types'

// 샘플 클럽소식 (나중에 DB 연동)


const galleryImages = [
  { id: 1, title: '2026 협회장배 단체전', emoji: '🏆' },
  { id: 2, title: '시카고 클럽 정기모임', emoji: '🎾' },
  { id: 3, title: 'LA 오픈 토너먼트', emoji: '🏅' },
  { id: 4, title: '뉴욕 친선 경기', emoji: '🏓' },
  { id: 5, title: '달라스 대회 시상식', emoji: '🥇' },
  { id: 6, title: '전국 피클볼 페스티벌', emoji: '🎉' },
]

// 피클볼 사진 슬라이더 (Unsplash 무료 이미지)
const bannerSlides = [
  {
    imageUrl: '/images/slide1.jpg',
    title: 'K-Pickleball',
    subtitle: '미국 한인 피클볼 커뮤니티',
    link: '/about',          // 클럽소개
  },
  {
    imageUrl: '/images/slide2.jpg',
    title: '함께하는 피클볼',
    subtitle: '전국 동호인과 함께 즐기세요',
    link: '/about',          // 클럽소개
  },
  {
    imageUrl: '/images/slide3.jpg',
    title: '2026 전국 대회',
    subtitle: '참가 신청 접수 중',
    link: '/tournaments',    // 대회/일정 (회원 전용)
  },
  {
    imageUrl: '/images/slide4.jpg',
    title: '지역 클럽 모임',
    subtitle: '가까운 클럽을 찾아보세요',
    link: '/clubs',          // 클럽목록 (회원 전용)
  },
  {
    imageUrl: '/images/slide5.jpg',
    title: '레슨 & 코칭',
    subtitle: '실력 향상을 위한 프로그램',
    link: '/videos',         // 갤러리 (회원 전용)
  },
]

// 하단 바로가기 카드 - 연한 배경 + 그라데이션 테두리
const quickLinks = [
  {
    to: '/about', title: '협회 소개', desc: 'K-Pickleball 협회를 소개합니다', Icon: Building2,
    border: 'from-green-400 via-emerald-300 to-green-100',
    bg: 'from-green-50 to-white', iconBg: 'bg-green-100', iconColor: 'text-green-700',
  },
  {
    to: '/clubs', title: '클럽 찾기', desc: '가까운 피클볼 클럽을 찾아보세요', Icon: Users,
    border: 'from-sky-400 via-blue-300 to-sky-100',
    bg: 'from-sky-50 to-white', iconBg: 'bg-sky-100', iconColor: 'text-sky-700',
  },
  {
    to: '/courts', title: '코트 찾기', desc: '전국 피클볼 코트를 지도로 확인하세요', Icon: MapPin,
    border: 'from-amber-400 via-yellow-300 to-amber-100',
    bg: 'from-amber-50 to-white', iconBg: 'bg-amber-100', iconColor: 'text-amber-700',
  },
]

export default function HomePage() {
  // 지난 대회 결과 (입상 기록이 있는 최근 대회) - 로그인 없이 조회
  const { data: recentResults = [] } = useQuery({
    queryKey: ['recentResults'],
    queryFn: () => tournamentsApi.recentResults(3),
  })
  const [currentSlide, setCurrentSlide] = useState(0)
  const [imgErrors, setImgErrors] = useState<boolean[]>([false, false, false])

  // 공지사항 DB에서 가져오기 (category: 0 = Notice)
  const { data: noticeData } = useQuery({
    queryKey: ['notices'],
    queryFn: () => postsApi.getList({ category: '0', page: 1, pageSize: 5 })
      .then(r => r.data),
  })

  // 최근 칼럼 (있을 때만 홈에 섹션 표시)
  const { data: columnData } = useQuery({
    queryKey: ['homeColumns'],
    queryFn: () => postsApi.getList({ category: 'Column', page: 1, pageSize: 3 })
      .then(r => r.data),
  })
  const columns: PostList[] = columnData?.items ?? []

  // 최근 영상 DB에서 가져오기 - 전체 분류, 최신순
  const { data: lessonVideosData } = useQuery({
    queryKey: ['recentVideos'],
    queryFn: () => videosApi.getList({ page: 1, pageSize: 5, sort: 'latest' })
      .then(r => r.data),
  })

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % bannerSlides.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  const handleImgError = (index: number) => {
    setImgErrors(prev => {
      const next = [...prev]
      next[index] = true
      return next
    })
  }

  // 공지사항 - DB 데이터 또는 샘플 데이터
  const notices = noticeData?.items?.length > 0
    ? noticeData.items.map((p: any) => ({
        id: p.id,
        title: p.title,
        date: p.createdAt?.slice(0, 10) || '',
        isNew: new Date(p.createdAt).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000,
      }))
    : [
        { id: 1, title: '2026 K-Pickleball 전국 대회 개최 안내', date: '2026-05-28', isNew: true },
        { id: 2, title: '시카고 지역 피클볼 코트 추가 오픈', date: '2026-05-20', isNew: true },
        { id: 3, title: '신규 회원 등록 안내 및 혜택', date: '2026-05-15', isNew: false },
        { id: 4, title: '5월 정기 모임 결과 보고', date: '2026-05-10', isNew: false },
        { id: 5, title: '피클볼 장비 공동구매 안내', date: '2026-05-05', isNew: false },
      ]

  // 최근 영상 - DB 데이터 또는 샘플 데이터
  const lessonVideos = lessonVideosData?.items?.length > 0
    ? lessonVideosData.items.map((v: any) => ({
        id: v.id,
        title: v.title,
        date: v.createdAt?.slice(0, 10) || '',
        author: v.authorNickname,
        views: v.viewCount,
        youTubeVideoId: v.youTubeVideoId,
        thumbnailUrl: v.thumbnailUrl,
      }))
    : [
        { id: 1, title: '키친 앞 발리 피딩 연습', date: '2026-05-27', author: '테스터', views: 150, youTubeVideoId: 'dQw4w9WgXcQ' },
        { id: 2, title: '발리 기초 마스터하기', date: '2026-05-25', author: '코치 박', views: 320, youTubeVideoId: 'dQw4w9WgXcQ' },
        { id: 3, title: '써드샷 공략법', date: '2026-05-22', author: '프로 선수', views: 450, youTubeVideoId: 'dQw4w9WgXcQ' },
        { id: 4, title: '백핸드 슬라이스 배우기', date: '2026-05-18', author: '테스터', views: 280, youTubeVideoId: 'dQw4w9WgXcQ' },
      ]

  return (
    <div className="-mx-4 -mt-8">

      {/* 사진 슬라이더 */}
      <div className="relative h-64 md:h-96 overflow-hidden bg-gray-800">
        {bannerSlides.map((slide, i) => (
          <div key={i}
            className={`absolute inset-0 transition-opacity duration-1000 ${i === currentSlide ? 'opacity-100' : 'opacity-0'}`}>

            {/* 배경 사진 */}
            {!imgErrors[i] ? (
              <img
                src={slide.imageUrl}
                alt={slide.title}
                className="w-full h-full object-cover"
                onError={() => handleImgError(i)}
              />
            ) : (
              // 사진 로드 실패 시 그라데이션 대체
              <div className="w-full h-full bg-gradient-to-r from-green-800 to-green-600" />
            )}

            {/* 어두운 오버레이 */}
            <div className="absolute inset-0 bg-black/40" />

            {/* 텍스트 */}
            <div className="absolute inset-0 flex items-center justify-center text-center text-white px-4">
              <div>
                <h2 className="text-3xl md:text-5xl font-bold mb-3 drop-shadow-lg">
                  {slide.title}
                </h2>
                <p className="text-lg md:text-2xl opacity-90 drop-shadow mb-6">
                  {slide.subtitle}
                </p>
                <Link to={slide.link}
                  className="inline-block bg-green-600 text-white px-7 py-3 rounded-full font-semibold hover:bg-green-700 transition-colors shadow-lg">
                  자세히 보기
                </Link>
              </div>
            </div>
          </div>
        ))}

        {/* 이전/다음 버튼 */}
        <button
          onClick={() => setCurrentSlide(prev => (prev - 1 + bannerSlides.length) % bannerSlides.length)}
          aria-label="이전 슬라이드"
          className="absolute left-3 md:left-5 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 bg-black/35 hover:bg-black/60 text-white rounded-full flex items-center justify-center transition-colors ring-1 ring-white/30">
          <ChevronLeft size={28} strokeWidth={2.5} />
        </button>
        <button
          onClick={() => setCurrentSlide(prev => (prev + 1) % bannerSlides.length)}
          aria-label="다음 슬라이드"
          className="absolute right-3 md:right-5 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 bg-black/35 hover:bg-black/60 text-white rounded-full flex items-center justify-center transition-colors ring-1 ring-white/30">
          <ChevronRight size={28} strokeWidth={2.5} />
        </button>

        {/* 인디케이터 */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
          {bannerSlides.map((_, i) => (
            <button key={i} onClick={() => setCurrentSlide(i)}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                i === currentSlide ? 'bg-white w-6' : 'bg-white/50'
              }`} />
          ))}
        </div>
      </div>

      {/* 메인 콘텐츠 */}
      <div className="px-4 py-8 max-w-6xl mx-auto">

        {/* 2컬럼 - 뉴스/최근 영상 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

          {/* 뉴스 및 공지 - DB 연동 */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                <span className="w-1 h-5 bg-green-600 rounded-full inline-block"></span>
                뉴스 및 공지
              </h3>
              <Link to="/board?category=0" className="text-xs text-gray-500 hover:text-green-600">더보기 +</Link>
            </div>
            <ul className="divide-y divide-gray-100">
              {notices.map((n: any) => (
                <li key={n.id}>
                  <Link to={`/board/${n.id}`}
                    className="flex items-center justify-between gap-4 px-4 h-14 hover:bg-green-50 transition-colors group">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {n.isNew && (
                        <span className="flex-shrink-0 text-xs bg-red-500 text-white px-1.5 py-0.5 rounded font-medium">NEW</span>
                      )}
                      <span className="text-sm text-gray-700 group-hover:text-green-700 truncate" title={n.title}>{n.title}</span>
                    </div>
                    <span className="text-xs text-gray-500 flex-shrink-0 tabular-nums">
                      {n.date?.slice(5)}
                    </span>
                  </Link>
                </li>
              ))}
              {/* 공지가 5개보다 적으면 빈 줄 대신 게시판 안내 (좌우 카드 높이 맞춤) */}
              {notices.length < 5 && (
                <li>
                  <Link to="/board?category=0"
                    className="flex items-center justify-center px-4 h-14 text-xs text-gray-500 hover:text-green-700 hover:bg-green-50 transition-colors">
                    지난 공지 모두 보기 →
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* 최근 영상 - videosApi 연동 */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                <span className="w-1 h-5 bg-red-600 rounded-full inline-block"></span>
                최근 영상
              </h3>
              <Link to="/videos" className="text-xs text-gray-500 hover:text-red-600">더보기 +</Link>
            </div>
            <ul className="divide-y divide-gray-100">
              {lessonVideos.map((v: any) => (
                <li key={v.id}>
                  <Link to="/videos"
                    className="flex items-center justify-between gap-4 px-4 h-14 hover:bg-red-50 transition-colors group">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* 썸네일 (없으면 재생 아이콘) */}
                      <span className="relative flex-shrink-0 w-16 h-10 rounded overflow-hidden bg-gray-200 flex items-center justify-center">
                        {(v.thumbnailUrl || v.youTubeVideoId) ? (
                          <img
                            src={v.thumbnailUrl || `https://img.youtube.com/vi/${v.youTubeVideoId}/mqdefault.jpg`}
                            alt="" loading="lazy"
                            className="w-full h-full object-cover"
                            onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} />
                        ) : null}
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="w-5 h-5 rounded-full bg-black/55 text-white flex items-center justify-center">
                            <Play size={10} fill="currentColor" className="ml-px" />
                          </span>
                        </span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-gray-700 group-hover:text-red-700 truncate" title={v.title}>{v.title}</p>
                        <p className="text-xs text-gray-500 truncate">{v.author} • 조회 {v.views}</p>
                      </div>
                    </div>
                    <span className="text-xs text-gray-500 flex-shrink-0 tabular-nums">{v.date?.slice(5)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 칼럼 - 등록된 칼럼이 있을 때만 */}
        {columns.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden mb-6">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                <span className="w-1 h-5 bg-green-600 rounded-full inline-block"></span>
                칼럼
              </h3>
              <Link to="/board?category=Column" className="text-xs text-gray-500 hover:text-green-600">더보기 +</Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">
              {columns.map(c => (
                <Link key={c.id} to={`/board/${c.id}`}
                  className="group flex flex-col rounded-lg border border-gray-100 bg-gradient-to-br from-green-50/70 to-white p-4 hover:border-green-300 hover:shadow-sm transition-all">
                  <PenLine size={18} className="text-green-600 mb-2" />
                  <p className="font-semibold text-gray-900 group-hover:text-green-700 line-clamp-2 leading-snug">{c.title}</p>
                  <div className="mt-auto pt-3 flex items-center justify-between text-xs text-gray-500">
                    <span className="font-medium text-gray-700">{c.authorNickname}</span>
                    <span className="flex items-center gap-2">
                      {c.commentCount > 0 && <span className="flex items-center gap-0.5"><MessageSquare size={11} />{c.commentCount}</span>}
                      <span className="tabular-nums">{c.createdAt?.slice(0, 10).replace(/-/g, '.')}</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 지난 대회 결과 */}
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden mb-6">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
            <h3 className="font-bold text-gray-800 flex items-center gap-2">
              <span className="w-1 h-5 bg-yellow-500 rounded-full inline-block"></span>
              지난 대회 결과
            </h3>
            <Link to="/tournaments" className="text-xs text-gray-500 hover:text-yellow-600">더보기 +</Link>
          </div>
          {recentResults.length === 0 ? (
            <p className="px-4 py-6 text-sm text-gray-400 text-center">아직 등록된 대회 결과가 없습니다.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recentResults.map(r => (
                <li key={r.tournamentId}>
                  <Link to={`/tournaments/${r.tournamentId}`}
                    className="block px-4 py-2.5 hover:bg-yellow-50 transition-colors group">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-yellow-500">🏆</span>
                        <span className="text-sm font-medium text-gray-700 group-hover:text-yellow-700">{r.tournamentName}</span>
                      </div>
                      <span className="text-xs text-gray-400">{r.date.slice(0, 10)}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 pl-6 text-xs text-gray-600">
                      {r.items.filter(i => i.placement === 1).map((i, k) => (
                        <span key={k}>{i.divisionName && <span className="text-gray-400">{i.divisionName} </span>}{PLACEMENT_LABEL[1]} {i.team}</span>
                      ))}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 갤러리 - 임시 숨김 처리 (추후 활성화 예정) */}

        {/* 하단 바로가기 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {quickLinks.map(q => (
            // 바깥: 그라데이션 테두리(1.5px) / 안쪽: 연한 배경
            <Link key={q.to} to={q.to}
              className={`group block rounded-xl p-[1.5px] bg-gradient-to-br ${q.border} shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all`}>
              <div className={`h-full rounded-[10px] p-5 bg-gradient-to-br ${q.bg} flex items-start gap-4`}>
                <span className={`flex-shrink-0 w-11 h-11 rounded-full ${q.iconBg} flex items-center justify-center`}>
                  <q.Icon size={22} className={q.iconColor} />
                </span>
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-lg text-gray-900 flex items-center gap-1">
                    {q.title}
                    <ArrowRight size={16} className={`${q.iconColor} opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all`} />
                  </h4>
                  <p className="text-sm text-gray-600 mt-0.5">{q.desc}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
