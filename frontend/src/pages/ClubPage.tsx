import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { MapPin, Clock, Plus, Pencil, Trash2, X, Phone } from 'lucide-react'
import { meetingsApi } from '../api'
import type { ClubMeeting, SaveClubMeeting } from '../types'
import { useAuthStore } from '../store/authStore'
import { PERM, hasPerm, DAY_NAMES, formatTimeRange } from '../lib/membership'
import PageBanner from '../components/common/PageBanner'

const errMsg = (e: any, fallback: string) => {
  const status: number | undefined = e?.response?.status
  const msg = e?.response?.data?.message
  if (msg) return msg
  if (status === 403) return '권한이 없습니다. 로그아웃 후 다시 로그인해 주세요. (403)'
  return status ? `${fallback} (${status})` : `${fallback} (네트워크 오류)`
}

const mapUrl = (m: ClubMeeting) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.address || m.location || '')}`

const EMPTY: SaveClubMeeting = {
  dayOfWeek: 1, name: '', leaderName: '', leaderTitle: '회장',
  location: '', address: '', startTime: '', endTime: '', contact: '', note: '',
  isActive: true, sortOrder: 0,
}

// ── 등록/수정 모달 ─────────────────────────────────────
function MeetingModal({ initial, onClose, onSaved }: {
  initial: ClubMeeting | null; onClose: () => void; onSaved: () => void
}) {
  const [form, setForm] = useState<SaveClubMeeting>(initial ? { ...EMPTY, ...initial } : EMPTY)
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof SaveClubMeeting>(k: K, v: SaveClubMeeting[K]) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (initial) await meetingsApi.update(initial.id, form)
      else await meetingsApi.create(form)
      toast.success(initial ? '수정되었습니다.' : '등록되었습니다.')
      onSaved()
      onClose()
    } catch (err) {
      toast.error(errMsg(err, '저장에 실패했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500'

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{initial ? '모임 수정' : '모임 추가'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">요일 *</span>
              <select value={form.dayOfWeek} onChange={e => set('dayOfWeek', Number(e.target.value))} className={`${input} mt-1 bg-white`}>
                {Object.entries(DAY_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">모임 이름</span>
              <input value={form.name} onChange={e => set('name', e.target.value)} maxLength={100}
                placeholder={`${DAY_NAMES[form.dayOfWeek]} 모임`} className={`${input} mt-1`} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">담당 이름 *</span>
              <input value={form.leaderName} onChange={e => set('leaderName', e.target.value)} required maxLength={50} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">직책</span>
              <input value={form.leaderTitle} onChange={e => set('leaderTitle', e.target.value)} maxLength={30}
                list="leader-titles" className={`${input} mt-1`} />
              <datalist id="leader-titles"><option value="회장" /><option value="반장" /><option value="총무" /></datalist>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">장소</span>
            <input value={form.location ?? ''} onChange={e => set('location', e.target.value)} maxLength={200}
              placeholder="예) Tamarack Trails Park" className={`${input} mt-1`} />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">주소 (지도 연결용)</span>
            <input value={form.address ?? ''} onChange={e => set('address', e.target.value)} maxLength={300}
              placeholder="예) 1950 E Kensington Rd, Mt Prospect, IL 60056" className={`${input} mt-1`} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">시작 시간</span>
              <input type="time" value={form.startTime ?? ''} onChange={e => set('startTime', e.target.value)} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">종료 시간</span>
              <input type="time" value={form.endTime ?? ''} onChange={e => set('endTime', e.target.value)} className={`${input} mt-1`} />
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">연락처</span>
            <input value={form.contact ?? ''} onChange={e => set('contact', e.target.value)} maxLength={100}
              placeholder="예) 847-555-1234" className={`${input} mt-1`} />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">비고</span>
            <textarea value={form.note ?? ''} onChange={e => set('note', e.target.value)} maxLength={500} rows={2}
              placeholder="예) 우천 시 실내 코트, 초보 환영" className={`${input} mt-1 resize-none`} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={e => set('isActive', e.target.checked)} />
            <span className="text-gray-700">운영 중 (끄면 클럽소개·목록에서 숨김)</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">취소</button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
              {saving ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── 클럽목록 (요일별 모임) ──────────────────────────────
export default function ClubPage() {
  const { user } = useAuthStore()
  const canManage = hasPerm(user, PERM.ClubsManage)
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<ClubMeeting | null | 'new'>(null)

  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ['meetings', canManage],
    queryFn: () => meetingsApi.getList(canManage),   // 운영진은 쉬는 모임도 보임
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['meetings'] })

  const handleDelete = async (m: ClubMeeting) => {
    if (!window.confirm(`${DAY_NAMES[m.dayOfWeek]} '${m.name}'을(를) 삭제할까요?`)) return
    try {
      await meetingsApi.delete(m.id)
      toast.success('삭제되었습니다.')
      refresh()
    } catch (e) {
      toast.error(errMsg(e, '삭제에 실패했습니다.'))
    }
  }

  return (
    <div>
      <PageBanner
        tone="teal"
        eyebrow="Club Meetings"
        title="클럽목록"
        photoIndex={3}
        imageUrl="/images/banners/banner-clubs.jpg"
        imagePosition="center 26%"
        imageFlip
        subtitle="요일별 정기 모임 안내"
        actions={canManage && (
          <button onClick={() => setEditing('new')}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 shadow-sm">
            <Plus size={16} /> 모임 추가
          </button>
        )}
      />

      {isLoading ? (
        <div className="py-20 text-center text-gray-400">불러오는 중...</div>
      ) : meetings.length === 0 ? (
        <div className="py-20 text-center text-gray-400">등록된 모임이 없습니다.</div>
      ) : (
        <>
          {/* 데스크탑: 표 */}
          <div className="hidden md:block bg-white border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-green-600 text-white">
                  <th className="px-4 py-3 text-left font-medium w-24">요일</th>
                  <th className="px-4 py-3 text-left font-medium">담당</th>
                  <th className="px-4 py-3 text-left font-medium">장소</th>
                  <th className="px-4 py-3 text-left font-medium">시간</th>
                  <th className="px-4 py-3 text-left font-medium">연락처 / 비고</th>
                  {canManage && <th className="px-4 py-3 text-center font-medium w-24">관리</th>}
                </tr>
              </thead>
              <tbody>
                {meetings.map((m, i) => (
                  <tr key={m.id} className={`border-b border-gray-100 ${i % 2 ? 'bg-gray-50' : 'bg-white'} ${m.isActive ? '' : 'opacity-50'}`}>
                    <td className="px-4 py-3">
                      <span className="inline-block text-xs font-bold text-white bg-green-600 px-2.5 py-1 rounded-full">
                        {DAY_NAMES[m.dayOfWeek]}
                      </span>
                      {!m.isActive && <span className="block text-xs text-gray-500 mt-1">쉬는 중</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-gray-800">{m.leaderName}</span>
                      <span className="ml-1.5 text-xs text-green-700">{m.leaderTitle}</span>
                      {m.name && <p className="text-xs text-gray-400 mt-0.5">{m.name}</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {m.location || m.address ? (
                        <a href={mapUrl(m)} target="_blank" rel="noreferrer" className="hover:text-green-700 hover:underline">
                          {m.location || m.address}
                          {m.location && m.address && <span className="block text-xs text-gray-400">{m.address}</span>}
                        </a>
                      ) : <span className="text-gray-300">-</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                      {formatTimeRange(m.startTime, m.endTime) || <span className="text-gray-300">-</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {m.contact && <p>{m.contact}</p>}
                      {m.note && <p className="text-xs text-gray-500 whitespace-pre-wrap">{m.note}</p>}
                      {!m.contact && !m.note && <span className="text-gray-300">-</span>}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <button onClick={() => setEditing(m)} className="p-1.5 text-gray-500 hover:text-green-700" title="수정"><Pencil size={15} /></button>
                        <button onClick={() => handleDelete(m)} className="p-1.5 text-gray-500 hover:text-red-600" title="삭제"><Trash2 size={15} /></button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 모바일: 카드 */}
          <div className="md:hidden space-y-3">
            {meetings.map(m => (
              <div key={m.id} className={`bg-white border border-gray-200 rounded-lg p-4 ${m.isActive ? '' : 'opacity-50'}`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white bg-green-600 px-2.5 py-1 rounded-full">{DAY_NAMES[m.dayOfWeek]}</span>
                    <span className="font-semibold text-gray-800">{m.leaderName}</span>
                    <span className="text-xs text-green-700">{m.leaderTitle}</span>
                  </div>
                  {canManage && (
                    <div>
                      <button onClick={() => setEditing(m)} className="p-1.5 text-gray-500"><Pencil size={15} /></button>
                      <button onClick={() => handleDelete(m)} className="p-1.5 text-gray-500"><Trash2 size={15} /></button>
                    </div>
                  )}
                </div>
                <div className="space-y-1 text-sm text-gray-600">
                  {(m.location || m.address) && (
                    <a href={mapUrl(m)} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 hover:text-green-700">
                      <MapPin size={14} className="mt-0.5 shrink-0" />{m.location || m.address}
                    </a>
                  )}
                  {(m.startTime || m.endTime) && (
                    <p className="flex items-center gap-1.5"><Clock size={14} />{formatTimeRange(m.startTime, m.endTime)}</p>
                  )}
                  {m.contact && <p className="flex items-center gap-1.5"><Phone size={14} />{m.contact}</p>}
                  {m.note && <p className="text-xs text-gray-500 whitespace-pre-wrap">{m.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {canManage && (
        <p className="text-xs text-gray-400 mt-4">
          여기서 수정한 담당자는 클럽소개 페이지의 임원진과 모임 안내에도 함께 반영됩니다.
        </p>
      )}

      {editing && (
        <MeetingModal initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)} onSaved={refresh} />
      )}
    </div>
  )
}
