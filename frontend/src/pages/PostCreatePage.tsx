import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { postsApi } from '../api'
import { useAuthStore } from '../store/authStore'
import { PERM, hasPerm } from '../lib/membership'
import { ArrowLeft, Link as LinkIcon, Image, Play, X } from 'lucide-react'
import toast from 'react-hot-toast'

const BASE_CATEGORIES = [
  { value: 1, label: '자유게시판' },
  { value: 2, label: '대회정보' },
  { value: 3, label: '용품거래' },
  { value: 4, label: '코트정보' },
  { value: 5, label: '클럽소식' },
]

const NOTICE_CATEGORY = { value: 0, label: '공지사항' }
const COLUMN_CATEGORY = { value: 6, label: '칼럼' }  // 관리자·임원만

// 링크 추가 모달
function AddLinkModal({ onClose, onAdd }: { onClose: () => void; onAdd: (url: string, text: string) => void }) {
  const [url, setUrl] = useState('')
  const [linkText, setLinkText] = useState('')

  const handleAdd = () => {
    if (!url.trim()) {
      toast.error('URL을 입력해주세요.')
      return
    }
    if (!linkText.trim()) {
      toast.error('링크 텍스트를 입력해주세요.')
      return
    }
    onAdd(url, linkText)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">링크 추가</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">URL</label>
            <input
              type="url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">링크 텍스트</label>
            <input
              type="text"
              value={linkText}
              onChange={e => setLinkText(e.target.value)}
              placeholder="클릭할 텍스트"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
              취소
            </button>
            <button
              onClick={handleAdd}
              className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700">
              추가
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// 이미지 추가 모달
function AddImageModal({ onClose, onAdd }: { onClose: () => void; onAdd: (url: string) => void }) {
  const [imageUrl, setImageUrl] = useState('')

  const handleAdd = () => {
    if (!imageUrl.trim()) {
      toast.error('이미지 URL을 입력해주세요.')
      return
    }
    onAdd(imageUrl)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">이미지 추가</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">이미지 URL</label>
            <input
              type="url"
              value={imageUrl}
              onChange={e => setImageUrl(e.target.value)}
              placeholder="https://example.com/image.jpg"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <p className="text-xs text-gray-500 mt-2">💡 이미지 파일의 직접 URL을 입력하세요</p>
          </div>
          {imageUrl && (
            <div className="mt-3">
              <p className="text-xs text-gray-600 mb-2">미리보기:</p>
              <img 
                src={imageUrl} 
                alt="preview" 
                className="w-full h-32 object-cover rounded-lg border border-gray-200"
                onError={() => toast.error('이미지를 불러올 수 없습니다.')}
              />
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
              취소
            </button>
            <button
              onClick={handleAdd}
              className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700">
              추가
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// 동영상 추가 모달
function AddVideoModal({ onClose, onAdd }: { onClose: () => void; onAdd: (url: string) => void }) {
  const [videoUrl, setVideoUrl] = useState('')

  const extractYouTubeId = (url: string) => {
    const match = url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/)
    return match ? match[1] : null
  }

  const handleAdd = () => {
    if (!videoUrl.trim()) {
      toast.error('동영상 URL을 입력해주세요.')
      return
    }
    
    const videoId = extractYouTubeId(videoUrl)
    if (!videoId) {
      toast.error('유효한 YouTube URL을 입력해주세요.')
      return
    }
    
    onAdd(videoId)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">동영상 추가</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">YouTube URL</label>
            <input
              type="url"
              value={videoUrl}
              onChange={e => setVideoUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=... 또는 youtu.be/..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <p className="text-xs text-gray-500 mt-2">💡 YouTube 영상 주소를 입력하세요</p>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
              취소
            </button>
            <button
              onClick={handleAdd}
              className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700">
              추가
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// 콘텐츠 프리뷰
function ContentPreview({ content }: { content: string }) {
  const renderContent = (text: string) => {
    // 링크 렌더링: [text](url)
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g
    // 이미지 렌더링: ![url]
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g
    // 동영상 렌더링: [video:videoId]
    const videoRegex = /\[video:([a-zA-Z0-9_-]{11})\]/g

    let parts: any[] = []
    let lastIndex = 0
    let key = 0

    // 모든 정규식을 순차적으로 처리
    const allMatches: any[] = []

    let match
    linkRegex.lastIndex = 0
    while ((match = linkRegex.exec(text)) !== null) {
      allMatches.push({ type: 'link', index: match.index, match })
    }

    imageRegex.lastIndex = 0
    while ((match = imageRegex.exec(text)) !== null) {
      allMatches.push({ type: 'image', index: match.index, match })
    }

    videoRegex.lastIndex = 0
    while ((match = videoRegex.exec(text)) !== null) {
      allMatches.push({ type: 'video', index: match.index, match })
    }

    // 인덱스로 정렬
    allMatches.sort((a, b) => a.index - b.index)

    // 순차적으로 렌더링
    allMatches.forEach(({ type, match }) => {
      const [fullMatch, ...groups] = match

      if (match.index > lastIndex) {
        parts.push(
          <div key={key++} className="whitespace-pre-wrap">
            {text.slice(lastIndex, match.index)}
          </div>
        )
      }

      if (type === 'link') {
        const [text, url] = groups
        parts.push(
          <a
            key={key++}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline">
            {text}
          </a>
        )
      } else if (type === 'image') {
        parts.push(
          <img
            key={key++}
            src={groups[1]}
            alt={groups[0]}
            className="max-w-full h-auto rounded-lg my-3 border border-gray-200"
          />
        )
      } else if (type === 'video') {
        const videoId = groups[0]
        parts.push(
          <div key={key++} className="my-4">
            <iframe
              width="100%"
              height="315"
              src={`https://www.youtube.com/embed/${videoId}`}
              title="YouTube video"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="rounded-lg"
            />
          </div>
        )
      }

      lastIndex = match.index + fullMatch.length
    })

    if (lastIndex < text.length) {
      parts.push(
        <div key={key++} className="whitespace-pre-wrap">
          {text.slice(lastIndex)}
        </div>
      )
    }

    return parts.length > 0 ? parts : <div className="whitespace-pre-wrap">{text}</div>
  }

  return (
    <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
      <p className="text-xs font-medium text-gray-600 mb-3">📋 미리보기</p>
      <div className="text-sm text-gray-700 leading-relaxed">
        {renderContent(content)}
      </div>
    </div>
  )
}

export default function PostCreatePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const canWriteNotice = hasPerm(user, PERM.NoticeWrite)
  const canWriteColumn = hasPerm(user, PERM.ColumnWrite)
  const CATEGORIES = [
    ...(canWriteNotice ? [NOTICE_CATEGORY] : []),
    ...(canWriteColumn ? [COLUMN_CATEGORY] : []),
    ...BASE_CATEGORIES,
  ]
  // 게시판에서 넘어온 분류(?category=6 등)가 쓸 수 있는 분류면 미리 선택
  const [searchParams] = useSearchParams()
  const requested = Number(searchParams.get('category'))
  const initialCategory = CATEGORIES.some(c => c.value === requested) ? requested : 1
  
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState<number>(initialCategory)
  const [showLinkModal, setShowLinkModal] = useState(false)
  const [showImageModal, setShowImageModal] = useState(false)
  const [showVideoModal, setShowVideoModal] = useState(false)

  const createMutation = useMutation({
    mutationFn: () => postsApi.create({ title, content, category }),
    onSuccess: (res) => {
      toast.success('게시글이 작성됐습니다!')
      navigate(`/board/${res.data}`)
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || '게시글 작성에 실패했습니다.')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('제목을 입력해주세요.')
      return
    }
    if (!content.trim()) {
      toast.error('내용을 입력해주세요.')
      return
    }
    createMutation.mutate()
  }

  const insertLink = (url: string, linkText: string) => {
    const textareaElement = document.getElementById('content') as HTMLTextAreaElement
    if (textareaElement) {
      const start = textareaElement.selectionStart
      const end = textareaElement.selectionEnd
      const newContent = content.slice(0, start) + `[${linkText}](${url})` + content.slice(end)
      setContent(newContent)
      setTimeout(() => {
        textareaElement.focus()
        textareaElement.setSelectionRange(start + `[${linkText}](${url})`.length, start + `[${linkText}](${url})`.length)
      }, 0)
    }
  }

  const insertImage = (imageUrl: string) => {
    const textareaElement = document.getElementById('content') as HTMLTextAreaElement
    if (textareaElement) {
      const start = textareaElement.selectionStart
      const end = textareaElement.selectionEnd
      const newContent = content.slice(0, start) + `![이미지](${imageUrl})` + content.slice(end)
      setContent(newContent)
      setTimeout(() => {
        textareaElement.focus()
        textareaElement.setSelectionRange(start + `![이미지](${imageUrl})`.length, start + `![이미지](${imageUrl})`.length)
      }, 0)
    }
  }

  const insertVideo = (videoId: string) => {
    const textareaElement = document.getElementById('content') as HTMLTextAreaElement
    if (textareaElement) {
      const start = textareaElement.selectionStart
      const end = textareaElement.selectionEnd
      const newContent = content.slice(0, start) + `[video:${videoId}]` + content.slice(end)
      setContent(newContent)
      setTimeout(() => {
        textareaElement.focus()
        textareaElement.setSelectionRange(start + `[video:${videoId}]`.length, start + `[video:${videoId}]`.length)
      }, 0)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">

      {/* 뒤로가기 */}
      <Link to="/board"
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-green-600 mb-6 transition-colors">
        <ArrowLeft size={16} />
        게시판으로 돌아가기
      </Link>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h1 className="text-xl font-bold text-gray-900 mb-6">글쓰기</h1>

        <form onSubmit={handleSubmit} className="space-y-5">

          {/* 카테고리 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              카테고리 <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2 flex-wrap">
              {CATEGORIES.map(cat => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    category === cat.value
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-50 border border-gray-200 text-gray-600 hover:border-green-300'
                  }`}>
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* 제목 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              제목 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="제목을 입력하세요"
              maxLength={200}
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-400 mt-1 text-right">{title.length}/200</p>
          </div>

          {/* 내용 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              내용 <span className="text-red-500">*</span>
            </label>
            
            {/* 삽입 버튼 */}
            <div className="flex gap-2 mb-3 pb-3 border-b border-gray-200">
              <button
                type="button"
                onClick={() => setShowLinkModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors">
                <LinkIcon size={14} />
                링크 추가
              </button>
              <button
                type="button"
                onClick={() => setShowImageModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-200 rounded-lg text-xs font-medium text-purple-700 hover:bg-purple-100 transition-colors">
                <Image size={14} />
                이미지 추가
              </button>
              <button
                type="button"
                onClick={() => setShowVideoModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700 hover:bg-red-100 transition-colors">
                <Play size={14} />
                동영상 추가
              </button>
            </div>

            <textarea
              id="content"
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="내용을 입력하세요. 위의 버튼을 사용해 링크, 이미지, 동영상을 추가할 수 있습니다."
              rows={14}
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none leading-relaxed"
            />
          </div>

          {/* 미리보기 */}
          {content && <ContentPreview content={content} />}

          {/* 버튼 */}
          <div className="flex gap-3 justify-end pt-2 border-t border-gray-100">
            <Link to="/board"
              className="px-6 py-2.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 text-gray-600 transition-colors">
              취소
            </Link>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-green-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition-colors">
              {createMutation.isPending ? '등록 중...' : '게시글 등록'}
            </button>
          </div>
        </form>
      </div>

      {/* 모달들 */}
      {showLinkModal && (
        <AddLinkModal 
          onClose={() => setShowLinkModal(false)} 
          onAdd={insertLink}
        />
      )}
      {showImageModal && (
        <AddImageModal 
          onClose={() => setShowImageModal(false)} 
          onAdd={insertImage}
        />
      )}
      {showVideoModal && (
        <AddVideoModal 
          onClose={() => setShowVideoModal(false)} 
          onAdd={insertVideo}
        />
      )}
    </div>
  )
}
