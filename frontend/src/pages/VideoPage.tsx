import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { videosApi, photosApi } from '../api'
import type { VideoCategory, VideoList, GalleryPhoto, PhotoCategory } from '../types'
import {
  Play, Plus, Eye, ChevronLeft, ChevronRight, X, ArrowUp, ArrowDown,
  ListOrdered, Trash2, Pencil, Upload,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { PERM, hasPerm } from '../lib/membership'
import toast from 'react-hot-toast'
import { formatDistanceToNow } from 'date-fns'
import PageBanner from '../components/common/PageBanner'

// ── 영상 분류 ─────────────────────────────────────────
const CATEGORIES: { value: VideoCategory | ''; label: string }[] = [
  { value: '', label: '전체' },
  { value: 'Lesson', label: '레슨' },
  { value: 'Match', label: '경기' },
  { value: 'Highlight', label: '하이라이트' },
  { value: 'Tips', label: '팁/전략' },
  { value: 'Event', label: '행사' },
]

// 백엔드 VideoCategory enum 값과 일치 (Lesson=0, Match=1, Highlight=2, Tips=3, Event=4)
const CATEGORY_MAP: Record<VideoCategory, number> = {
  'Lesson': 0,
  'Match': 1,
  'Highlight': 2,
  'Tips': 3,
  'Event': 4,
}
const videoCategoryLabel = (c: VideoCategory | number) => {
  const key = typeof c === 'number'
    ? (Object.keys(CATEGORY_MAP) as VideoCategory[]).find(k => CATEGORY_MAP[k] === c)
    : c
  return CATEGORIES.find(x => x.value === key)?.label ?? ''
}

// ── 사진 분류 ─────────────────────────────────────────
const PHOTO_CATEGORIES: { value: PhotoCategory | ''; label: string }[] = [
  { value: '', label: '전체' },
  { value: 'Event', label: '행사' },
  { value: 'Meeting', label: '정기모임' },
  { value: 'Match', label: '경기/대회' },
  { value: 'Etc', label: '기타' },
]
const photoCategoryLabel = (c: string) => PHOTO_CATEGORIES.find(x => x.value === c)?.label ?? c

// ── 정렬 ─────────────────────────────────────────────
const VIDEO_SORTS = [
  { value: 'custom', label: '기본 순서' },
  { value: 'latest', label: '최신순' },
  { value: 'oldest', label: '오래된순' },
  { value: 'views', label: '조회수순' },
]
const PHOTO_SORTS = [
  { value: 'custom', label: '기본 순서' },
  { value: 'latest', label: '최신순' },
  { value: 'oldest', label: '오래된순' },
]

/** 서버 메시지가 있으면 그대로, 없으면 상황별 안내 + 응답 코드 */
const errMsg = (e: any, fallback: string) => {
  const status: number | undefined = e?.response?.status
  const msg = e?.response?.data?.message
  if (msg) return msg
  if (status === 403) return '권한이 없습니다. 로그아웃 후 다시 로그인해 주세요. (403)'
  if (status === 401) return '로그인이 필요합니다. (401)'
  return status ? `${fallback} (${status})` : `${fallback} (네트워크 오류)`
}

/** 배열에서 i번째를 dir(-1 위, +1 아래)로 한 칸 이동 */
function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir
  if (j < 0 || j >= arr.length) return arr
  const next = [...arr]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

// ── 순서 편집용 화살표 ─────────────────────────────────
function OrderControls({ index, total, onMove }: {
  index: number; total: number; onMove: (dir: -1 | 1) => void
}) {
  return (
    <div className="absolute top-2 left-2 z-10 flex items-center gap-1 bg-white/95 rounded-lg shadow px-1 py-0.5"
      onClick={e => e.stopPropagation()}>
      <span className="text-xs font-bold text-gray-700 px-1">{index + 1}</span>
      <button onClick={() => onMove(-1)} disabled={index === 0}
        className="p-1 rounded hover:bg-gray-100 disabled:opacity-30" aria-label="앞으로">
        <ArrowUp size={14} />
      </button>
      <button onClick={() => onMove(1)} disabled={index === total - 1}
        className="p-1 rounded hover:bg-gray-100 disabled:opacity-30" aria-label="뒤로">
        <ArrowDown size={14} />
      </button>
    </div>
  )
}

function VideoCard({ video, editing, index, total, onMove, onOpen }: {
  video: VideoList; editing?: boolean; index?: number; total?: number
  onMove?: (dir: -1 | 1) => void; onOpen?: () => void
}) {
  return (
    <div className={`relative bg-white rounded-xl border overflow-hidden hover:shadow-md transition-shadow ${
      editing ? 'border-green-400 ring-1 ring-green-200' : 'border-gray-200'}`}>
      {editing && onMove && index != null && total != null && (
        <OrderControls index={index} total={total} onMove={onMove} />
      )}
      <div className={`relative aspect-video bg-black ${editing ? '' : 'cursor-pointer group'}`}
        onClick={() => !editing && onOpen?.()}>
        <img
          src={video.thumbnailUrl || `https://img.youtube.com/vi/${video.youTubeVideoId}/hqdefault.jpg`}
          alt={video.title}
          className="w-full h-full object-cover"
        />
        {!editing && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors">
            <div className="w-14 h-14 bg-red-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
              <Play size={24} className="text-white ml-1" fill="white" />
            </div>
          </div>
        )}
      </div>
      <div className={`p-4 ${editing ? '' : 'cursor-pointer'}`} onClick={() => !editing && onOpen?.()}>
        <span className="text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
          {videoCategoryLabel(video.category)}
        </span>
        <h3 className="font-medium text-gray-900 mt-2 mb-1 line-clamp-2">{video.title}</h3>
        <div className="flex items-center justify-between text-xs text-gray-400">
          <span>{video.authorNickname}</span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><Eye size={12} />{video.viewCount}</span>
            <span>{formatDistanceToNow(new Date(video.createdAt), { addSuffix: true })}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── 영상 팝업 플레이어 ─────────────────────────────────
function VideoPlayerModal({ videos, initialIndex, onClose }: {
  videos: VideoList[]; initialIndex: number; onClose: () => void
}) {
  const [idx, setIdx] = useState(initialIndex)
  const video = videos[idx]
  const queryClient = useQueryClient()

  // 상세 조회 (설명 + 조회수 +1)
  const { data: detail } = useQuery({
    queryKey: ['video', video?.id],
    queryFn: () => videosApi.getById(video.id).then(r => r.data as { description: string; viewCount: number }),
    enabled: !!video,
    staleTime: Infinity,
  })

  const prev = () => setIdx(i => (i === 0 ? videos.length - 1 : i - 1))
  const next = () => setIdx(i => (i === videos.length - 1 ? 0 : i + 1))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') prev()
      if (e.key === 'ArrowRight') next()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      queryClient.invalidateQueries({ queryKey: ['videos'] })   // 닫으면 목록 조회수 갱신
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!video) return null

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-2 sm:p-6" onClick={onClose}>
      <button onClick={onClose} aria-label="닫기"
        className="absolute top-3 right-3 text-white/80 hover:text-white z-10"><X size={32} /></button>

      {videos.length > 1 && (
        <>
          <button onClick={e => { e.stopPropagation(); prev() }} aria-label="이전 영상"
            className="absolute left-1 sm:left-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white z-10 hidden sm:block">
            <ChevronLeft size={44} />
          </button>
          <button onClick={e => { e.stopPropagation(); next() }} aria-label="다음 영상"
            className="absolute right-1 sm:right-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white z-10 hidden sm:block">
            <ChevronRight size={44} />
          </button>
        </>
      )}

      <div className="w-full max-w-5xl max-h-full overflow-y-auto bg-gray-900 rounded-xl shadow-2xl"
        onClick={e => e.stopPropagation()}>
        <div className="aspect-video bg-black">
          <iframe key={video.id}
            className="w-full h-full rounded-t-xl"
            src={`https://www.youtube.com/embed/${video.youTubeVideoId}?autoplay=1&rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen />
        </div>
        <div className="p-4 sm:p-5 text-gray-100">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs text-blue-200 bg-blue-900/60 px-2 py-0.5 rounded-full">
              {videoCategoryLabel(video.category)}
            </span>
            <span className="text-xs text-gray-400">{idx + 1} / {videos.length}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold mb-1">{video.title}</h2>
          <div className="flex flex-wrap items-center gap-x-3 text-sm text-gray-400 mb-3">
            <span>{video.authorNickname}</span>
            <span className="flex items-center gap-1"><Eye size={14} />{detail?.viewCount ?? video.viewCount}</span>
            <span>{new Date(video.createdAt).toLocaleDateString('ko-KR')}</span>
          </div>
          {detail?.description && (
            <p className="text-sm text-gray-300 whitespace-pre-wrap border-t border-gray-700 pt-3">{detail.description}</p>
          )}
          {videos.length > 1 && (
            <div className="flex sm:hidden justify-between mt-4">
              <button onClick={prev} className="flex items-center gap-1 text-sm text-gray-300"><ChevronLeft size={18} />이전</button>
              <button onClick={next} className="flex items-center gap-1 text-sm text-gray-300">다음<ChevronRight size={18} /></button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function AddVideoModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { user } = useAuthStore()
  const canUploadLesson = hasPerm(user, PERM.LessonUpload)   // 레슨 영상은 코치·운영진만
  const [form, setForm] = useState({
    title: '', description: '', youTubeVideoId: '',
    thumbnailUrl: '', category: (canUploadLesson ? 'Lesson' : 'Match') as VideoCategory
  })
  const [loading, setLoading] = useState(false)

  const extractVideoId = (url: string) => {
    const match = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/)
    return match ? match[1] : url
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const videoId = extractVideoId(form.youTubeVideoId)
      await videosApi.create({
        ...form,
        youTubeVideoId: videoId,
        category: CATEGORY_MAP[form.category],
      })
      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(errMsg(err, '영상 등록에 실패했습니다.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6">
        <h2 className="text-lg font-bold mb-4">영상 등록</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">YouTube URL 또는 Video ID</label>
            <input value={form.youTubeVideoId}
              onChange={e => setForm(f => ({ ...f, youTubeVideoId: e.target.value }))}
              placeholder="https://youtube.com/watch?v=... 또는 dQw4w9WgXcQ"
              required className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">제목</label>
            <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              required className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">카테고리</label>
            <select value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value as VideoCategory }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
              {CATEGORIES.filter(c => c.value && (c.value !== 'Lesson' || canUploadLesson)).map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
            <textarea value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
              취소
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
              {loading ? '등록 중...' : '등록'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── 사진 업로드 (운영진) ───────────────────────────────
function AddPhotoModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<PhotoCategory>('Event')
  const [takenAt, setTakenAt] = useState(new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const urls = files.map(f => URL.createObjectURL(f))
    setPreviews(urls)
    return () => urls.forEach(u => URL.revokeObjectURL(u))
  }, [files])

  const handleFiles = (list: FileList | null) => {
    if (!list) return
    const picked = Array.from(list).filter(f => f.type.startsWith('image/'))
    const tooBig = picked.find(f => f.size > 10 * 1024 * 1024)
    if (tooBig) { toast.error(`${tooBig.name}: 10MB 이하만 올릴 수 있습니다.`); return }
    setFiles(picked.slice(0, 30))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length === 0) { toast.error('사진을 선택해주세요.'); return }
    setLoading(true)
    try {
      const form = new FormData()
      files.forEach(f => form.append('files', f))
      if (title.trim()) form.append('title', title.trim())
      form.append('category', category)
      if (takenAt) form.append('takenAt', takenAt)
      const r = await photosApi.upload(form)
      toast.success(r.data?.message || '등록되었습니다.')
      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(errMsg(err, '사진 업로드에 실패했습니다.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-bold mb-4">사진 올리기</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-green-400">
            <Upload size={24} className="mx-auto text-gray-400 mb-2" />
            <span className="text-sm text-gray-600">
              {files.length > 0 ? `${files.length}장 선택됨 (다시 눌러 변경)` : '사진 선택 (여러 장 가능, 장당 10MB, 최대 30장)'}
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden"
              onChange={e => handleFiles(e.target.files)} />
          </label>
          {previews.length > 0 && (
            <div className="grid grid-cols-5 gap-1.5">
              {previews.map((u, i) => (
                <img key={u} src={u} alt={`미리보기 ${i + 1}`} className="aspect-square object-cover rounded" />
              ))}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">제목 (모든 사진에 적용)</label>
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={200}
              placeholder="예) 2026 송년 모임 · 비워두면 파일 이름 사용"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">분류</label>
              <select value={category} onChange={e => setCategory(e.target.value as PhotoCategory)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white">
                {PHOTO_CATEGORIES.filter(c => c.value).map(c => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
              <input type="date" value={takenAt} onChange={e => setTakenAt(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">취소</button>
            <button type="submit" disabled={loading || files.length === 0}
              className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
              {loading ? '올리는 중...' : `${files.length || ''}장 올리기`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// 사진 라이트박스
function PhotoLightbox({ photos, initialIndex, onClose }: {
  photos: GalleryPhoto[]; initialIndex: number; onClose: () => void
}) {
  const [idx, setIdx] = useState(initialIndex)

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIdx(prev => (prev === 0 ? photos.length - 1 : prev - 1))
  }
  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIdx(prev => (prev === photos.length - 1 ? 0 : prev + 1))
  }
  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation()
    onClose()
  }

  const photo = photos[idx]
  if (!photo) return null

  return (
    <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <button onClick={handleClose}
        className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors z-10" aria-label="닫기">
        <X size={32} />
      </button>
      <button onClick={handlePrev}
        className="absolute left-4 text-white hover:text-gray-300 transition-colors hover:scale-110" aria-label="이전 사진">
        <ChevronLeft size={40} />
      </button>
      <div className="max-w-5xl w-full flex flex-col items-center" onClick={e => e.stopPropagation()}>
        <img src={photo.imageUrl} alt={photo.title}
          className="w-full h-auto max-h-[80vh] object-contain rounded-lg shadow-2xl" />
        <div className="mt-4 text-center">
          <p className="text-white text-lg font-medium mb-1">{photo.title}</p>
          <p className="text-gray-400 text-sm">
            {photoCategoryLabel(photo.category)}
            {photo.takenAt && ` · ${photo.takenAt.slice(0, 10)}`}
            {' · '}{idx + 1} / {photos.length}
          </p>
        </div>
      </div>
      <button onClick={handleNext}
        className="absolute right-4 text-white hover:text-gray-300 transition-colors hover:scale-110" aria-label="다음 사진">
        <ChevronRight size={40} />
      </button>
    </div>
  )
}

function Pagination({ page, total, onChange, color }: {
  page: number; total: number; onChange: (p: number) => void; color: 'red' | 'green'
}) {
  if (total <= 1) return null
  const active = color === 'red' ? 'bg-red-600 text-white' : 'bg-green-600 text-white'
  const hover = color === 'red' ? 'hover:border-red-300' : 'hover:border-green-300'
  return (
    <div className="flex items-center justify-center gap-2 mt-8">
      <button onClick={() => onChange(Math.max(page - 1, 1))} disabled={page === 1}
        className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed">
        <ChevronLeft size={20} />
      </button>
      <div className="flex gap-1">
        {Array.from({ length: total }, (_, i) => i + 1).map(p => (
          <button key={p} onClick={() => onChange(p)}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              page === p ? active : `bg-white border border-gray-200 ${hover}`}`}>
            {p}
          </button>
        ))}
      </div>
      <button onClick={() => onChange(Math.min(page + 1, total))} disabled={page === total}
        className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed">
        <ChevronRight size={20} />
      </button>
    </div>
  )
}

