import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Navigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Search, X, Check, Ban, RotateCcw, Save, Shield, KeyRound, Copy, UserPlus } from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import api, { membersApi } from '../api'
import type { MemberListItem, CreateMemberResult } from '../types'
import { US_STATES } from '../lib/usStates'
import {
  PERM, hasPerm, POSITIONS, POSITION_LABEL, POSITION_COLOR, ROLE_LABEL,
  STATUS_LABEL, PERMISSION_LABEL, displayTitle,
} from '../lib/membership'

type Tab = 'pending' | 'members' | 'officers' | 'permissions'

const errMsg = (e: any, fallback: string) => e?.response?.data?.message || fallback
const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString('ko-KR') : '-')

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABEL[status]
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${s?.color || 'bg-gray-100 text-gray-600'}`}>
      {s?.label || status}
    </span>
  )
}

function TitleBadge({ role, position }: { role: string; position: string }) {
  const color = position !== 'None'
    ? POSITION_COLOR[position]
    : role === 'Admin' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${color}`}>
      {displayTitle(role, position)}
      {position !== 'None' && role === 'Admin' && ' · 관리자'}
    </span>
  )
}

export default function AdminPage() {
  const { user } = useAuthStore()
  const canView = hasPerm(user, PERM.MembersView)
  const canApprove = hasPerm(user, PERM.MembersApprove)
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<Tab>('pending')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  const { data: stats } = useQuery({
    queryKey: ['member-stats'], queryFn: membersApi.stats, enabled: canView,
  })
  const { data: pending = [], isLoading: pendingLoading } = useQuery({
    queryKey: ['members', 'pending'], queryFn: () => membersApi.list({ status: 'Pending' }), enabled: canView,
  })
  const { data: members = [], isLoading: membersLoading } = useQuery({
    queryKey: ['members', 'all', statusFilter, q],
    queryFn: () => membersApi.list({ status: statusFilter || undefined, q: q || undefined }),
    enabled: canView && tab === 'members',
  })
  const { data: officers = [], isLoading: officersLoading } = useQuery({
    queryKey: ['members', 'officers'], queryFn: () => membersApi.list({ officersOnly: true }),
    enabled: canView && tab === 'officers',
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['members'] })
    queryClient.invalidateQueries({ queryKey: ['member-stats'] })
    queryClient.invalidateQueries({ queryKey: ['member'] })
  }

  const approve = useMutation({
    mutationFn: (id: number) => membersApi.approve(id),
    onSuccess: (r: any) => { toast.success(r.data?.message || '승인되었습니다.'); refresh() },
    onError: (e) => toast.error(errMsg(e, '승인에 실패했습니다.')),
  })
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) => membersApi.reject(id, reason),
    onSuccess: () => { toast.success('거절 처리되었습니다.'); refresh() },
    onError: (e) => toast.error(errMsg(e, '거절에 실패했습니다.')),
  })

  if (!canView) return <Navigate to="/" replace />

  const handleReject = (m: MemberListItem) => {
    const reason = window.prompt(`${m.nickname} 님의 가입을 거절합니다.\n거절 사유 (선택, 신청자에게 메일로 전달됨):`)
    if (reason === null) return
    reject.mutate({ id: m.id, reason: reason || undefined })
  }

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'pending', label: '가입 신청', count: stats?.pending ?? pending.length },
    { key: 'members', label: '전체 회원' },
    { key: 'officers', label: '회장단·코치' },
    { key: 'permissions', label: '권한 안내' },
  ]

  return (
    <div>
      {/* 헤더 */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">회원 관리</h1>
          <p className="text-gray-500 text-sm mt-1">
            가입 신청 승인, 회원 상태·직책·권한을 관리합니다
            <span className="ml-2 text-xs text-gray-400">
              (내 직함: {displayTitle(user?.role, user?.position)})
            </span>
          </p>
        </div>
        {canApprove && (
          <button onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700">
            <UserPlus size={16} /> 회원 등록
          </button>
        )}
      </div>

      {/* 통계 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        {[
          { label: '승인 대기', value: stats?.pending, color: 'text-yellow-500' },
          { label: '정회원', value: stats?.approved, color: 'text-green-600' },
          { label: '회장단·코치', value: stats?.officers, color: 'text-amber-600' },
          { label: '활동 정지', value: stats?.suspended, color: 'text-gray-500' },
          { label: '전체', value: stats?.total, color: 'text-gray-800' },
        ].map(c => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-lg p-4 text-center">
            <p className={`text-2xl font-bold ${c.color}`}>{c.value ?? '-'}</p>
            <p className="text-xs text-gray-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      {/* 탭 */}
      <div className="flex flex-wrap gap-2 mb-4">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t.key
                ? 'bg-green-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:border-green-300'
            }`}>
            {t.label}
            {!!t.count && (
              <span className="ml-2 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* 가입 신청 */}
      {tab === 'pending' && (
        <div className="space-y-3">
          {pendingLoading ? (
            <div className="py-20 text-center text-gray-400">불러오는 중...</div>
          ) : pending.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-lg py-20 text-center text-gray-400">
              <p className="text-4xl mb-3">✅</p>
              <p>대기 중인 가입 신청이 없습니다</p>
            </div>
          ) : pending.map(m => (
            <PendingCard key={m.id} m={m} canApprove={canApprove}
              busy={approve.isPending || reject.isPending}
              onApprove={() => approve.mutate(m.id)}
              onReject={() => handleReject(m)}
              onOpen={() => setSelectedId(m.id)} />
          ))}
        </div>
      )}

      {/* 전체 회원 */}
      {tab === 'members' && (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="flex flex-wrap gap-2 p-3 border-b border-gray-100 bg-gray-50">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={q} onChange={e => setQ(e.target.value)}
                placeholder="닉네임, 이메일, 도시, 연락처 검색"
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
            </div>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white">
              <option value="">전체 상태</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <MemberTable rows={members} loading={membersLoading} onOpen={setSelectedId} />
        </div>
      )}

      {/* 회장단·코치 */}
      {tab === 'officers' && (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50 text-sm text-gray-600">
            직책은 회원을 클릭한 뒤 상세 화면에서 지정합니다. 회장·반장은 여러 명 지정할 수 있고, 수석회장은 1명이라 새로 지정하면 기존 수석회장은 회장으로 바뀝니다.
          </div>
          <MemberTable rows={officers} loading={officersLoading} onOpen={setSelectedId} />
        </div>
      )}

      {/* 권한 안내 */}
      {tab === 'permissions' && <PermissionMatrix />}

      {selectedId != null && (
        <MemberDrawer id={selectedId} onClose={() => setSelectedId(null)} onChanged={refresh} />
      )}
      {showCreate && (
        <CreateMemberModal onClose={() => setShowCreate(false)} onCreated={refresh} />
      )}
    </div>
  )
}

// ── 회원 직접 등록 ─────────────────────────────────────
function CreateMemberModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { user } = useAuthStore()
  const canRoles = hasPerm(user, PERM.MembersRoles)
  const [form, setForm] = useState({
    email: '', nickname: '', phone: '', state: 'Illinois', city: '', position: 'None', sendWelcomeEmail: true,
  })
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<CreateMemberResult | null>(null)
  const set = (k: keyof typeof form, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const r = await membersApi.create({
        email: form.email.trim(), nickname: form.nickname.trim(),
        phone: form.phone || undefined, state: form.state || undefined, city: form.city || undefined,
        position: canRoles && form.position !== 'None' ? form.position : undefined,
        sendWelcomeEmail: form.sendWelcomeEmail,
      })
      setResult(r)
      onCreated()
    } catch (err) {
      toast.error(errMsg(err, '회원 등록에 실패했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500'

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={result ? onClose : undefined}>
      <div className="bg-white rounded-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{result ? '등록 완료' : '회원 등록'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>

        {result ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-700">{result.message}</p>
            <div className="text-sm bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-1">
              <p><span className="text-gray-500 w-20 inline-block">로그인 이메일</span> <b>{result.email}</b></p>
              <p><span className="text-gray-500 w-20 inline-block">닉네임</span> {result.nickname}</p>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-xs text-amber-800 mb-2">
                임시 비밀번호 — {result.welcomeEmailSent ? '메일을 못 받는 경우' : '회원에게 직접'} 전달해 주세요.
                <b> 이 창을 닫으면 다시 볼 수 없습니다.</b> 회원은 첫 로그인 때 새 비밀번호로 바꾸게 됩니다.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-white border border-amber-200 rounded px-3 py-2 text-lg font-mono tracking-wider text-gray-900">
                  {result.tempPassword}
                </code>
                <button onClick={() => { navigator.clipboard?.writeText(result.tempPassword); toast.success('복사했습니다.') }}
                  className="p-2 border border-amber-300 rounded hover:bg-amber-100" title="복사"><Copy size={16} /></button>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setResult(null); setForm(f => ({ ...f, email: '', nickname: '', phone: '', city: '', position: 'None' })) }}
                className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">계속 등록</button>
              <button onClick={onClose} className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700">닫기</button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">이메일 * <span className="text-xs text-gray-400 font-normal">(로그인 아이디)</span></span>
              <input type="email" value={form.email} onChange={e => set('email', e.target.value)} required autoFocus className={`${input} mt-1`} />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">닉네임 (이름) *</span>
              <input value={form.nickname} onChange={e => set('nickname', e.target.value)} required minLength={2} maxLength={50} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 font-medium">연락처</span>
              <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} maxLength={30} placeholder="예) 847-555-1234" className={`${input} mt-1`} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="text-gray-700 font-medium">주(State)</span>
                <select value={form.state} onChange={e => set('state', e.target.value)} className={`${input} mt-1 bg-white`}>
                  <option value="">선택</option>
                  {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-gray-700 font-medium">도시</span>
                <input value={form.city} onChange={e => set('city', e.target.value)} maxLength={100} className={`${input} mt-1`} />
              </label>
            </div>
            {canRoles && (
              <label className="block text-sm">
                <span className="text-gray-700 font-medium">직책</span>
                <select value={form.position} onChange={e => set('position', e.target.value)} className={`${input} mt-1 bg-white`}>
                  {POSITIONS.map(p => <option key={p} value={p}>{POSITION_LABEL[p]}</option>)}
                </select>
              </label>
            )}
            <label className="flex items-start gap-2 text-sm pt-1">
              <input type="checkbox" checked={form.sendWelcomeEmail} onChange={e => set('sendWelcomeEmail', e.target.checked)} className="mt-0.5" />
              <span className="text-gray-700">
                환영 메일 보내기
                <span className="block text-xs text-gray-400">회원이 메일의 링크로 직접 비밀번호를 설정합니다 (3일간 유효)</span>
              </span>
            </label>
            <p className="text-xs text-gray-500 bg-gray-50 rounded p-2">
              등록한 회원은 승인 절차 없이 바로 <b>정회원</b>이 되며, 임시 비밀번호가 함께 발급됩니다.
            </p>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">취소</button>
              <button type="submit" disabled={saving}
                className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
                {saving ? '등록 중...' : '등록'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

// ── 가입 신청 카드 ─────────────────────────────────────
function PendingCard({ m, canApprove, busy, onApprove, onReject, onOpen }: {
  m: MemberListItem; canApprove: boolean; busy: boolean
  onApprove: () => void; onReject: () => void; onOpen: () => void
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center gap-3">
      <button onClick={onOpen} className="flex-1 text-left">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold text-gray-900">{m.nickname}</span>
          <span className="text-xs text-gray-400">{fmtDate(m.createdAt)} 신청</span>
        </div>
        <p className="text-sm text-gray-600">
          {m.email}{m.phone && ` · ${m.phone}`}{(m.city || m.state) && ` · ${[m.city, m.state].filter(Boolean).join(', ')}`}
        </p>
        <p className="text-xs text-green-700 mt-1">상세 보기 (가입 인사 확인) →</p>
      </button>
      {canApprove && (
        <div className="flex gap-2">
          <button onClick={onApprove} disabled={busy}
            className="flex items-center gap-1 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50">
            <Check size={15} /> 승인
          </button>
          <button onClick={onReject} disabled={busy}
            className="flex items-center gap-1 bg-white border border-red-300 text-red-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50">
            <X size={15} /> 거절
          </button>
        </div>
      )}
    </div>
  )
}

// ── 회원 표 ───────────────────────────────────────────
function MemberTable({ rows, loading, onOpen }: {
  rows: MemberListItem[]; loading: boolean; onOpen: (id: number) => void
}) {
  if (loading) return <div className="py-20 text-center text-gray-400">불러오는 중...</div>
  if (rows.length === 0) return <div className="py-20 text-center text-gray-400">회원이 없습니다</div>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100 text-gray-600">
            <th className="px-4 py-3 text-left font-medium">닉네임</th>
            <th className="px-4 py-3 text-left font-medium">이메일</th>
            <th className="px-4 py-3 text-left font-medium hidden md:table-cell">지역</th>
            <th className="px-4 py-3 text-center font-medium">직함</th>
            <th className="px-4 py-3 text-center font-medium">상태</th>
            <th className="px-4 py-3 text-left font-medium hidden md:table-cell">가입일</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(m => (
            <tr key={m.id} onClick={() => onOpen(m.id)}
              className="border-b border-gray-100 hover:bg-green-50 cursor-pointer">
              <td className="px-4 py-3 font-medium text-gray-800">{m.nickname}</td>
              <td className="px-4 py-3 text-gray-600">{m.email}</td>
              <td className="px-4 py-3 text-gray-600 hidden md:table-cell">{[m.city, m.state].filter(Boolean).join(', ')}</td>
              <td className="px-4 py-3 text-center"><TitleBadge role={m.role} position={m.position} /></td>
              <td className="px-4 py-3 text-center"><StatusBadge status={m.status} /></td>
              <td className="px-4 py-3 text-gray-500 hidden md:table-cell">{fmtDate(m.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── 회원 상세 (오른쪽 패널) ─────────────────────────────
function MemberDrawer({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { user } = useAuthStore()
  const canApprove = hasPerm(user, PERM.MembersApprove)
  const canRoles = hasPerm(user, PERM.MembersRoles)
  const isAdmin = user?.role === 'Admin'
  const isSelf = user?.id === id

  const { data: m, isLoading } = useQuery({ queryKey: ['member', id], queryFn: () => membersApi.get(id) })
  const [position, setPosition] = useState<string | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [memo, setMemo] = useState<string | null>(null)
  const [tempPw, setTempPw] = useState<string | null>(null)

  const issueTempPassword = async () => {
    if (!window.confirm(
      `${m?.nickname} 님의 임시 비밀번호를 발급할까요?\n\n` +
      '- 기존 비밀번호는 더 이상 쓸 수 없고, 로그인 중인 기기는 모두 로그아웃됩니다.\n' +
      '- 회원은 임시 비밀번호로 로그인한 뒤 새 비밀번호로 바꾸게 됩니다.'
    )) return
    try {
      const r = await membersApi.tempPassword(id)
      setTempPw(r.tempPassword)
      onChanged()
    } catch (e) {
      toast.error(errMsg(e, '임시 비밀번호 발급에 실패했습니다.'))
    }
  }

  const run = useMutation({
    mutationFn: (fn: () => Promise<any>) => fn(),
    onSuccess: (r: any) => { toast.success(r?.data?.message || '저장되었습니다.'); onChanged() },
    onError: (e) => toast.error(errMsg(e, '처리에 실패했습니다.')),
  })

  const pos = position ?? m?.position ?? 'None'
  const rl = role ?? m?.role ?? 'Member'
  const memoVal = memo ?? m?.adminMemo ?? ''
  const roleDirty = !!m && (pos !== m.position || rl !== m.role)

  const setStatus = (status: string, label: string) => {
    const reason = window.prompt(`${m?.nickname} 님을 '${label}' 처리합니다.\n사유 (선택, 메모에 기록됨):`)
    if (reason === null) return
    run.mutate(() => membersApi.setStatus(id, status, reason || undefined))
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="w-full max-w-md h-full bg-white shadow-xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between">
          <h2 className="font-bold text-gray-900">회원 상세</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>

        {isLoading || !m ? (
          <div className="py-20 text-center text-gray-400">불러오는 중...</div>
        ) : (
          <div className="p-5 space-y-6">
            {/* 기본 정보 */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg font-bold text-gray-900">{m.nickname}</span>
                <TitleBadge role={m.role} position={m.position} />
                <StatusBadge status={m.status} />
              </div>
              <dl className="grid grid-cols-3 gap-y-1.5 text-sm">
                <dt className="text-gray-500">이메일</dt><dd className="col-span-2 text-gray-800 break-all">{m.email}</dd>
                <dt className="text-gray-500">연락처</dt><dd className="col-span-2 text-gray-800">{m.phone || '-'}</dd>
                <dt className="text-gray-500">지역</dt><dd className="col-span-2 text-gray-800">{[m.city, m.state].filter(Boolean).join(', ') || '-'}</dd>
                <dt className="text-gray-500">가입 신청</dt><dd className="col-span-2 text-gray-800">{fmtDate(m.createdAt)}</dd>
                <dt className="text-gray-500">승인</dt>
                <dd className="col-span-2 text-gray-800">{fmtDate(m.approvedAt)}{m.approvedByNickname && ` (${m.approvedByNickname})`}</dd>
                <dt className="text-gray-500">활동</dt><dd className="col-span-2 text-gray-800">글 {m.postCount} · 댓글 {m.commentCount}</dd>
              </dl>
            </div>

            {m.joinMessage && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">가입 인사</p>
                <p className="text-sm text-gray-700 bg-gray-50 border border-gray-100 rounded-lg p-3 whitespace-pre-wrap">{m.joinMessage}</p>
              </div>
            )}

            {/* 상태 처리 */}
            {canApprove && !isSelf && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-2">상태 처리</p>
                <div className="flex flex-wrap gap-2">
                  {m.status === 'Pending' && (
                    <>
                      <button disabled={run.isPending}
                        onClick={() => run.mutate(() => membersApi.approve(id))}
                        className="flex items-center gap-1 bg-green-600 text-white px-3 py-2 rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
                        <Check size={14} /> 승인 (메일 발송)
                      </button>
                      <button disabled={run.isPending}
                        onClick={() => {
                          const reason = window.prompt('거절 사유 (선택, 신청자에게 메일로 전달됨):')
                          if (reason !== null) run.mutate(() => membersApi.reject(id, reason || undefined))
                        }}
                        className="flex items-center gap-1 border border-red-300 text-red-600 px-3 py-2 rounded-lg text-sm hover:bg-red-50 disabled:opacity-50">
                        <X size={14} /> 거절
                      </button>
                    </>
                  )}
                  {m.status === 'Approved' && (
                    <button disabled={run.isPending} onClick={() => setStatus('Suspended', '활동 정지')}
                      className="flex items-center gap-1 border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50">
                      <Ban size={14} /> 활동 정지
                    </button>
                  )}
                  {(m.status === 'Suspended' || m.status === 'Rejected') && (
                    <button disabled={run.isPending} onClick={() => setStatus('Approved', '정회원 복구')}
                      className="flex items-center gap-1 border border-green-300 text-green-700 px-3 py-2 rounded-lg text-sm hover:bg-green-50 disabled:opacity-50">
                      <RotateCcw size={14} /> 정회원으로 복구
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 직책 / 권한 */}
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">직책 · 권한</p>
              {canRoles ? (
                <div className="space-y-3">
                  <label className="block text-sm">
                    <span className="text-gray-600">직책 (회장단 / 코치)</span>
                    <select value={pos} onChange={e => setPosition(e.target.value)}
                      className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white">
                      {POSITIONS.map(p => <option key={p} value={p}>{POSITION_LABEL[p]}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm">
                    <span className="text-gray-600">사이트 권한</span>
                    <select value={rl} onChange={e => setRole(e.target.value)} disabled={!isAdmin}
                      className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white disabled:bg-gray-100">
                      <option value="Member">{ROLE_LABEL.Member}</option>
                      <option value="Admin">{ROLE_LABEL.Admin} (모든 권한)</option>
                    </select>
                    {!isAdmin && <span className="text-xs text-gray-400">관리자 지정은 관리자만 할 수 있습니다</span>}
                  </label>
                  <button disabled={!roleDirty || run.isPending}
                    onClick={() => run.mutate(() => membersApi.setRole(id, {
                      position: pos !== m.position ? pos : undefined,
                      role: rl !== m.role ? rl : undefined,
                    }))}
                    className="flex items-center gap-1 bg-green-600 text-white px-3 py-2 rounded-lg text-sm hover:bg-green-700 disabled:opacity-40">
                    <Shield size={14} /> 직책·권한 저장
                  </button>
                </div>
              ) : (
                <p className="text-sm text-gray-500">직책 지정은 회장 또는 관리자만 할 수 있습니다.</p>
              )}
              <div className="flex flex-wrap gap-1 mt-3">
                {m.permissions.length === 0
                  ? <span className="text-xs text-gray-400">일반 회원 권한 (게시글·댓글 작성)</span>
                  : m.permissions.map(p => (
                    <span key={p} className="text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded">
                      {PERMISSION_LABEL[p] || p}
                    </span>
                  ))}
              </div>
            </div>

            {/* 비밀번호 */}
            {canApprove && !isSelf && m.status === 'Approved' && (m.role !== 'Admin' || isAdmin) && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-2">비밀번호</p>
                {tempPw ? (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <p className="text-xs text-amber-800 mb-2">
                      아래 임시 비밀번호를 회원에게 직접 전달해 주세요. <b>이 창을 닫으면 다시 볼 수 없습니다.</b>
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-white border border-amber-200 rounded px-3 py-2 text-lg font-mono tracking-wider text-gray-900">
                        {tempPw}
                      </code>
                      <button onClick={() => { navigator.clipboard?.writeText(tempPw); toast.success('복사했습니다.') }}
                        className="p-2 border border-amber-300 rounded hover:bg-amber-100" title="복사"><Copy size={16} /></button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button onClick={issueTempPassword}
                      className="flex items-center gap-1 border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50">
                      <KeyRound size={14} /> 임시 비밀번호 발급
                    </button>
                    <p className="text-xs text-gray-400 mt-1">
                      비밀번호 찾기 메일을 받을 수 없는 회원용입니다. 회원은 다음 로그인 때 새 비밀번호로 바꾸게 됩니다.
                    </p>
                  </>
                )}
              </div>
            )}

            {/* 운영진 메모 */}
            {canApprove && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-2">운영진 메모 (회원에게 보이지 않음)</p>
                <textarea value={memoVal} onChange={e => setMemo(e.target.value)} rows={4} maxLength={2000}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-green-500" />
                <button disabled={memo === null || run.isPending}
                  onClick={() => run.mutate(() => membersApi.setMemo(id, memoVal))}
                  className="mt-2 flex items-center gap-1 border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-40">
                  <Save size={14} /> 메모 저장
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── 권한표 ────────────────────────────────────────────
function PermissionMatrix() {
  const { data } = useQuery({
    queryKey: ['permission-matrix'],
    queryFn: () => api.get<{ all: string[]; rows: { position: string; permissions: string[] }[] }>(
      '/admin/permission-matrix').then(r => r.data),
  })
  if (!data) return <div className="py-20 text-center text-gray-400">불러오는 중...</div>

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100 text-gray-600">
            <th className="px-4 py-3 text-left font-medium">직함</th>
            {data.all.map(p => <th key={p} className="px-3 py-3 text-center font-medium whitespace-nowrap">{PERMISSION_LABEL[p] || p}</th>)}
          </tr>
        </thead>
        <tbody>
          {data.rows.map(r => (
            <tr key={r.position} className="border-b border-gray-100">
              <td className="px-4 py-3 font-medium text-gray-800">
                {r.position === 'Admin' ? '관리자' : r.position === 'None' ? '일반 회원' : POSITION_LABEL[r.position]}
              </td>
              {data.all.map(p => (
                <td key={p} className="px-3 py-3 text-center">
                  {r.permissions.includes(p) ? <span className="text-green-600">●</span> : <span className="text-gray-300">–</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-4 py-3 text-xs text-gray-500 border-t border-gray-100">
        모든 정회원은 게시글·댓글을 작성할 수 있습니다. 직책·권한 변경은 해당 회원이 다시 로그인하거나 토큰이 갱신될 때(최대 1시간) 반영됩니다.
      </p>
    </div>
  )
}
