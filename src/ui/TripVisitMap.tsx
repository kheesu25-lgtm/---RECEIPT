'use dom';

import { useEffect, useRef, useState } from 'react';
import { AttributionControl, LngLatBounds, Map as MapLibre, Marker, NavigationControl, Popup } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import type { VisitPoint } from '../domain/visits.ts';

// 'use dom' 모듈은 기본 내보내기 하나만 둘 수 있어서 내보내지 않는다. 높이를 바꾸면 TripVisits.tsx의 embeddedMap도 함께 바꾼다.
const MAP_HEIGHT = 340;

export type MapStop = VisitPoint & { number: number; label: string };

export default function TripVisitMap({ stops, accent, onAccent, onOpen, dom: _dom }: {
  stops: readonly MapStop[];
  accent: string;
  onAccent: string;
  /** 핀의 장소를 구글 지도에서 연다. 휴대폰에서는 앱이 실행하는 동작으로 전달된다. */
  onOpen: (latitude: number, longitude: number) => Promise<void>;
  dom?: import('expo/dom').DOMProps;
}) {
  const container = useRef<HTMLDivElement>(null);
  const open = useRef(onOpen);
  open.current = onOpen;
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    if (!container.current) return;
    if (navigator.onLine === false) {
      setStatus('failed');
      return;
    }
    setStatus('loading');
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: container.current,
        style: 'https://tiles.openfreemap.org/styles/positron',
        center: stops.length ? [stops[0].longitude, stops[0].latitude] : [137.5, 36.4],
        zoom: stops.length ? 15 : 4.4,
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
    // 출처 표시는 작은 (i) 단추로 접어 둬서 핀을 가리지 않게 한다. 누르면 펼쳐진다.
    map.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    map.once('load', () => {
      clearTimeout(timer);
      setStatus('ready');
      const coordinates = stops.map(({ longitude, latitude }) => [longitude, latitude] as [number, number]);
      if (coordinates.length > 1) {
        const bounds = coordinates.reduce((box, point) => box.extend(point), new LngLatBounds(coordinates[0], coordinates[0]));
        map.fitBounds(bounds, { padding: 56, maxZoom: 16, duration: 0 });
        map.addSource('receipt-stops', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } },
        });
        map.addLayer({
          id: 'receipt-order',
          type: 'line',
          source: 'receipt-stops',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': accent, 'line-width': 3, 'line-dasharray': [1, 2] },
        });
      }
      const groups = new Map<string, MapStop[]>();
      for (const stop of stops) {
        const key = `${stop.longitude},${stop.latitude}`;
        const group = groups.get(key);
        if (group) group.push(stop);
        else groups.set(key, [stop]);
      }
      for (const group of groups.values()) {
        const first = group[0];
        const pin = document.createElement('button');
        const details = group.map(({ number, label }) => `${number}. ${label}`).join(' · ');
        pin.type = 'button';
        pin.textContent = group.length > 1 ? `${first.number}+` : String(first.number);
        pin.setAttribute('aria-label', details);
        Object.assign(pin.style, {
          minWidth: '25px', height: '25px', borderRadius: '20px', border: '2px solid white',
          backgroundColor: accent, color: onAccent, font: 'bold 12px monospace', padding: '0 4px',
        });
        const popup = document.createElement('div');
        const title = document.createElement('div');
        title.textContent = details;
        const openButton = document.createElement('button');
        openButton.type = 'button';
        openButton.textContent = '구글 지도에서 열기';
        Object.assign(popup.style, { display: 'grid', gap: '6px', fontSize: '13px', maxWidth: '200px' });
        Object.assign(openButton.style, {
          minHeight: '32px', border: `1px solid ${accent}`, background: 'white', color: '#111', font: 'inherit', padding: '4px 8px',
        });
        openButton.addEventListener('click', () => { void open.current(first.latitude, first.longitude); });
        popup.append(title, openButton);
        new Marker({ element: pin }).setLngLat([first.longitude, first.latitude])
          .setPopup(new Popup({ offset: 16 }).setDOMContent(popup)).addTo(map);
      }
    });
    return () => { clearTimeout(timer); map.remove(); };
  }, [stops, accent, onAccent]);

  return (
    <div role="region" aria-label="영수증 방문 순서 지도" style={{ position: 'relative', width: '100%', height: MAP_HEIGHT, background: '#e8e7e2' }}>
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
