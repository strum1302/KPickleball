import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plus, MapPin, CalendarDays, Users, ExternalLink } from 'lucide-react'
import { tournamentsApi } from '../api'
import { useAuthStore } from '../store/authStore'
import TournamentFormModal from '../components/tournament/TournamentFormModal'
import PageBanner from '../components/common/PageBanner'
import {
  PERM, hasPerm, TOURNAMENT_KIND_LABEL, TOURNAMENT_STATUS, formatDateRange, formatDate,
} from '../lib/membership'

type When = 'upcoming' | 'past'

export default function TournamentPage() {
  const { user } = useAuthStore()
  const canManage = hasPerm(user, PERM.TournamentsManage)
  const navigate = useNavigate()
  const [when, setWhen] = useState<When>('upcoming')
  const [kind, setKind] = useState<'' | 'Internal' | 'External'>('')
  const [showForm, setShowForm] = useState(false)

  const { data: list = [], isLoading } = useQuery({
    queryKey: ['tournaments', when, kind],
    queryFn: () => tournamentsApi.getList({ when, kind: kind || undefined }),
  })

  const tab = (active: boolean) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${active
      ? 'bg-green-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-green-300'}`
  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-sm transition-colors ${active
      ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'}`

  return (
    <div>
      <PageBanner
        tone="amber"
        eyebrow="Tournaments & Schedule"
        title="대회/일정"
        photoIndex={2}
        imageUrl="/images/banners/banner-tournaments.jpg"
        imagePosition="center 24%"
        imageFlip
        subtitle="내부·외부 대회 일정, 참가 신청과 결과"
        actions={canManage && (
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 shadow-sm">
            <Plus size={16} /> 대회 등록
          </button>
        )}
      />

      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button onClick={() => setWhen('upcoming')} className={tab(when === 'upcoming')}>예정 대회</button>
        <button onClick={() => setWhen('past')} className={tab(when === 'past')}>지난 대회 · 결과</button>
        <div className="flex gap-1.5 ml-auto">
          <button onClick={() => setKind('')} className={chip(kind === '')}>전체</button>
          <button onClick={() => setKind('Internal')} className={chip(kind === 'Internal')}>내부</button>
          <button onClick={() => setKind('External')} className={chip(kind === 'External')}>외부</button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-20 text-center text-gray-400">불러오는 중...</div>
      ) : list.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-lg py-20 text-center text-gray-400">
          {when === 'upcoming' ? '예정된 대회가 없습니다.' : '지난 대회가 없습니다.'}
          {canManage && when === 'upcoming' && (
            <p className="text-sm mt-2">오른쪽 위 <b>대회 등록</b>으로 새 대회를 만들어 보세요.</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {list.map(t => {
            const st = TOURNAMENT_STATUS[t.status]
            return (
              <Link key={t.id} to={`/tournaments/${t.id}`}
                className="block bg-white border border-gray-200 rounded-lg p-4 hover:border-green-400 hover:shadow-sm transition">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${t.kind === 'Internal'
                    ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}`}>
                    {TOURNAMENT_KIND_LABEL[t.kind]}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${st?.color}`}>{st?.label}</span>
                  {t.hostName && <span className="text-xs text-gray-400">주최: {t.hostName}</span>}
                </div>
                <h2 className="text-lg font-bold text-gray-900 mb-2">{t.name}</h2>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
                  <span className="flex items-center gap-1.5"><CalendarDays size={15} />{formatDateRange(t.startDate, t.endDate)}</span>
                  {(t.venue || t.city) && (
                    <span className="flex items-center gap-1.5"><MapPin size={15} />{[t.venue, t.city, t.state].filter(Boolean).join(', ')}</span>
                  )}
                  <span className="flex items-center gap-1.5"><Users size={15} />{t.entryCount}팀 · 종목 {t.divisionCount}개</span>
                  {t.registrationDeadline && t.status === 'RegistrationOpen' && (
                    <span className="text-red-600">신청 마감 {formatDate(t.registrationDeadline)}</span>
                  )}
                  {t.externalUrl && (
                    <span className="flex items-center gap-1 text-indigo-600" onClick={e => { e.preventDefault(); window.open(t.externalUrl, '_blank', 'noopener') }}>
                      <ExternalLink size={14} /> 대회 안내
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {showForm && (
        <TournamentFormModal onClose={() => setShowForm(false)} onSaved={id => navigate(`/tournaments/${id}`)} />
      )}
    </div>
  )
}
