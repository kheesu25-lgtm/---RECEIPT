'use dom';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import { createMap, JAPAN_CENTER } from './mapBase.ts';
import { fontSize, palette } from './tokens.ts';

// 'use dom' 모듈은 기본 내보내기 하나만 둘 수 있다. 높이를 바꾸면 EntryForm.tsx의 pickerMap도 함께 바꾼다.
const HEIGHT = 300;
/** 시작 위치가 있으면 그 둘레 이 반경(미터)이 한눈에 들어오게 연다. */
const START_RADIUS_M = 1500;

/** 지도를 눌러 위치를 고른다. 고른 위치는 onPick으로 앱에 알린다(휴대폰에서는 앱이 실행하는 동작). */
export default function PointPicker({ start, accent, onPick, dom: _dom }: {
  /** 처음 보여 줄 위치(저장해 둔 마지막 위치). 있으면 그 둘레 1.5km를 보이고, 없으면 일본 전체. */
  start?: { latitude: number; longitude: number };
  accent: string;
  onPick: (latitude: number, longitude: number) => Promise<void>;
  dom?: import('expo/dom').DOMProps;
}) {
  const container = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    if (!container.current) return;
    setStatus('loading');
    const { map, layer, dispose } = createMap(container.current, start ? [start.latitude, start.longitude] : JAPAN_CENTER, start ? 14 : 4);
    if (start) map.fitBounds(L.latLng(start.latitude, start.longitude).toBounds(START_RADIUS_M * 2), { animate: false });
    const timer = setTimeout(() => setStatus('failed'), 12000);
    layer.once('load', () => { clearTimeout(timer); setStatus('ready'); });
    let marker: L.Marker | undefined;
    map.on('click', ({ latlng }: L.LeafletMouseEvent) => {
      if (marker) marker.setLatLng(latlng);
      else {
        const icon = L.divIcon({
          className: '',
          iconSize: [22, 22],
          html: `<div style="width:22px;height:22px;box-sizing:border-box;border-radius:50%;border:3px solid white;background:${accent}"></div>`,
        });
        marker = L.marker(latlng, { icon, interactive: false }).addTo(map);
      }
      void pick.current(latlng.lat, latlng.lng);
    });
    return () => { clearTimeout(timer); dispose(); };
  }, [start, accent]);

  return (
    <div role="region" aria-label="위치 고르기 지도" style={{ position: 'relative', width: '100%', height: HEIGHT, background: palette.mapBg }}>
      <div ref={container} style={{ position: 'absolute', inset: 0 }} />
      {status !== 'ready' && (
        <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          pointerEvents: 'none', color: palette.mapInk, fontSize: fontSize.body, zIndex: 1000 }}>
          {status === 'failed' ? '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' : '지도 불러오는 중…'}
        </div>
      )}
    </div>
  );
}
