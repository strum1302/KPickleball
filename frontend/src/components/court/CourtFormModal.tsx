import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet'
import type { LatLngExpression } from 'leaflet'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X, Search, MapPin } from 'lucide-react'
import toast from 'react-hot-toast'
import { courtsApi } from '../../api'
import { US_STATES } from '../../lib/usStates'
import type { CourtItem, SaveCourt } from '../../types'

const CHICAGO: [number, number] = [41.8781, -87.6298]

interface Props {
  court?: CourtItem | null   // 없으면 새 코트 등록
  onClose: () => void
}

// 지도 클릭으로 위치 지정
function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: e => onPick(e.latlng.lat, e.latlng.lng) })
  return null
}

// 위치가 바뀌면 지도를 그곳으로 이동
function FlyTo({ pos }: { pos: [number, number] | null }) {
  const map = useMap()
  useEffect(() => { if (pos) map.flyTo(pos, Math.max(map.getZoom(), 15), { duration: 0.6 }) }, [pos, map])
  return null
}

export default function CourtFormModal({ court, onClose }: Props) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    name: court?.name ?? '',
    address: court?.address ?? '',
    city: court?.city ?? '',
    state: court?.state || 'Illinois',
    numberOfCourts: court?.numberOfCourts ?? 4,
    isIndoor: court?.isIndoor ?? false,
    isFree: court?.isFree ?? true,
    notes: court?.notes ?? '',
  })
  const [pos, setPos] = useState<[number, number] | null>(
    court && (court.latitude || court.longitude) ? [court.latitude, court.longitude] : null
  )
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null)
  const [searching, setSearching] = useState(false)

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm(f => ({ ...f, [k]: v }))

  // 주소 → 좌표 (OpenStreetMap 무료 검색)
  const findByAddress = async () => {
    const q = [form.address, form.city, form.state, 'USA'].filter(Boolean).join(', ')
    if (!form.address.trim()) { toast.error('주소를 먼저 입력하세요.'); return }
    setSearching(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&addressdetails=1&q=${encodeURIComponent(q)}`,
        { headers: { 'Accept-Language': 'en' } })
      const data = await res.json()
      if (!Array.isArray(data) || !data.length) {
        toast.error('주소로 위치를 찾지 못했습니다. 지도에서 직접 클릭해 주세요.')
        return
      }
      const p: [number, number] = [Number(data[0].lat), Number(data[0].lon)]
      setPos(p); setFlyTarget(p)
      // 도시가 비어 있으면 검색 결과로 채우기
      const a = data[0].address ?? {}
      const city = a.city || a.town || a.village || a.suburb
      if (!form.city && city) set('city', city)
      toast.success('위치를 찾았습니다. 필요하면 지도에서 클릭해 조정하세요.')
    } catch {
      toast.error('위치 검색에 실패했습니다. 지도에서 직접 클릭해 주세요.')
    } finally {
      setSearching(false)
    }
  }

  const save = useMutation({
    mutationFn: () => {
      const body: SaveCourt = {
        ...form,
        numberOfCourts: Number(form.numberOfCourts) || 0,
        latitude: pos?.[0] ?? 0,
        longitude: pos?.[1] ?? 0,
      }
      return court ? courtsApi.update(court.id, body) : courtsApi.create(body)
    },
    onSuccess: () => {
      toast.success(court ? '코트 정보를 수정했습니다.' : '코트를 등록했습니다.')
      qc.invalidateQueries({ queryKey: ['courts'] })
      onClose()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || '저장하지 못했습니다.'),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return toast.error('코트 이름을 입력하세요.')
    if (!form.address.trim()) return toast.error('주소를 입력하세요.')
    if (!pos) return toast.error('지도 위치를 지정하세요. (주소로 찾기 또는 지도 클릭)')
    save.mutate()
  }

  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500'
  const label = 'block text-xs font-semibold text-gray-600 mb-1'
  const toggle = (on: boolean) =>
    `flex-1 py-2 text-sm rounded-lg border transition-colors ${on ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-600 border-gray-300 hover:border-green-500'}`

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[1000] p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={e => e.stopPropagation()}
        className="bg-white rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="text-lg font-bold text-gray-900">{court ? '코트 정보 수정' : '코트 등록'}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className={label}>코트 이름 *</label>
            <input className={input} value={form.name} onChange={e => set('name', e.target.value)}
              placeholder="예: Lincoln Park Pickleball Courts" />
          </div>

          <div>
            <label className={label}>주소 *</label>
            <input className={input} value={form.address} onChange={e => set('address', e.target.value)}
              placeholder="예: 1234 N Clark St" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>도시</label>
              <input className={input} value={form.city} onChange={e => set('city', e.target.value)} placeholder="Chicago" />
            </div>
            <div>
              <label className={label}>주(State)</label>
              <select className={input} value={form.state} onChange={e => set('state', e.target.value)}>
                {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* 위치 지정 */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={label + ' mb-0'}>지도 위치 *</label>
              <button type="button" onClick={findByAddress} disabled={searching}
                className="flex items-center gap-1.5 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-full hover:bg-green-100 disabled:opacity-50">
                <Search size={13} /> {searching ? '찾는 중…' : '주소로 위치 찾기'}
              </button>
            </div>
            <div className="h-56 rounded-lg overflow-hidden border border-gray-200">
              <MapContainer center={(pos ?? CHICAGO) as LatLngExpression} zoom={pos ? 15 : 10}
                style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
                <ClickToPick onPick={(lat, lng) => setPos([lat, lng])} />
                <FlyTo pos={flyTarget} />
                {pos && <Marker position={pos as LatLngExpression} />}
              </MapContainer>
            </div>
            <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
              <MapPin size={12} />
              {pos
                ? `위치: ${pos[0].toFixed(5)}, ${pos[1].toFixed(5)} — 지도를 클릭하면 위치를 옮길 수 있습니다.`
                : '‘주소로 위치 찾기’를 누르거나 지도에서 코트 위치를 클릭하세요.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={label}>코트 수</label>
              <input type="number" min={0} max={200} className={input} value={form.numberOfCourts}
                onChange={e => set('numberOfCourts', Number(e.target.value))} />
            </div>
            <div>
              <label className={label}>실내/실외</label>
              <div className="flex gap-1.5">
                <button type="button" className={toggle(!form.isIndoor)} onClick={() => set('isIndoor', false)}>실외</button>
                <button type="button" className={toggle(form.isIndoor)} onClick={() => set('isIndoor', true)}>실내</button>
              </div>
            </div>
            <div>
              <label className={label}>이용료</label>
              <div className="flex gap-1.5">
                <button type="button" className={toggle(form.isFree)} onClick={() => set('isFree', true)}>무료</button>
                <button type="button" className={toggle(!form.isFree)} onClick={() => set('isFree', false)}>유료</button>
              </div>
            </div>
          </div>

          <div>
            <label className={label}>메모</label>
            <textarea className={input + ' min-h-[80px]'} value={form.notes} onChange={e => set('notes', e.target.value)}
              placeholder="예: 주차 무료, 화장실 있음, 오전에 붐빔, 라인 테이프 필요 등" />
          </div>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 sticky bottom-0 bg-white">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">취소</button>
          <button type="submit" disabled={save.isPending}
            className="px-5 py-2 text-sm text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50">
            {save.isPending ? '저장 중…' : (court ? '수정' : '등록')}
          </button>
        </div>
      </form>
    </div>
  )
}
