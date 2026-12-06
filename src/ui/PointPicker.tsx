'use dom';

import { useEffect, useRef, useState } from 'react';
import { AttributionControl, Map as MapLibre, Marker, NavigationControl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// 'use dom' 모듈은 기본 내보내기 하나만 둘 수 있다. 높이를 바꾸면 EntryForm.tsx의 pickerMap도 함께 바꾼다.
const HEIGHT = 300;

/** 지도를 눌러 위치를 고른다. 고른 위치는 onPick으로 앱에 알린다(휴대폰에서는 앱이 실행하는 동작). */
export default function PointPicker({ start, accent, onPick, dom: _dom }: {
  /** 처음 보여 줄 위치. 없으면 일본 전체. */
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
    if (navigator.onLine === false) {
      setStatus('failed');
      return;
    }
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: container.current,
        style: 'https://tiles.openfreemap.org/styles/positron',
        center: start ? [start.longitude, start.latitude] : [137.5, 36.4],
        zoom: start ? 14 : 4.4,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: true,
        attributionControl: false,
      });
    } catch {
      setStatus('failed');
      return;
    }
    const timer = setTimeout(() => setStatus('failed'), 12000);
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    let marker: Marker | undefined;
    map.once('load', () => {
      clearTimeout(timer);
      setStatus('ready');
    });
    map.on('click', ({ lngLat }) => {
      if (marker) marker.setLngLat(lngLat);
      else {
        const pin = document.createElement('div');
        Object.assign(pin.style, {
          width: '22px', height: '22px', borderRadius: '50%', border: '3px solid white', backgroundColor: accent,
        });
        marker = new Marker({ element: pin }).setLngLat(lngLat).addTo(map);
      }
      void pick.current(lngLat.lat, lngLat.lng);
    });
    return () => { clearTimeout(timer); map.remove(); };
  }, [start, accent]);

  return (
    <div role="region" aria-label="위치 고르기 지도" style={{ position: 'relative', width: '100%', height: HEIGHT, background: '#e8e7e2' }}>
      <div ref={container} style={{ position: 'absolute', inset: 0 }} />
      {status !== 'ready' && (
        <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          pointerEvents: 'none', color: '#292722', fontSize: 13 }}>
          {status === 'failed' ? '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' : '지도 불러오는 중…'}
        </div>
      )}
    </div>
  );
}
