import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { meetingsApi } from '../api'
import { useAuthStore } from '../store/authStore'
import { DAY_NAMES, formatTime, formatTimeRange, isApprovedMember } from '../lib/membership'

// 임원진 기본값 (DB를 불러오지 못했을 때만 사용) - 실제 데이터는 클럽목록(요일별 모임)에서 관리
const fallbackExecutives: { day: string; name: string; role: string; time?: string }[] = [
  { day: '월요일', name: '변문수', role: '회장' },
  { day: '화요일', name: '이미자', role: '반장' },
  { day: '수요일', name: '김준영', role: '회장' },
  { day: '목요일', name: '윤동회', role: '회장' },
  { day: '금요일', name: '김준영', role: '회장' },
  { day: '토요일', name: '신미영', role: '반장' },
]

function SectionTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <h2 className="text-xl font-bold text-gray-900 mb-5 flex items-baseline gap-2">
      <span className="w-1 h-6 bg-green-600 rounded-full inline-block self-center"></span>
      {children}
      {sub && <span className="text-sm font-normal text-gray-600 ml-1">{sub}</span>}
    </h2>
  )
}

export default function AboutPage() {
  const { isAuthenticated, user } = useAuthStore()
  const isMember = isApprovedMember(isAuthenticated, user)

  const { data: meetings } = useQuery({
    queryKey: ['meetings', false],
    queryFn: () => meetingsApi.getList(false),
  })

  const executives = meetings?.length
    ? meetings.map(m => ({
        day: DAY_NAMES[m.dayOfWeek],
        name: m.leaderName,
        role: m.leaderTitle,
        time: formatTime(m.startTime),
      }))
    : fallbackExecutives

  return (
    <div>
      {/* 페이지 헤더 배너 */}
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-r from-green-700 via-green-600 to-emerald-500 text-white px-6 py-8 sm:px-10 sm:py-10 mb-8">
        {/* 코트 라인 장식 */}
        <div aria-hidden className="hidden sm:block absolute inset-y-0 right-0 w-1/2 opacity-15 pointer-events-none">
          <div className="absolute inset-4 border-2 border-white rounded"></div>
          <div className="absolute top-4 bottom-4 left-1/2 border-l-2 border-white"></div>
          <div className="absolute left-4 right-4 top-1/2 border-t-2 border-white"></div>
        </div>
        <p className="relative text-xs sm:text-sm font-semibold tracking-wider text-green-100 uppercase">About K-Pickleball</p>
        <h1 className="relative text-3xl sm:text-4xl font-bold mt-2">클럽소개</h1>
        <p className="relative text-green-50 mt-2 sm:text-lg">시카고 일원 한인들의 건강과 친목을 위한 피클볼 커뮤니티</p>
      </section>

      {/* 코치 소개 */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 sm:p-8 mb-6">
        <SectionTitle>코치 소개</SectionTitle>

        <div className="flex flex-col md:flex-row gap-6 md:gap-10 items-center md:items-start">
          {/* 사진 */}
          <div className="w-56 sm:w-64 md:w-72 shrink-0">
            <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
              <img src="/images/founder-portrait.jpg" alt="창립자 우성직 회장"
                className="w-full h-full object-cover" />
            </div>
          </div>

          {/* 프로필 */}
          <div className="flex-1 max-w-2xl">
            <div className="flex flex-wrap gap-1.5 justify-center md:justify-start">
              <span className="text-xs font-semibold text-green-800 bg-green-100 px-2.5 py-1 rounded-full">창립자</span>
              <span className="text-xs font-semibold text-green-800 bg-green-100 px-2.5 py-1 rounded-full">회장</span>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mt-3 text-center md:text-left">우성직</h3>
            <p className="text-sm text-gray-600 mt-1 text-center md:text-left">전 시카고 한인 테니스 협회장</p>

            <p className="text-lg font-semibold text-gray-900 leading-relaxed mt-5">
              K-Pickleball (Korean Pickleball Association of America)은 시카고 일원 한인들의 건강 증진을 위해
              설립된 피클볼 커뮤니티입니다.
            </p>
            <div className="text-gray-700 leading-relaxed mt-3 space-y-3">
              <p>
                전 시카고 한인 테니스 협회장을 역임하신 <strong className="text-gray-900">우성직</strong> 회장이
                창립하여, 한인 피클볼의 대중화와 동호인 간 친목 도모를 위해 꾸준히 힘쓰고 있습니다.
              </p>
              <p>
                앞으로도 더 많은 한인 동호인들이 피클볼을 통해 건강을 챙기고 서로 교류할 수 있는
                장을 만들어가는 것을 목표로 하고 있습니다.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 임원진 */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 sm:p-8 mb-6">
        <SectionTitle sub="요일별 모임 담당">임원진</SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {executives.map((exec, i) => (
            <div key={i} className="text-center px-3 py-5 bg-gray-50 rounded-xl border border-gray-100">
              <p className="inline-block text-xs font-bold text-white bg-green-600 px-3 py-1 rounded-full">
                {exec.day}
              </p>
              <div className="w-14 h-14 rounded-full bg-green-100 ring-2 ring-green-600/20 text-green-800 text-xl font-bold flex items-center justify-center mx-auto mt-4 mb-2">
                {exec.name?.charAt(0) || '?'}
              </div>
              <p className="font-bold text-gray-900">{exec.name}</p>
              <p className="text-xs text-gray-600 font-medium mt-0.5">{exec.role}</p>
              {exec.time && <p className="text-xs text-green-700 mt-2">{exec.time}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* 요일별 모임 안내 */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 sm:p-8 mb-6">
        <div className="flex items-start justify-between">
          <SectionTitle>요일별 모임 안내</SectionTitle>
          {isMember && (
            <Link to="/clubs" className="text-xs text-gray-600 hover:text-green-700 mt-1.5">클럽목록 보기 +</Link>
          )}
        </div>
        {!meetings?.length ? (
          <p className="text-sm text-gray-500 py-6 text-center">모임 정보를 불러오는 중입니다.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-100">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-green-600 text-white">
                  <th className="px-4 py-2 text-left">요일</th>
                  <th className="px-4 py-2 text-left">담당</th>
                  <th className="px-4 py-2 text-left">장소</th>
                  <th className="px-4 py-2 text-left">시간</th>
                </tr>
              </thead>
              <tbody>
                {meetings.map((m, i) => (
                  <tr key={m.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">{DAY_NAMES[m.dayOfWeek]}</td>
                    <td className="px-4 py-2.5 text-gray-800 whitespace-nowrap">
                      {m.leaderName} <span className="text-xs text-green-700">{m.leaderTitle}</span>
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">{m.location || m.address || '-'}</td>
                    <td className="px-4 py-2.5 text-gray-700 whitespace-nowrap">{formatTimeRange(m.startTime, m.endTime) || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 회원가입 안내 (비로그인 방문자에게만) */}
      {!isAuthenticated && (
        <section className="bg-green-600 text-white rounded-xl p-8 text-center">
          <h3 className="text-xl font-bold mb-2">K-Pickleball과 함께 하세요!</h3>
          <p className="text-green-50 mb-5">전국의 한인 피클볼 동호인들과 함께 즐거운 피클볼 라이프를 만들어가세요.</p>
          <Link to="/register"
            className="inline-block bg-white text-green-700 font-bold px-8 py-3 rounded-full hover:bg-green-50 transition-colors">
            회원 가입하기
          </Link>
        </section>
      )}
    </div>
  )
}
