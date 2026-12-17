import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Pencil, Trash2, MapPin, Navigation } from 'lucide-react';
import toast from 'react-hot-toast';
import PageBanner from '../components/common/PageBanner';
import CourtFormModal from '../components/court/CourtFormModal';
import { courtsApi } from '../api';
import { useAuthStore } from '../store/authStore';
import { PERM, hasPerm } from '../lib/membership';
import type { CourtItem } from '../types';

// Leaflet 마커 아이콘 설정 (빌드 시 아이콘 경로 문제 해결)
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const CHICAGO: [number, number] = [41.8781, -87.6298];

// 코트 전체가 보이도록 지도 범위 맞추기 + 선택한 코트로 이동
function MapController({ courts, selected }: { courts: CourtItem[]; selected: CourtItem | null }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !courts.length) return;
    fitted.current = true;
    if (courts.length === 1) map.setView([courts[0].latitude, courts[0].longitude], 14);
    else map.fitBounds(L.latLngBounds(courts.map(c => [c.latitude, c.longitude] as [number, number])), { padding: [40, 40] });
  }, [courts, map]);
  useEffect(() => {
    if (selected) map.flyTo([selected.latitude, selected.longitude], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [selected, map]);
  return null;
}

const directionsUrl = (c: CourtItem) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${c.address}, ${c.city} ${c.state}`)}`;

const CourtMapPage = () => {
  const qc = useQueryClient();
  const { user } = useAuthStore();
  const canManage = hasPerm(user, PERM.CourtsManage);

  const [selected, setSelected] = useState<CourtItem | null>(null);
  const [editing, setEditing] = useState<CourtItem | 'new' | null>(null);
  const markerRefs = useRef<Record<number, L.Marker | null>>({});

  const { data: courts = [], isLoading } = useQuery({
    queryKey: ['courts'],
    queryFn: () => courtsApi.getAll(),
  });

  const remove = useMutation({
    mutationFn: (id: number) => courtsApi.remove(id),
    onSuccess: () => {
      toast.success('코트를 삭제했습니다.');
      setSelected(null);
      qc.invalidateQueries({ queryKey: ['courts'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || '삭제하지 못했습니다.'),
  });

  const select = (c: CourtItem) => {
    setSelected(c);
    // 지도 이동 후 팝업 열기
    setTimeout(() => markerRefs.current[c.id]?.openPopup(), 650);
  };

  const confirmDelete = (c: CourtItem) => {
    if (window.confirm(`'${c.name}' 코트를 삭제할까요?`)) remove.mutate(c.id);
  };

  const banner = (
    <PageBanner
      tone="indigo"
      eyebrow="Find a Court"
      title="코트 찾기"
      photoIndex={5}
      imageUrl="/images/banners/banner-courts.jpg"
      imagePosition="center 16%"
      subtitle="가까운 피클볼 코트를 지도로 확인하세요"
      actions={canManage && (
        <button onClick={() => setEditing('new')}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 shadow-sm">
          <Plus size={16} /> 코트 등록
        </button>
      )}
    />
  );

  const modal = editing && (
    <CourtFormModal court={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
  );

  if (isLoading) return <div>{banner}<div className="p-10 text-center text-gray-500">코트 정보를 불러오는 중입니다...</div></div>;

  if (!courts.length) return (
    <div>
      {banner}
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-gray-500">
        <MapPin className="mx-auto mb-2 text-gray-300" size={32} />
        등록된 코트가 없습니다.
        {canManage && <p className="text-sm mt-1">오른쪽 위 <b className="text-green-700">코트 등록</b> 버튼으로 첫 코트를 추가하세요.</p>}
      </div>
      {modal}
    </div>
  );

  return (
    <div>
      {banner}
      <div className="flex flex-col-reverse md:flex-row w-full md:h-[calc(100vh-340px)] md:min-h-[460px] gap-4">
        {/* 왼쪽 목록 */}
        <div className="md:w-1/3 md:overflow-y-auto space-y-3 md:pr-2">
          <p className="text-xs text-gray-500">코트 {courts.length}곳</p>
          {courts.map(court => (
            <div key={court.id} onClick={() => select(court)}
              className={`p-4 bg-white rounded-xl shadow-sm border transition-all cursor-pointer ${
                selected?.id === court.id ? 'border-green-500 ring-2 ring-green-500/20' : 'border-gray-200 hover:border-green-500'
              }`}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-green-700">{court.name}</h3>
                {canManage && (
                  <div className="flex gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
                    <button onClick={() => setEditing(court)} title="수정"
                      className="p-1.5 text-gray-400 hover:text-green-700 hover:bg-green-50 rounded"><Pencil size={14} /></button>
                    <button onClick={() => confirmDelete(court)} title="삭제"
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"><Trash2 size={14} /></button>
                  </div>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-1">
                {court.address}{court.city ? `, ${court.city}` : ''}{court.state ? `, ${court.state}` : ''}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">{court.isIndoor ? '실내' : '실외'}</span>
                <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">코트 {court.numberOfCourts}면</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${court.isFree ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                  {court.isFree ? '무료' : '유료'}
                </span>
              </div>
              {court.notes && <p className="text-xs text-gray-500 mt-2 whitespace-pre-line line-clamp-3">{court.notes}</p>}
            </div>
          ))}
        </div>

        {/* 오른쪽 지도 */}
        <div className="md:w-2/3 h-[360px] md:h-full rounded-2xl overflow-hidden shadow-xl border border-gray-100 relative z-0">
          <MapContainer center={CHICAGO as L.LatLngExpression} zoom={11} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            <MapController courts={courts} selected={selected} />
            {courts.map(court => (
              <Marker key={court.id} position={[court.latitude, court.longitude] as L.LatLngExpression}
                ref={r => { markerRefs.current[court.id] = r; }}
                eventHandlers={{ click: () => setSelected(court) }}>
                <Popup>
                  <div className="font-bold">{court.name}</div>
                  <div className="text-sm">{court.address}{court.city ? `, ${court.city}` : ''}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {court.isIndoor ? '실내' : '실외'} · 코트 {court.numberOfCourts}면 · {court.isFree ? '무료' : '유료'}
                  </div>
                  <a href={directionsUrl(court)} target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-green-700">
                    <Navigation size={12} /> 길찾기
                  </a>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>
      {modal}
    </div>
  );
};

export default CourtMapPage;
