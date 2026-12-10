'use dom';

import { useEffect, useRef, useState } from 'react';
import { AttributionControl, LngLatBounds, Map as MapLibre, Marker, NavigationControl, Popup } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import type { VisitPoint } from '../domain/visits.ts';

// 'use dom' 모듈은 기본 내보내기 하나만 둘 수 있어서 내보내지 않는다. 높이를 바꾸면 TripVisits.tsx의 embeddedMap도 함께 바꾼다.
const MAP_HEIGHT = 340;

export type MapStop = VisitPoint & { number: number; label: string };

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** 두 색을 섞는다. amount가 0이면 a, 1이면 b. #rrggbb만 받는다. */
function mix(a: string, b: string, amount: number) {
  const [x, y] = [channels(a), channels(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** 기본 지도(회색)를 영수증 색에 맞춘다. 종이 색을 바탕으로, 물은 포인트 색을 섞고, 길과 글자는 글자색을 섞는다. */
function tint(map: MapLibre, paper: string, ink: string, accent: string) {
  if (![paper, ink, accent].every((c) => /^#[0-9a-f]{6}$/i.test(c))) return;
  const water = mix(paper, accent, 0.28);
  const land = mix(paper, ink, 0.06);
  const road = mix(paper, ink, 0.22);
  const set = (id: string, name: string, value: string) => {
    try { map.setPaintProperty(id, name, value); } catch { /* 이 층에는 없는 속성 */ }
  };
  for (const layer of map.getStyle().layers) {
    const isWater = /water/i.test(layer.id);
    if (layer.type === 'background') set(layer.id, 'background-color', paper);
    else if (layer.type === 'fill') set(layer.id, 'fill-color', isWater ? water : land);
    else if (layer.type === 'line' && layer.id !== 'receipt-order') set(layer.id, 'line-color', isWater ? water : road);
    else if (layer.type === 'symbol') { set(layer.id, 'text-color', ink); set(layer.id, 'text-halo-color', paper); }
  }
}

export default function TripVisitMap({ stops, accent, onAccent, paper, ink, onOpen, title, saveSignal, onImage, dom: _dom }: {
  stops: readonly MapStop[];
  accent: string;
  onAccent: string;
  /** 영수증 종이 색과 글자 색. 지도 색을 여기에 맞춘다. */
  paper: string;
  ink: string;
  /** 핀의 장소를 구글 지도에서 연다. 휴대폰에서는 앱이 실행하는 동작으로 전달된다. */
  onOpen: (latitude: number, longitude: number) => Promise<void>;
  /** 저장하는 그림 위에 적는 제목 (예: 1일차 · 2026-12-20) */
  title: string;
  /** 값이 바뀔 때마다 지금 보이는 지도를 그림으로 만들어 onImage로 보낸다. 0은 무시한다. */
  saveSignal: number;
  /** 만든 PNG(data URI)를 받는다. 실패하면 던진 글이 화면에 보인다. */
  onImage: (dataUri: string) => Promise<void>;
  dom?: import('expo/dom').DOMProps;
}) {
  const container = useRef<HTMLDivElement>(null);
  const open = useRef(onOpen);
  open.current = onOpen;
  const mapRef = useRef<MapLibre | undefined>(undefined);
  const latest = useRef({ stops, accent, onAccent, paper, ink, title, onImage });
  latest.current = { stops, accent, onAccent, paper, ink, title, onImage };
  const [problem, setProblem] = useState('');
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
        // 지도를 그림으로 저장하려고 그린 화면을 지우지 않고 남긴다.
        preserveDrawingBuffer: true,
      });
      mapRef.current = map;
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
      tint(map, paper, ink, accent);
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
    return () => { clearTimeout(timer); mapRef.current = undefined; map.remove(); };
  }, [stops, accent, onAccent, paper, ink]);

  // 지도 그림 저장: 지도 바탕에 번호 핀과 제목, 지도 출처를 직접 그려 넣는다. 위치가 그대로 보인다.
  useEffect(() => {
    const map = mapRef.current;
    if (saveSignal === 0 || !map) return;
    const { stops: points, accent: color, onAccent: textColor, paper, ink, title: heading, onImage: send } = latest.current;
    setProblem('');
    const draw = () => {
      const source = map.getCanvas();
      const ratio = source.width / Math.max(1, source.clientWidth);
      // 우표 모양: 가장자리에 톱니(구멍)가 있는 종이에 지도를 넣고, 위에 제목, 아래에 이름을 적는다.
      const edge = Math.round(26 * ratio);
      const head = Math.round(62 * ratio);
      const foot = Math.round(40 * ratio);
      const width = source.width + edge * 2;
      const height = source.height + edge * 2 + head + foot;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const g = canvas.getContext('2d');
      if (!g) throw new Error('그림을 만들지 못했어요.');
      g.fillStyle = paper;
      g.fillRect(0, 0, width, height);
      // 톱니: 네 변을 따라 같은 간격으로 종이를 동그랗게 파낸다.
      const hole = 6 * ratio;
      g.globalCompositeOperation = 'destination-out';
      const perforate = (length: number, at: (position: number) => [number, number]) => {
        const count = Math.max(2, Math.round(length / (16 * ratio)));
        for (let i = 0; i <= count; i += 1) {
          const [x, y] = at((length * i) / count);
          g.beginPath();
          g.arc(x, y, hole, 0, Math.PI * 2);
          g.fill();
        }
      };
      perforate(width, (p) => [p, 0]);
      perforate(width, (p) => [p, height]);
      perforate(height, (p) => [0, p]);
      perforate(height, (p) => [width, p]);
      g.globalCompositeOperation = 'source-over';
      // 안쪽 테두리와 지도
      const left = edge;
      const top = edge + head;
      g.drawImage(source, left, top);
      g.lineWidth = 2 * ratio;
      g.strokeStyle = color;
      g.strokeRect(left - ratio, top - ratio, source.width + 2 * ratio, source.height + 2 * ratio);
      g.strokeStyle = ink;
      g.lineWidth = ratio;
      g.strokeRect(edge - 8 * ratio, edge - 8 * ratio, width - (edge - 8 * ratio) * 2, height - (edge - 8 * ratio) * 2);
      // 글씨는 모두 가운데로 맞춘다: 위에 작은 `RECEIPT CUT`, 그 아래 제목, 맨 아래 지도 출처.
      const center = width / 2;
      const korean = "'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillStyle = ink;
      g.globalAlpha = 0.65;
      g.font = `${Math.round(10 * ratio)}px monospace`;
      g.fillText('R E C E I P T   C U T', center, edge + head * 0.24);
      g.globalAlpha = 1;
      g.font = `bold ${Math.round(20 * ratio)}px ${korean}`;
      g.fillText(heading, center, edge + head * 0.62);
      g.globalAlpha = 0.7;
      g.font = `${Math.round(9 * ratio)}px sans-serif`;
      g.fillText('© OpenFreeMap © OpenMapTiles Data from OpenStreetMap', center, height - edge - foot / 2);
      g.globalAlpha = 1;
      const groups = new Map<string, MapStop[]>();
      for (const stop of points) {
        const key = `${stop.longitude},${stop.latitude}`;
        groups.set(key, [...(groups.get(key) ?? []), stop]);
      }
      g.textAlign = 'center';
      for (const group of groups.values()) {
        const first = group[0];
        const at = map.project([first.longitude, first.latitude]);
        const text = group.length > 1 ? `${first.number}+` : String(first.number);
        g.font = `bold ${Math.round(12 * ratio)}px monospace`;
        const half = Math.max(12.5 * ratio, g.measureText(text).width / 2 + 6 * ratio);
        const x = left + at.x * ratio;
        const y = top + at.y * ratio;
        g.beginPath();
        g.roundRect(x - half, y - 12.5 * ratio, half * 2, 25 * ratio, 12.5 * ratio);
        g.fillStyle = color;
        g.fill();
        g.lineWidth = 2 * ratio;
        g.strokeStyle = '#ffffff';
        g.stroke();
        g.fillStyle = textColor;
        g.fillText(text, x, y);
      }
      return canvas.toDataURL('image/png');
    };
    // 타일을 다 그린 다음에 찍는다.
    const run = () => {
      try {
        void send(draw()).catch((error: unknown) => setProblem(error instanceof Error ? error.message : '지도 그림을 저장하지 못했어요.'));
      } catch (error) {
        setProblem(error instanceof Error ? error.message : '지도 그림을 만들지 못했어요.');
      }
    };
    if (map.loaded() && !map.isMoving()) run();
    else map.once('idle', run);
  }, [saveSignal]);

  return (
    <div role="region" aria-label="영수증 방문 순서 지도" style={{ position: 'relative', width: '100%', height: MAP_HEIGHT, background: '#e8e7e2' }}>
      <div ref={container} style={{ position: 'absolute', inset: 0 }} />
      {status !== 'ready' && (
        <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          pointerEvents: 'none', color: '#292722', fontSize: 13 }}>
          {status === 'failed' ? '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' : '지도 불러오는 중…'}
        </div>
      )}
      {problem && (
        <div role="alert" style={{ position: 'absolute', left: 8, right: 8, bottom: 28, background: '#fff', color: '#a02020', fontSize: 12, padding: 6 }}>{problem}</div>
      )}
    </div>
  );
}