/** 정렬 선택 + (운영진) 순서 편집 버튼 */
function Toolbar({ sorts, sort, onSort, canManage, editing, saving, onEdit, onSave, onCancel }: {
  sorts: { value: string; label: string }[]; sort: string; onSort: (s: string) => void
  canManage: boolean; editing: boolean; saving: boolean
  onEdit: () => void; onSave: () => void; onCancel: () => void
}) {
  return (
    <div className="flex items-center gap-2 ml-auto">
      {editing ? (
        <>
          <span className="text-xs text-green-700 hidden sm:inline">화살표로 순서를 바꾼 뒤 저장하세요 (현재 페이지 안에서)</span>
          <button onClick={onCancel} disabled={saving}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">취소</button>
          <button onClick={onSave} disabled={saving}
            className="px-3 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
            {saving ? '저장 중...' : '순서 저장'}
          </button>
        </>
      ) : (
        <>
          <select value={sort} onChange={e => onSort(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white" aria-label="정렬">
            {sorts.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          {canManage && (
            <button onClick={onEdit}
              className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm hover:border-green-400"
              title="운영진: 기본 순서 편집">
              <ListOrdered size={15} /> 순서 편집
            </button>
          )}
        </>
      )}
    </div>
  )
}

export default function VideoPage() {
  const { isAuthenticated, user } = useAuthStore()
  const canManage = hasPerm(user, PERM.GalleryManage)
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<'video' | 'photo'>('video')
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [showPhotoModal, setShowPhotoModal] = useState(false)

  // 영상
  const [category, setCategory] = useState<VideoCategory | ''>('')
  const [videoSort, setVideoSort] = useState('custom')
  const [videoPage, setVideoPage] = useState(1)
  const [videoOrder, setVideoOrder] = useState<VideoList[] | null>(null)   // 편집 중일 때만 값 있음
  const [playingIndex, setPlayingIndex] = useState<number | null>(null)    // 팝업 플레이어

  // 사진
  const [photoCategory, setPhotoCategory] = useState<PhotoCategory | ''>('')
  const [photoSort, setPhotoSort] = useState('custom')
  const [photoPage, setPhotoPage] = useState(1)
  const [photoOrder, setPhotoOrder] = useState<GalleryPhoto[] | null>(null)
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null)

  const [saving, setSaving] = useState(false)

  const ITEMS_PER_PAGE = 12
  const PHOTOS_PER_PAGE = 24

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['videos', category, videoSort, videoPage],
    queryFn: () => videosApi.getList({
      category: category || undefined, sort: videoSort, page: videoPage, pageSize: ITEMS_PER_PAGE,
    }).then(r => r.data),
    enabled: tab === 'video',
  })

  const { data: photoData, isLoading: photosLoading } = useQuery({
    queryKey: ['photos', photoCategory, photoSort, photoPage],
    queryFn: () => photosApi.getList({
      category: photoCategory || undefined, sort: photoSort, page: photoPage, pageSize: PHOTOS_PER_PAGE,
    }),
    enabled: tab === 'photo',
  })

  const videos: VideoList[] = videoOrder ?? data?.items ?? []
  const photos: GalleryPhoto[] = photoOrder ?? photoData?.items ?? []

  const startVideoEdit = () => {
    if (videoSort !== 'custom') { setVideoSort('custom'); setVideoPage(1); toast('기본 순서로 바꾼 뒤 다시 눌러주세요.'); return }
    setVideoOrder(data?.items ?? [])
  }
  const startPhotoEdit = () => {
    if (photoSort !== 'custom') { setPhotoSort('custom'); setPhotoPage(1); toast('기본 순서로 바꾼 뒤 다시 눌러주세요.'); return }
    setPhotoOrder(photoData?.items ?? [])
  }

  const saveVideoOrder = async () => {
    if (!videoOrder) return
    setSaving(true)
    try {
      await videosApi.reorder(videoOrder.map(v => v.id))
      toast.success('영상 순서가 저장되었습니다.')
      setVideoOrder(null)
      queryClient.invalidateQueries({ queryKey: ['videos'] })
    } catch (e) {
      toast.error(errMsg(e, '순서 저장에 실패했습니다.'))
    } finally { setSaving(false) }
  }

  const savePhotoOrder = async () => {
    if (!photoOrder) return
    setSaving(true)
    try {
      await photosApi.reorder(photoOrder.map(p => p.id))
      toast.success('사진 순서가 저장되었습니다.')
      setPhotoOrder(null)
      queryClient.invalidateQueries({ queryKey: ['photos'] })
    } catch (e) {
      toast.error(errMsg(e, '순서 저장에 실패했습니다.'))
    } finally { setSaving(false) }
  }

  const deletePhoto = async (p: GalleryPhoto) => {
    if (!window.confirm(`'${p.title}' 사진을 삭제할까요?`)) return
    try {
      await photosApi.delete(p.id)
      toast.success('삭제되었습니다.')
      setPhotoOrder(prev => prev?.filter(x => x.id !== p.id) ?? null)
      queryClient.invalidateQueries({ queryKey: ['photos'] })
    } catch (e) {
      toast.error(errMsg(e, '삭제에 실패했습니다.'))
    }
  }

  const renamePhoto = async (p: GalleryPhoto) => {
    const title = window.prompt('사진 제목', p.title)
    if (title === null || !title.trim() || title === p.title) return
    try {
      await photosApi.update(p.id, { title: title.trim() })
      setPhotoOrder(prev => prev?.map(x => x.id === p.id ? { ...x, title: title.trim() } : x) ?? null)
      queryClient.invalidateQueries({ queryKey: ['photos'] })
    } catch (e) {
      toast.error(errMsg(e, '수정에 실패했습니다.'))
    }
  }

  const switchTab = (t: 'video' | 'photo') => {
    setTab(t)
    setVideoOrder(null)
    setPhotoOrder(null)
  }

  return (
    <div>
      <PageBanner
        tone="rose"
        eyebrow="Gallery"
        title="갤러리"
        photoIndex={4}
        imageUrl="/images/banners/banner-gallery.jpg"
        imagePosition="center 24%"
        subtitle="모임과 대회의 영상·사진 모음"
        actions={<>
          {tab === 'video' && isAuthenticated && !videoOrder && (
            <button onClick={() => setShowVideoModal(true)}
              className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700 shadow-sm">
              <Plus size={16} /> 영상 등록
            </button>
          )}
          {tab === 'photo' && canManage && !photoOrder && (
            <button onClick={() => setShowPhotoModal(true)}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 shadow-sm">
              <Plus size={16} /> 사진 올리기
            </button>
          )}
        </>}
      />

      {/* 동영상/사진 탭 */}
      <div className="flex gap-2 mb-6">
        {(['video', 'photo'] as const).map(t => (
          <button key={t} onClick={() => switchTab(t)}
            className={`px-5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? 'bg-green-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-green-300'
            }`}>
            {t === 'video' ? '▶ 동영상' : '🖼 사진'}
          </button>
        ))}
      </div>

      {/* ── 동영상 탭 ── */}
      {tab === 'video' && (
        <>
          <div className="flex gap-2 mb-6 flex-wrap items-center">
            {CATEGORIES.map(cat => (
              <button key={cat.value} disabled={!!videoOrder}
                onClick={() => { setCategory(cat.value); setVideoPage(1) }}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors disabled:opacity-50 ${
                  category === cat.value
                    ? 'bg-red-600 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:border-red-300'
                }`}>
                {cat.label}
              </button>
            ))}
            <Toolbar sorts={VIDEO_SORTS} sort={videoSort}
              onSort={s => { setVideoSort(s); setVideoPage(1) }}
              canManage={canManage} editing={!!videoOrder} saving={saving}
              onEdit={startVideoEdit} onSave={saveVideoOrder} onCancel={() => setVideoOrder(null)} />
          </div>

          {isLoading ? (
            <div className="py-20 text-center text-gray-400">불러오는 중...</div>
          ) : videos.length === 0 ? (
            <div className="py-20 text-center text-gray-400">등록된 영상이 없습니다.</div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8">
                {videos.map((video, i) => (
                  <VideoCard key={video.id} video={video}
                    editing={!!videoOrder} index={i} total={videos.length}
                    onMove={dir => setVideoOrder(prev => prev ? move(prev, i, dir) : prev)}
                    onOpen={() => setPlayingIndex(i)} />
                ))}
              </div>
              {!videoOrder && (
                <Pagination page={videoPage} total={data?.totalPages || 1} onChange={setVideoPage} color="red" />
              )}
            </>
          )}
        </>
      )}

      {/* ── 사진 탭 ── */}
      {tab === 'photo' && (
        <>
          <div className="flex gap-2 mb-6 flex-wrap items-center">
            {PHOTO_CATEGORIES.map(cat => (
              <button key={cat.value} disabled={!!photoOrder}
                onClick={() => { setPhotoCategory(cat.value); setPhotoPage(1) }}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors disabled:opacity-50 ${
                  photoCategory === cat.value
                    ? 'bg-green-600 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:border-green-300'
                }`}>
                {cat.label}
              </button>
            ))}
            <Toolbar sorts={PHOTO_SORTS} sort={photoSort}
              onSort={s => { setPhotoSort(s); setPhotoPage(1) }}
              canManage={canManage} editing={!!photoOrder} saving={saving}
              onEdit={startPhotoEdit} onSave={savePhotoOrder} onCancel={() => setPhotoOrder(null)} />
          </div>

          {photosLoading ? (
            <div className="py-20 text-center text-gray-400">불러오는 중...</div>
          ) : photos.length === 0 ? (
            <div className="py-20 text-center text-gray-400">등록된 사진이 없습니다.</div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
                {photos.map((photo, index) => (
                  <div key={photo.id}
                    className={`group relative aspect-square rounded-xl overflow-hidden border transition-colors ${
                      photoOrder ? 'border-green-400 ring-1 ring-green-200' : 'border-gray-200 hover:border-green-500'}`}>
                    {photoOrder && (
                      <>
                        <OrderControls index={index} total={photos.length}
                          onMove={dir => setPhotoOrder(prev => prev ? move(prev, index, dir) : prev)} />
                        <div className="absolute top-2 right-2 z-10 flex gap-1">
                          <button onClick={() => renamePhoto(photo)} title="제목 수정"
                            className="p-1.5 bg-white/95 rounded-lg shadow hover:bg-gray-100"><Pencil size={14} /></button>
                          <button onClick={() => deletePhoto(photo)} title="삭제"
                            className="p-1.5 bg-white/95 rounded-lg shadow hover:bg-red-50 text-red-600"><Trash2 size={14} /></button>
                        </div>
                      </>
                    )}
                    <button className="w-full h-full" disabled={!!photoOrder}
                      onClick={() => setSelectedPhotoIndex(index)}>
                      <img src={photo.imageUrl} alt={photo.title} loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-left transition-opacity ${
                        photoOrder ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                        <p className="text-white text-sm font-medium line-clamp-1">{photo.title}</p>
                        <p className="text-gray-200 text-xs">
                          {photoCategoryLabel(photo.category)}{photo.takenAt && ` · ${photo.takenAt.slice(0, 10)}`}
                        </p>
                      </div>
                    </button>
                  </div>
                ))}
              </div>
              {!photoOrder && (
                <Pagination page={photoPage} total={photoData?.totalPages || 1} onChange={setPhotoPage} color="green" />
              )}
            </>
          )}
        </>
      )}

      {playingIndex !== null && (
        <VideoPlayerModal videos={videos} initialIndex={playingIndex} onClose={() => setPlayingIndex(null)} />
      )}
      {showVideoModal && (
        <AddVideoModal onClose={() => setShowVideoModal(false)} onSuccess={() => refetch()} />
      )}
      {showPhotoModal && (
        <AddPhotoModal onClose={() => setShowPhotoModal(false)}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['photos'] })} />
      )}
      {selectedPhotoIndex !== null && (
        <PhotoLightbox photos={photos} initialIndex={selectedPhotoIndex} onClose={() => setSelectedPhotoIndex(null)} />
      )}
    </div>
  )
}
