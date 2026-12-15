import { useState, useMemo } from 'react'
import type { ReactNode, SyntheticEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { photosApi } from '../../api'

export type BannerTone = 'green' | 'sky' | 'amber' | 'teal' | 'rose' | 'indigo'

// Tailwind가 클래스를 찾을 수 있도록 전체 클래스명을 그대로 적어 둡니다.
const TONES: Record<BannerTone, { box: string; overlay: string; eyebrow: string; title: string; sub: string }> = {
  green: {
    box: 'border-green-200 from-green-200 via-emerald-100 to-teal-100',
    overlay: 'from-green-200 via-green-100/75 to-emerald-100/0',
    eyebrow: 'text-green-800', title: 'text-green-900', sub: 'text-green-900/80',
  },
  sky: {
    box: 'border-sky-200 from-sky-200 via-sky-100 to-blue-100',
    overlay: 'from-sky-200 via-sky-100/75 to-blue-100/0',
    eyebrow: 'text-sky-800', title: 'text-sky-950', sub: 'text-sky-950/80',
  },
  amber: {
    box: 'border-amber-200 from-amber-200 via-amber-100 to-yellow-100',
    overlay: 'from-amber-200 via-amber-100/75 to-yellow-100/0',
    eyebrow: 'text-amber-800', title: 'text-amber-950', sub: 'text-amber-950/80',
  },
  teal: {
    box: 'border-teal-200 from-teal-200 via-teal-100 to-cyan-100',
    overlay: 'from-teal-200 via-teal-100/75 to-cyan-100/0',
    eyebrow: 'text-teal-800', title: 'text-teal-950', sub: 'text-teal-950/80',
  },
  rose: {
    box: 'border-rose-200 from-rose-200 via-rose-100 to-pink-100',
    overlay: 'from-rose-200 via-rose-100/75 to-pink-100/0',
    eyebrow: 'text-rose-800', title: 'text-rose-950', sub: 'text-rose-950/80',
  },
  indigo: {
    box: 'border-indigo-200 from-indigo-200 via-indigo-100 to-violet-100',
    overlay: 'from-indigo-200 via-indigo-100/75 to-violet-100/0',
    eyebrow: 'text-indigo-800', title: 'text-indigo-950', sub: 'text-indigo-950/80',
  },
}

interface Props {
  eyebrow?: string        // 작은 영문 라벨 (예: ABOUT K-PICKLEBALL)
  title: string
  subtitle?: string
  tone?: BannerTone
  /** 오른쪽에 둘 버튼 (글쓰기, 대회 등록 등) */
  actions?: ReactNode
  /** 갤러리 정렬 순서에서 몇 번째 사진을 쓸지 (0부터). 페이지마다 다르게 지정 */
  photoIndex?: number
  /** 특정 사진을 직접 지정할 때 (지정하면 photoIndex 무시) */
  imageUrl?: string
  /** 사진의 어느 높이를 보여줄지 (예: 'center 30%'). 0%=맨 위, 100%=맨 아래 */
  imagePosition?: string
  /** 사진 좌우 뒤집기 (사람이 왼쪽 글자 자리에 있을 때 오른쪽으로 보내기) */
  imageFlip?: boolean
}

// 배너를 쓰는 페이지 수 (photoIndex 0~5). 건너뛸 때 이만큼 뒤 사진으로 가서 다른 페이지와 겹치지 않게 함
const PAGE_COUNT = 6

// 갤러리 사진을 못 불러왔을 때 쓰는 기본 사진들 (홈 슬라이드 사진)
const FALLBACK_IMAGES = ['/images/slide1.jpg', '/images/slide2.jpg', '/images/slide3.jpg', '/images/slide4.jpg', '/images/slide5.jpg']

/**
 * 페이지 상단 배너 - 파스텔 톤 바탕 + 갤러리 사진을 은은하게.
 * 사진은 갤러리 정렬 순서에서 photoIndex 번째 사진이 쓰입니다.
 * 갤러리 사진이 그보다 적으면 처음부터 다시 돌아갑니다.
 * 세로 사진이나 정사각형에 가까운 사진은 배너에서 몸이 잘려 보이므로
 * 자동으로 건너뛰고 다음 가로 사진을 씁니다. 가로 사진이 없으면 기본 사진을 씁니다.
 */
export default function PageBanner({ eyebrow, title, subtitle, tone = 'green', actions, photoIndex = 0, imageUrl, imagePosition, imageFlip }: Props) {
  const [skip, setSkip] = useState(0)          // 건너뛴 사진 수
  const [useFallback, setUseFallback] = useState(false)
  const [ready, setReady] = useState(false)     // 가로 사진 확인 후에 보여주기
  const t = TONES[tone]

  const { data } = useQuery({
    queryKey: ['bannerPhotos'],
    queryFn: () => photosApi.getList({ page: 1, pageSize: 12 }),
    enabled: !imageUrl,
    staleTime: 10 * 60 * 1000,
  })

  const photos = data?.items ?? []
  const fallback = FALLBACK_IMAGES[photoIndex % FALLBACK_IMAGES.length]
  // 후보 순서: 내 번호 → 6장 뒤(다른 페이지와 겹치지 않게) → … → 나머지 사진
  const order = useMemo(() => {
    const n = photos.length
    if (!n) return [] as number[]
    const first: number[] = []
    for (let i = photoIndex % n; i < n; i += PAGE_COUNT) first.push(i)
    const rest = Array.from({ length: n }, (_, i) => i).filter(i => !first.includes(i))
    return [...first, ...rest]
  }, [photos.length, photoIndex])

  const picked = skip < order.length ? photos[order[skip]]?.imageUrl : undefined
  const src = useFallback ? fallback : (imageUrl || picked || fallback)
  const isGalleryPhoto = !imageUrl && !useFallback && !!picked

  // 다음 후보로 넘어가기 (갤러리 사진을 다 봤으면 기본 사진)
  const next = () => {
    setReady(false)
    if (isGalleryPhoto && skip + 1 < order.length) setSkip(skip + 1)
    else setUseFallback(true)
  }

  const handleLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget
    // 가로:세로가 1.3배 미만이면 (세로·정사각형) 건너뛰기
    if (isGalleryPhoto && h > 0 && w / h < 1.3) { next(); return }
    setReady(true)
  }

  return (
    <section className={`relative overflow-hidden rounded-xl border bg-gradient-to-r ${t.box} px-6 py-5 sm:px-8 sm:py-6 mb-8`}>
      {/* 배경 사진 (오른쪽으로 갈수록 보이게) */}
      <img
        src={src}
        alt=""
        aria-hidden
        onLoad={handleLoad}
        style={imagePosition ? { objectPosition: imagePosition } : undefined}
        onError={() => (useFallback ? setReady(false) : next())}
        className={`absolute inset-0 w-full h-full object-cover object-[center_35%] transition-opacity ${imageFlip ? '-scale-x-100' : ''} duration-500 ${ready ? 'opacity-70' : 'opacity-0'}`}
      />
      {/* 글자 쪽(왼쪽)은 파스텔 바탕으로 덮어 가독성 확보 */}
      <div aria-hidden className={`absolute inset-0 bg-gradient-to-r ${t.overlay}`} />

      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className={`text-[11px] sm:text-xs font-semibold tracking-wider uppercase ${t.eyebrow}`}>{eyebrow}</p>
          )}
          <h1 className={`text-2xl sm:text-3xl font-bold mt-1 ${t.title}`}>{title}</h1>
          {subtitle && <p className={`text-sm sm:text-base mt-1 ${t.sub}`}>{subtitle}</p>}
        </div>
        {actions && <div className="flex-shrink-0 flex gap-2">{actions}</div>}
      </div>
    </section>
  )
}
