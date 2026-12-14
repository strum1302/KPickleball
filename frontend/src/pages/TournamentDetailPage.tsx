import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  ArrowLeft, CalendarDays, MapPin, ExternalLink, Pencil, Trash2, Plus, X, UserPlus, Link2, DollarSign,
} from 'lucide-react'
import { tournamentsApi } from '../api'
import type { MemberLookup, TournamentDetail, TournamentDivision, TournamentEntry } from '../types'
import { useAuthStore } from '../store/authStore'
import TournamentFormModal from '../components/tournament/TournamentFormModal'
import MemberPicker from '../components/tournament/MemberPicker'
import {
  PERM, hasPerm, TOURNAMENT_KIND_LABEL, TOURNAMENT_STATUS, PLACEMENT_LABEL, formatDate, formatDateRange,
} from '../lib/membership'

const errMsg = (e: any, fallback: string) => {
  const status: number | undefined = e?.response?.status
  const msg = e?.response?.data?.message
  if (msg) return msg
  if (status === 403) return '권한이 없습니다. 로그아웃 후 다시 로그인해 주세요. (403)'
  return status ? `${fallback} (${status})` : `${fallback} (네트워크 오류)`
}
const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500'

const teamName = (e: TournamentEntry) => {
  const partner = e.partnerNickname ?? e.partnerName
  return partner ? `${e.userNickname} / ${partner}` : e.userNickname
}

// ── 참가 신청 (본인 / 운영진 대리 등록) ─────────────────
type PartnerMode = 'member' | 'name' | 'none'

