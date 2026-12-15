import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { photosApi } from '../../api'

interface Props {
  eyebrow?: string        // 작은 영문 라벨 (예: ABOUT K-PICKLEBALL)
  title: string
  subtitle?: string
  /** 특정 사진을 쓰고 싶을 때. 없으면 갤러리 첫 번째 사진(갤러리 정렬 순서 기준) */
  imageUrl?: string
}

const FALLBACK_IMAGE = '/images/slide1.jpg'

/**
 * 페이지 상단 배너 - 연한 파스텔 그린 바탕 + 갤러리 사진을 은은하게.
 * 사진은 갤러리 관리에서 맨 앞에 둔 사진이 쓰입니다.
 */
export default function PageBanner({ eyebrow, title, subtitle, imageUrl }: Props) {
  const [imgFailed, setImgFailed] = useState(false)

  const { data } = useQuery({
    queryKey: ['bannerPhoto'],
    queryFn: () => photosApi.getList({ page: 1, pageSize: 1 }),
    enabled: !imageUrl,
    staleTime: 10 * 60 * 1000,
  })

  const src = imgFailed ? FALLBACK_IMAGE : (imageUrl || data?.items?.[0]?.imageUrl || FALLBACK_IMAGE)

  return (
    <section className="relative overflow-hidden rounded-xl border border-green-100 bg-gradient-to-r from-green-50 via-emerald-50 to-teal-50 px-6 py-5 sm:px-8 sm:py-6 mb-8">
      {/* 배경 사진 (오른쪽으로 갈수록 보이게) */}
      <img
        src={src}
        alt=""
        aria-hidden
        onError={() => setImgFailed(true)}
        className="absolute inset-0 w-full h-full object-cover object-center opacity-35 saturate-[0.8]"
      />
      {/* 글자 쪽(왼쪽)은 파스텔 바탕으로 덮어 가독성 확보 */}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-green-50 via-green-50/85 to-emerald-50/30" />

      <div className="relative">
        {eyebrow && (
          <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-green-700/80 uppercase">{eyebrow}</p>
        )}
        <h1 className="text-2xl sm:text-3xl font-bold text-green-900 mt-1">{title}</h1>
        {subtitle && <p className="text-sm sm:text-base text-green-800/80 mt-1">{subtitle}</p>}
      </div>
    </section>
  )
}
