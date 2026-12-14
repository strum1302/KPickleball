import { useState } from 'react'
import toast from 'react-hot-toast'
import { X } from 'lucide-react'
import { tournamentsApi } from '../../api'
import type { SaveTournament, TournamentDetail } from '../../types'
import { TOURNAMENT_KIND_LABEL, TOURNAMENT_STATUS } from '../../lib/membership'
import { US_STATES } from '../../lib/usStates'

const errMsg = (e: any, fallback: string) => e?.response?.data?.message || fallback
const ymd = (d?: string) => (d ? d.slice(0, 10) : '')

/** 대회 등록/수정 (운영진) */
export default function TournamentFormModal({ initial, onClose, onSaved }: {
  initial?: TournamentDetail | null
  onClose: () => void
  onSaved: (id: number) => void
}) {
  const [form, setForm] = useState<SaveTournament>(initial ? {
    name: initial.name, kind: initial.kind, status: initial.status,
    startDate: ymd(initial.startDate), endDate: ymd(initial.endDate),
    registrationDeadline: ymd(initial.registrationDeadline),
    venue: initial.venue ?? '', city: initial.city ?? '', state: initial.state ?? '',
    description: initial.description ?? '', entryFee: initial.entryFee,
    hostName: initial.hostName ?? '', externalUrl: initial.externalUrl ?? '',
  } : {
    name: '', kind: 'Internal', status: 'RegistrationOpen',
    startDate: '', endDate: '', registrationDeadline: '',
    venue: '', city: '', state: 'Illinois', description: '', entryFee: 0, hostName: '', externalUrl: '',
  })
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof SaveTournament>(k: K, v: SaveTournament[K]) => setForm(f => ({ ...f, [k]: v }))
  const external = form.kind === 'External'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const data: SaveTournament = {
      ...form,
      endDate: form.endDate || undefined,
      registrationDeadline: form.registrationDeadline || undefined,
      entryFee: Number(form.entryFee) || 0,
    }
    try {
      if (initial) {
        await tournamentsApi.update(initial.id, data)
        toast.success('저장되었습니다.')
        onSaved(initial.id)
      } else {
        const r = await tournamentsApi.create(data)
        toast.success(r.message)
        onSaved(r.id)
      }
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
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{initial ? '대회 수정' : '대회 등록'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['Internal', 'External'] as const).map(k => (
              <button type="button" key={k} onClick={() => set('kind', k)}
                className={`py-2 rounded-lg text-sm font-medium border ${form.kind === k
                  ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-600 border-gray-300'}`}>
                {TOURNAMENT_KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">대회 이름 *</span>
            <input value={form.name} onChange={e => set('name', e.target.value)} required maxLength={200} className={`${input} mt-1`}
              placeholder={external ? '예) 2027 Illinois State Open' : '예) 2027 봄 클럽 친선 대회'} />
          </label>
          {external && (
            <>
              <label className="block text-sm">
                <span className="text-gray-700 font-medium">주최</span>
                <input value={form.hostName ?? ''} onChange={e => set('hostName', e.target.value)} maxLength={200}
                  placeholder="예) USA Pickleball" className={`${input} mt-1`} />
              </label>
              <label className="block text-sm">
                <span className="text-gray-700 font-medium">대회 안내/신청 링크</span>
                <input value={form.externalUrl ?? ''} onChange={e => set('externalUrl', e.target.value)} maxLength={500}
                  placeholder="https://pickleballtournaments.com/..." className={`${input} mt-1`} />
              </label>
            </>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">시작일 *</span>
              <input type="date" value={form.startDate} onChange={e => set('startDate', e.target.value)} required className={`${input} mt-1`} />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">종료일</span>
              <input type="date" value={form.endDate ?? ''} min={form.startDate} onChange={e => set('endDate', e.target.value)} className={`${input} mt-1`} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">신청 마감일</span>
              <input type="date" value={form.registrationDeadline ?? ''} onChange={e => set('registrationDeadline', e.target.value)} className={`${input} mt-1`} />
              <span className="text-xs text-gray-400">비우면 시작일까지</span>
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">상태</span>
              <select value={form.status} onChange={e => set('status', e.target.value as SaveTournament['status'])} className={`${input} mt-1 bg-white`}>
                {Object.entries(TOURNAMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">장소</span>
            <input value={form.venue ?? ''} onChange={e => set('venue', e.target.value)} maxLength={200}
              placeholder="예) Tamarack Trails Park" className={`${input} mt-1`} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">도시</span>
              <input value={form.city ?? ''} onChange={e => set('city', e.target.value)} maxLength={100} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">주(State)</span>
              <select value={form.state ?? ''} onChange={e => set('state', e.target.value)} className={`${input} mt-1 bg-white`}>
                <option value="">선택</option>
                {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">참가비 ($, 안내용)</span>
            <input type="number" min={0} step="0.01" value={form.entryFee} onChange={e => set('entryFee', Number(e.target.value))} className={`${input} mt-1`} />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">설명</span>
            <textarea value={form.description ?? ''} onChange={e => set('description', e.target.value)} rows={4}
              placeholder="경기 방식, 준비물, 시상 내역 등" className={`${input} mt-1 resize-none`} />
          </label>
          {!initial && (
            <p className="text-xs text-gray-500 bg-gray-50 rounded p-2">저장한 뒤 대회 화면에서 종목(예: 남자복식, 혼합복식)을 추가하세요.</p>
          )}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">취소</button>
            <button type="submit" disabled={saving} className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
              {saving ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