function ApplyModal({ tournamentId, division, onBehalf, onClose, onDone }: {
  tournamentId: number; division: TournamentDivision; onBehalf: boolean
  onClose: () => void; onDone: () => void
}) {
  const { user } = useAuthStore()
  const [player, setPlayer] = useState<MemberLookup | null>(null)
  const [mode, setMode] = useState<PartnerMode>('member')
  const [partner, setPartner] = useState<MemberLookup | null>(null)
  const [partnerName, setPartnerName] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (onBehalf && !player) { toast.error('참가자를 선택해주세요.'); return }
    if (division.isDoubles && mode === 'member' && !partner) { toast.error('파트너를 선택하거나 다른 방법을 고르세요.'); return }
    if (division.isDoubles && mode === 'name' && !partnerName.trim()) { toast.error('파트너 이름을 입력해주세요.'); return }
    setSaving(true)
    try {
      const r = await tournamentsApi.apply(tournamentId, {
        divisionId: division.id,
        userId: onBehalf ? player!.id : undefined,
        partnerUserId: division.isDoubles && mode === 'member' ? partner?.id : undefined,
        partnerName: division.isDoubles && mode === 'name' ? partnerName.trim() : undefined,
        note: note.trim() || undefined,
      })
      toast.success(r.message)
      onDone()
      onClose()
    } catch (err) {
      toast.error(errMsg(err, '신청에 실패했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  const modeBtn = (m: PartnerMode, label: string) => (
    <button type="button" onClick={() => setMode(m)}
      className={`flex-1 py-2 rounded-lg text-xs sm:text-sm border ${mode === m
        ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-600 border-gray-300'}`}>{label}</button>
  )

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-bold">{onBehalf ? '참가자 등록' : '참가 신청'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>
        <p className="text-sm text-gray-500 mb-4">{division.name} · {division.isDoubles ? '복식' : '단식'}</p>
        <form onSubmit={submit} className="space-y-4">
          {onBehalf ? (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-1">참가자 (회원)</p>
              <MemberPicker value={player} onChange={setPlayer} />
            </div>
          ) : (
            <p className="text-sm"><span className="text-gray-500">신청자</span> <b className="ml-2">{user?.nickname}</b></p>
          )}

          {division.isDoubles && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-1">파트너</p>
              <div className="flex gap-1.5 mb-2">
                {modeBtn('member', '회원 중 선택')}
                {modeBtn('name', '비회원 이름 입력')}
                {modeBtn('none', '파트너 구함')}
              </div>
              {mode === 'member' && (
                <MemberPicker value={partner} onChange={setPartner}
                  excludeIds={[onBehalf ? player?.id ?? -1 : user?.id ?? -1]} />
              )}
              {mode === 'name' && (
                <input value={partnerName} onChange={e => setPartnerName(e.target.value)} maxLength={50}
                  placeholder="파트너 이름" className={input} />
              )}
              {mode === 'none' && (
                <p className="text-xs text-gray-500 bg-gray-50 rounded p-2">
                  파트너 없이 신청하면 "파트너 구함"으로 표시되고, 운영진이 다른 신청자와 한 팀으로 묶어 드립니다.
                </p>
              )}
            </div>
          )}

          <label className="block text-sm">
            <span className="text-gray-700 font-medium">메모 (선택)</span>
            <input value={note} onChange={e => setNote(e.target.value)} maxLength={500}
              placeholder="예) 레벨 3.5, 오전 경기 희망" className={`${input} mt-1`} />
          </label>

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">취소</button>
            <button type="submit" disabled={saving} className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
              {saving ? '처리 중...' : onBehalf ? '등록' : '신청'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── 종목 추가/수정 (운영진) ────────────────────────────
function DivisionModal({ tournamentId, initial, nextOrder, onClose, onDone }: {
  tournamentId: number; initial: TournamentDivision | null; nextOrder: number
  onClose: () => void; onDone: () => void
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? '', isDoubles: initial?.isDoubles ?? true,
    maxTeams: initial?.maxTeams ?? 0, sortOrder: initial?.sortOrder ?? nextOrder,
  })
  const [saving, setSaving] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (initial) await tournamentsApi.updateDivision(initial.id, form)
      else await tournamentsApi.addDivision(tournamentId, form)
      toast.success(initial ? '저장되었습니다.' : '종목이 추가되었습니다.')
      onDone()
      onClose()
    } catch (err) {
      toast.error(errMsg(err, '저장에 실패했습니다.'))
    } finally {
      setSaving(false)
    }
  }
  const presets = ['남자복식', '여자복식', '혼합복식', '남자단식', '여자단식']
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{initial ? '종목 수정' : '종목 추가'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          {!initial && (
            <div className="flex flex-wrap gap-1.5">
              {presets.map(p => (
                <button type="button" key={p}
                  onClick={() => setForm(f => ({ ...f, name: p, isDoubles: p.includes('복식') }))}
                  className="px-2.5 py-1 text-xs border border-gray-300 rounded-full hover:border-green-400">{p}</button>
              ))}
            </div>
          )}
          <label className="block text-sm">
            <span className="text-gray-700 font-medium">종목 이름 *</span>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required maxLength={100}
              placeholder="예) 남자복식 3.5" className={`${input} mt-1`} />
          </label>
          <div className="flex gap-2">
            {[true, false].map(d => (
              <button type="button" key={String(d)} onClick={() => setForm(f => ({ ...f, isDoubles: d }))}
                className={`flex-1 py-2 rounded-lg text-sm border ${form.isDoubles === d
                  ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-600 border-gray-300'}`}>
                {d ? '복식' : '단식'}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">정원 (팀)</span>
              <input type="number" min={0} value={form.maxTeams} onChange={e => setForm(f => ({ ...f, maxTeams: Number(e.target.value) }))} className={`${input} mt-1`} />
              <span className="text-xs text-gray-400">0 = 제한 없음, 넘으면 대기자</span>
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">표시 순서</span>
              <input type="number" value={form.sortOrder} onChange={e => setForm(f => ({ ...f, sortOrder: Number(e.target.value) }))} className={`${input} mt-1`} />
            </label>
          </div>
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

// ── 파트너 지정 (운영진) ───────────────────────────────
function PartnerModal({ entry, onClose, onDone }: { entry: TournamentEntry; onClose: () => void; onDone: () => void }) {
  const [partner, setPartner] = useState<MemberLookup | null>(null)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const save = async (data: Parameters<typeof tournamentsApi.updateEntry>[1]) => {
    setSaving(true)
    try {
      await tournamentsApi.updateEntry(entry.id, data)
      toast.success('저장되었습니다.')
      onDone()
      onClose()
    } catch (err) {
      toast.error(errMsg(err, '저장에 실패했습니다.'))
    } finally {
      setSaving(false)
    }
  }
  const hasPartner = !!(entry.partnerUserId || entry.partnerName)
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{entry.userNickname} 님 파트너</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-700">회원 중 선택</p>
          <MemberPicker value={partner} onChange={setPartner} excludeIds={[entry.userId]} />
          <button disabled={!partner || saving} onClick={() => save({ partnerUserId: partner!.id })}
            className="w-full py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-40">회원 파트너로 지정</button>
          <div className="border-t pt-3">
            <p className="text-sm font-medium text-gray-700 mb-1">또는 비회원 이름</p>
            <div className="flex gap-2">
              <input value={name} onChange={e => setName(e.target.value)} maxLength={50} className={input} placeholder="파트너 이름" />
              <button disabled={!name.trim() || saving} onClick={() => save({ partnerName: name.trim() })}
                className="px-3 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-40 whitespace-nowrap">지정</button>
            </div>
          </div>
          {hasPartner && (
            <button disabled={saving} onClick={() => save({ clearPartner: true })}
              className="w-full py-2 border border-red-300 text-red-600 rounded-lg text-sm hover:bg-red-50">파트너 해제 (파트너 구함으로)</button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── 종목별 참가자 ─────────────────────────────────────
function DivisionCard({ t, d, canManage, onChanged, onApply, onApplyFor, onEdit }: {
  t: TournamentDetail; d: TournamentDivision; canManage: boolean
  onChanged: () => void; onApply: () => void; onApplyFor: () => void; onEdit: () => void
}) {
  const { user } = useAuthStore()
  const [pairing, setPairing] = useState<number[]>([])
  const [partnerFor, setPartnerFor] = useState<TournamentEntry | null>(null)
  const isOther = d.id === 0
  const myEntry = d.entries.find(e => e.userId === user?.id || e.partnerUserId === user?.id)
  const confirmed = d.entries.filter(e => e.status !== 'Waitlisted').length
  const soloEntries = d.entries.filter(e => !e.partnerUserId && !e.partnerName)
  const showPlacement = canManage || d.entries.some(e => e.placement)

  const cancel = async (e: TournamentEntry) => {
    if (!window.confirm(`${teamName(e)} 신청을 취소할까요?`)) return
    try { await tournamentsApi.cancelEntry(e.id); toast.success('취소되었습니다.'); onChanged() }
    catch (err) { toast.error(errMsg(err, '취소에 실패했습니다.')) }
  }
  const setPlacement = async (e: TournamentEntry, p: number) => {
    try { await tournamentsApi.updateEntry(e.id, { placement: p }); onChanged() }
    catch (err) { toast.error(errMsg(err, '저장에 실패했습니다.')) }
  }
  const doPair = async () => {
    if (pairing.length !== 2) return
    try { await tournamentsApi.pair(pairing[0], pairing[1]); toast.success('한 팀으로 묶었습니다.'); setPairing([]); onChanged() }
    catch (err) { toast.error(errMsg(err, '팀 묶기에 실패했습니다.')) }
  }
  const removeDivision = async () => {
    if (!window.confirm(`'${d.name}' 종목을 삭제할까요?`)) return
    try { await tournamentsApi.deleteDivision(d.id); toast.success('삭제되었습니다.'); onChanged() }
    catch (err) { toast.error(errMsg(err, '삭제에 실패했습니다.')) }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-100">
        <h3 className="font-bold text-gray-800">{d.name}</h3>
        {!isOther && <span className="text-xs text-gray-500">{d.isDoubles ? '복식' : '단식'} · {confirmed}{d.maxTeams > 0 ? ` / ${d.maxTeams}` : ''}팀</span>}
        <div className="ml-auto flex items-center gap-1.5">
          {!isOther && t.isRegistrationOpen && !myEntry && (
            <button onClick={onApply} className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700">참가 신청</button>
          )}
          {!isOther && canManage && (
            <>
              <button onClick={onApplyFor} title="참가자 등록" className="p-1.5 text-gray-500 hover:text-green-700"><UserPlus size={16} /></button>
              <button onClick={onEdit} title="종목 수정" className="p-1.5 text-gray-500 hover:text-green-700"><Pencil size={15} /></button>
              <button onClick={removeDivision} title="종목 삭제" className="p-1.5 text-gray-500 hover:text-red-600"><Trash2 size={15} /></button>
            </>
          )}
        </div>
      </div>

      {canManage && d.isDoubles && soloEntries.length >= 2 && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2 bg-amber-50 border-b border-amber-100 text-xs text-amber-800">
          <Link2 size={14} /> 파트너 구함 {soloEntries.length}명 — 두 명을 체크한 뒤 묶으세요
          <button disabled={pairing.length !== 2} onClick={doPair}
            className="ml-auto px-2.5 py-1 bg-amber-600 text-white rounded disabled:opacity-40">팀 묶기 ({pairing.length}/2)</button>
        </div>
      )}

      {d.entries.length === 0 ? (
        <p className="px-4 py-6 text-sm text-gray-400 text-center">아직 신청한 팀이 없습니다.</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {d.entries.map((e, i) => {
              const solo = d.isDoubles && !e.partnerUserId && !e.partnerName
              const mine = e.userId === user?.id || e.partnerUserId === user?.id
              return (
                <tr key={e.id} className={`border-b border-gray-50 last:border-0 ${mine ? 'bg-green-50/60' : ''}`}>
                  <td className="pl-4 pr-2 py-2.5 w-8 text-gray-400">
                    {canManage && solo ? (
                      <input type="checkbox" checked={pairing.includes(e.id)}
                        onChange={ev => setPairing(p => ev.target.checked ? [...p, e.id].slice(-2) : p.filter(x => x !== e.id))} />
                    ) : i + 1}
                  </td>
                  <td className="py-2.5">
                    <span className="font-medium text-gray-800">{e.userNickname}</span>
                    {d.isDoubles && (
                      solo
                        ? <span className="ml-2 text-xs text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">파트너 구함</span>
                        : <span className="text-gray-700"> / {e.partnerNickname ?? e.partnerName}{e.partnerName && <span className="text-xs text-gray-400"> (비회원)</span>}</span>
                    )}
                    {e.status === 'Waitlisted' && <span className="ml-2 text-xs text-gray-600 bg-gray-200 px-1.5 py-0.5 rounded">대기</span>}
                    {e.note && <p className="text-xs text-gray-400">{e.note}</p>}
                  </td>
                  {showPlacement && (
                    <td className="py-2.5 pr-2 text-right whitespace-nowrap">
                      {canManage ? (
                        <select value={e.placement ?? 0} onChange={ev => setPlacement(e, Number(ev.target.value))}
                          className="border border-gray-200 rounded px-1.5 py-1 text-xs bg-white">
                          <option value={0}>순위 -</option>
                          <option value={1}>🥇 1위</option>
                          <option value={2}>🥈 2위</option>
                          <option value={3}>🥉 3위</option>
                        </select>
                      ) : e.placement ? <span className="text-sm font-semibold">{PLACEMENT_LABEL[e.placement]}</span> : null}
                    </td>
                  )}
                  <td className="py-2.5 pr-3 text-right whitespace-nowrap w-20">
                    {canManage && d.isDoubles && !isOther && (
                      <button onClick={() => setPartnerFor(e)} title="파트너 지정" className="p-1 text-gray-400 hover:text-green-700"><Link2 size={15} /></button>
                    )}
                    {(canManage || (mine && t.isRegistrationOpen)) && (
                      <button onClick={() => cancel(e)} title="신청 취소" className="p-1 text-gray-400 hover:text-red-600"><X size={16} /></button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {partnerFor && <PartnerModal entry={partnerFor} onClose={() => setPartnerFor(null)} onDone={onChanged} />}
    </div>
  )
}

export default function TournamentDetailPage() {
  const { id } = useParams()
  const tid = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const canManage = hasPerm(user, PERM.TournamentsManage)

  const [editing, setEditing] = useState(false)
  const [divisionModal, setDivisionModal] = useState<TournamentDivision | null | 'new'>(null)
  const [applyFor, setApplyFor] = useState<{ division: TournamentDivision; onBehalf: boolean } | null>(null)

  const { data: t, isLoading, isError } = useQuery({
    queryKey: ['tournament', tid], queryFn: () => tournamentsApi.getById(tid), enabled: !!tid,
  })
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['tournament', tid] })
    queryClient.invalidateQueries({ queryKey: ['tournaments'] })
  }

  const remove = async () => {
    if (!t || !window.confirm(`'${t.name}' 대회를 삭제할까요?\n참가 신청 내역도 함께 보이지 않게 됩니다.`)) return
    try { await tournamentsApi.delete(t.id); toast.success('삭제되었습니다.'); navigate('/tournaments') }
    catch (err) { toast.error(errMsg(err, '삭제에 실패했습니다.')) }
  }

  if (isLoading) return <div className="py-20 text-center text-gray-400">불러오는 중...</div>
  if (isError || !t) return <div className="py-20 text-center text-gray-400">대회를 찾을 수 없습니다.</div>

  const st = TOURNAMENT_STATUS[t.status]
  const realDivisions = t.divisions.filter(d => d.id !== 0)

  return (
    <div className="max-w-4xl mx-auto">
      <Link to="/tournaments" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-green-700 mb-4">
        <ArrowLeft size={16} /> 대회 목록
      </Link>

      {/* 대회 정보 */}
      <div className="bg-white border border-gray-200 rounded-lg p-5 mb-6">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${t.kind === 'Internal'
            ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}`}>
            {TOURNAMENT_KIND_LABEL[t.kind]}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${st?.color}`}>{st?.label}</span>
          {canManage && (
            <div className="ml-auto flex gap-1">
              <button onClick={() => setEditing(true)} className="flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs hover:bg-gray-50"><Pencil size={13} /> 수정</button>
              <button onClick={remove} className="flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs hover:bg-red-50"><Trash2 size={13} /> 삭제</button>
            </div>
          )}
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-3">{t.name}</h1>
        <div className="grid sm:grid-cols-2 gap-y-1.5 gap-x-6 text-sm text-gray-700">
          <p className="flex items-center gap-2"><CalendarDays size={16} className="text-gray-400" />{formatDateRange(t.startDate, t.endDate)}</p>
          {(t.venue || t.city) && (
            <p className="flex items-center gap-2"><MapPin size={16} className="text-gray-400" />{[t.venue, t.city, t.state].filter(Boolean).join(', ')}</p>
          )}
          {t.registrationDeadline && <p className="text-gray-600">신청 마감: {formatDate(t.registrationDeadline)}</p>}
          {t.entryFee > 0 && <p className="flex items-center gap-2"><DollarSign size={16} className="text-gray-400" />참가비 ${t.entryFee}</p>}
          {t.hostName && <p className="text-gray-600">주최: {t.hostName}</p>}
          {t.externalUrl && (
            <a href={t.externalUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-indigo-600 hover:underline">
              <ExternalLink size={15} /> 대회 안내 / 외부 신청 페이지
            </a>
          )}
        </div>
        {t.description && <p className="text-sm text-gray-600 whitespace-pre-wrap border-t border-gray-100 mt-4 pt-4">{t.description}</p>}
        <p className="text-xs text-gray-400 mt-3">
          {t.isRegistrationOpen ? '참가 신청을 받고 있습니다.' : '현재 참가 신청 기간이 아닙니다.'}
          {t.kind === 'External' && ' 외부 대회는 주최 측 신청과 별도로, 우리 회원 참가 현황을 기록하는 용도입니다.'}
        </p>
      </div>

      {/* 종목 */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-bold text-gray-800">종목별 참가자</h2>
        {canManage && (
          <button onClick={() => setDivisionModal('new')} className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700">
            <Plus size={15} /> 종목 추가
          </button>
        )}
      </div>

      {t.divisions.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-lg py-12 text-center text-gray-400 text-sm">
          아직 종목이 없습니다.{canManage && ' 종목 추가로 남자복식, 혼합복식 등을 만들어 주세요.'}
        </div>
      ) : (
        <div className="space-y-4">
          {t.divisions.map(d => (
            <DivisionCard key={d.id} t={t} d={d} canManage={canManage} onChanged={refresh}
              onApply={() => setApplyFor({ division: d, onBehalf: false })}
              onApplyFor={() => setApplyFor({ division: d, onBehalf: true })}
              onEdit={() => setDivisionModal(d)} />
          ))}
        </div>
      )}

      {canManage && (
        <p className="text-xs text-gray-400 mt-4">
          결과 입력: 각 팀 오른쪽의 순위(1~3위)를 고르면 바로 저장되고, 홈 화면 '지난 대회 결과'에 표시됩니다. 대회가 끝나면 상태를 '종료'로 바꿔 주세요.
        </p>
      )}

      {editing && <TournamentFormModal initial={t} onClose={() => setEditing(false)} onSaved={refresh} />}
      {divisionModal && (
        <DivisionModal tournamentId={t.id} initial={divisionModal === 'new' ? null : divisionModal}
          nextOrder={realDivisions.length + 1} onClose={() => setDivisionModal(null)} onDone={refresh} />
      )}
      {applyFor && (
        <ApplyModal tournamentId={t.id} division={applyFor.division} onBehalf={applyFor.onBehalf}
          onClose={() => setApplyFor(null)} onDone={refresh} />
      )}
    </div>
  )
}
