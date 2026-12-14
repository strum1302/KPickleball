import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { tournamentsApi } from '../../api'
import type { MemberLookup } from '../../types'

/** 회원 검색해서 1명 선택 (닉네임 검색) */
export default function MemberPicker({ value, onChange, placeholder = '이름(닉네임)으로 검색', excludeIds = [] }: {
  value: MemberLookup | null
  onChange: (m: MemberLookup | null) => void
  placeholder?: string
  excludeIds?: number[]
}) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<MemberLookup[]>([])
  const [open, setOpen] = useState(false)
  const timer = useRef<number>()

  useEffect(() => {
    if (!open) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(async () => {
      try { setResults(await tournamentsApi.lookupMembers(q)) } catch { setResults([]) }
    }, 250)
    return () => window.clearTimeout(timer.current)
  }, [q, open])

  if (value) {
    return (
      <div className="flex items-center justify-between px-3 py-2 border border-green-300 bg-green-50 rounded-lg text-sm">
        <span className="font-medium text-gray-800">{value.nickname}{value.city && <span className="text-gray-500 font-normal"> · {value.city}</span>}</span>
        <button type="button" onClick={() => onChange(null)} className="text-gray-400 hover:text-gray-700"><X size={16} /></button>
      </div>
    )
  }

  const list = results.filter(r => !excludeIds.includes(r.id))
  return (
    <div className="relative">
      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
      <input value={q} onChange={e => setQ(e.target.value)} onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
      {open && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto">
          {list.length === 0 ? (
            <p className="px-3 py-2 text-sm text-gray-400">검색 결과가 없습니다</p>
          ) : list.map(m => (
            <button type="button" key={m.id}
              onMouseDown={e => e.preventDefault()}
              onClick={() => { onChange(m); setQ(''); setOpen(false) }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-green-50">
              {m.nickname}{m.city && <span className="text-gray-400"> · {m.city}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
