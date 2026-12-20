'use dom';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import type { VisitPoint } from '../domain/visits.ts';
import { ATTRIBUTION, createMap, JAPAN_CENTER, TILE_SUBDOMAINS, TILE_URL } from './mapBase.ts';
import { fontSize, space, palette } from './tokens.ts';

// 'use dom' 모듈은 기본 내보내기 하나만 둘 수 있어서 내보내지 않는다. 높이를 바꾸면 TripVisits.tsx의 embeddedMap도 함께 바꾼다.
const MAP_HEIGHT = 340;
const TILE = 256;

export type MapStop = VisitPoint & { number: number; label: string };

type Group = { first: MapStop; text: string; details: string };

/** 같은 자리의 방문을 하나의 핀으로 묶는다. */
function groupStops(stops: readonly MapStop[]): Group[] {
  const groups = new Map<string, MapStop[]>();
  for (const stop of stops) {
    const key = `${stop.longitude},${stop.latitude}`;
    groups.set(key, [...(groups.get(key) ?? []), stop]);
  }
  return [...groups.values()].map((group) => ({
    first: group[0],
    text: group.length > 1 ? `${group[0].number}+` : String(group[0].number),
    details: group.map(({ number, label }) => `${number}. ${label}`).join(' · '),
  }));
}

/** 지금 보이는 지도 타일을 캔버스에 직접 그린다(흑백). 지도 그림 저장에 쓴다. */
async function paintTiles(map: L.Map, paper: string, ratio: number): Promise<HTMLCanvasElement> {
  const size = map.getSize();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(size.x * ratio);
  canvas.height = Math.round(size.y * ratio);
  const g = canvas.getContext('2d');
  if (!g) throw new Error('그림을 만들지 못했어요.');
  g.fillStyle = paper;
  g.fillRect(0, 0, canvas.width, canvas.height);
  const zoom = Math.round(map.getZoom());
  const bounds = map.getPixelBounds();
  const origin = bounds.min!;
  const count = 2 ** zoom;
  const jobs: Promise<void>[] = [];
  for (let tx = Math.floor(origin.x / TILE); tx <= Math.floor(bounds.max!.x / TILE); tx += 1) {
    for (let ty = Math.floor(origin.y / TILE); ty <= Math.floor(bounds.max!.y / TILE); ty += 1) {
      if (ty < 0 || ty >= count) continue;
      const wrapped = ((tx % count) + count) % count;
      const url = TILE_URL.replace('{s}', TILE_SUBDOMAINS[(wrapped + ty) % TILE_SUBDOMAINS.length])
        .replace('{z}', String(zoom)).replace('{x}', String(wrapped)).replace('{y}', String(ty));
      jobs.push(new Promise<void>((resolve) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        const stop = setTimeout(resolve, 8000);
        image.onload = () => {
          clearTimeout(stop);
          g.drawImage(image, (tx * TILE - origin.x) * ratio, (ty * TILE - origin.y) * ratio, TILE * ratio, TILE * ratio);
          resolve();
        };
        image.onerror = () => { clearTimeout(stop); resolve(); };
        image.src = url;
      }));
    }
  }
  await Promise.all(jobs);
  // 흑백으로 바꾼다.
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    data[i] = data[i + 1] = data[i + 2] = gray;
  }
  g.putImageData(pixels, 0, 0);
  return canvas;
}

export default function TripVisitMap({ stops, accent, onAccent, paper, ink, onOpen, title, saveSignal, onImage, dom: _dom }: {
  stops: readonly MapStop[];
  accent: string;
  onAccent: string;
  /** 영수증 종이 색과 글자 색. 지도 바탕과 저장하는 그림에 쓴다. */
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
  const mapRef = useRef<L.Map | undefined>(undefined);
  const latest = useRef({ stops, accent, onAccent, paper, ink, title, onImage });
  latest.current = { stops, accent, onAccent, paper, ink, title, onImage };
  const [problem, setProblem] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    if (!container.current) return;
    setStatus('loading');
    const first = stops[0];
    const { map, layer, dispose } = createMap(container.current, first ? [first.latitude, first.longitude] : JAPAN_CENTER, first ? 15 : 4);
    mapRef.current = map;
    const timer = setTimeout(() => setStatus('failed'), 12000);
    layer.once('load', () => { clearTimeout(timer); setStatus('ready'); });

    const points = stops.map(({ latitude, longitude }) => [latitude, longitude] as L.LatLngTuple);
    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [56, 56], maxZoom: 16, animate: false });
      L.polyline(points, { color: accent, weight: 3, dashArray: '1 7', lineCap: 'round', interactive: false }).addTo(map);
    }
    for (const group of groupStops(stops)) {
      const pin = L.divIcon({
        className: '',
        iconSize: undefined,
        iconAnchor: [14, 14],
        html: `<button type="button" aria-label="${group.details.replace(/"/g, '&quot;')}" style="min-width:25px;height:25px;border-radius:20px;border:2px solid white;background:${accent};color:${onAccent};font:bold 12px monospace;padding:0 4px">${group.text}</button>`,
      });
      const popup = document.createElement('div');
      const text = document.createElement('div');
      text.textContent = group.details;
      const openButton = document.createElement('button');
      openButton.type = 'button';
      openButton.textContent = '구글 지도에서 열기';
      Object.assign(popup.style, { display: 'grid', gap: '6px', fontSize: '13px', maxWidth: '200px' });
      Object.assign(openButton.style, { minHeight: '32px', border: `1px solid ${accent}`, background: palette.white, color: palette.ink, font: 'inherit', padding: '4px 8px' });
      openButton.addEventListener('click', () => { void open.current(group.first.latitude, group.first.longitude); });
      popup.append(text, openButton);
      L.marker([group.first.latitude, group.first.longitude], { icon: pin }).bindPopup(popup, { offset: [0, -10] }).addTo(map);
    }
    return () => { clearTimeout(timer); mapRef.current = undefined; dispose(); };
  }, [stops, accent, onAccent, paper, ink]);

  // 지도 그림 저장: 지도 바탕에 번호 핀과 제목, 지도 출처를 직접 그려 넣는다. 위치가 그대로 보인다.
  useEffect(() => {
    const map = mapRef.current;
    if (saveSignal === 0 || !map) return;
    const { stops: points, accent: color, onAccent: textColor, paper, ink, title: heading, onImage: send } = latest.current;
    setProblem('');
    const draw = async () => {
      const ratio = 2;
      const source = await paintTiles(map, paper, ratio);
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
      g.fillText(ATTRIBUTION, center, height - edge - foot / 2);
      g.globalAlpha = 1;
      // 방문 순서 점선
      const pixels = points.map((stop) => map.latLngToContainerPoint([stop.latitude, stop.longitude]));
      if (pixels.length > 1) {
        g.beginPath();
        pixels.forEach((p, i) => { if (i === 0) g.moveTo(left + p.x * ratio, top + p.y * ratio); else g.lineTo(left + p.x * ratio, top + p.y * ratio); });
        g.strokeStyle = color;
        g.lineWidth = 3 * ratio;
        g.lineCap = 'round';
        g.setLineDash([1 * ratio, 7 * ratio]);
        g.stroke();
        g.setLineDash([]);
      }
      g.textAlign = 'center';
      for (const group of groupStops(points as MapStop[])) {
        const at = map.latLngToContainerPoint([group.first.latitude, group.first.longitude]);
        g.font = `bold ${Math.round(12 * ratio)}px monospace`;
        const half = Math.max(12.5 * ratio, g.measureText(group.text).width / 2 + 6 * ratio);
        const x = left + at.x * ratio;
        const y = top + at.y * ratio;
        const r = 12.5 * ratio, x0 = x - half, y0 = y - r;
        g.beginPath();
        g.moveTo(x0 + r, y0);
        g.arcTo(x0 + half * 2, y0, x0 + half * 2, y0 + r * 2, r);
        g.arcTo(x0 + half * 2, y0 + r * 2, x0, y0 + r * 2, r);
        g.arcTo(x0, y0 + r * 2, x0, y0, r);
        g.arcTo(x0, y0, x0 + half * 2, y0, r);
        g.closePath();
        g.fillStyle = color;
        g.fill();
        g.lineWidth = 2 * ratio;
        g.strokeStyle = palette.white;
        g.stroke();
        g.fillStyle = textColor;
        g.fillText(group.text, x, y);
      }
      return canvas.toDataURL('image/png');
    };
    draw().then((uri) => send(uri)).catch((error: unknown) => setProblem(error instanceof Error ? error.message : '지도 그림을 저장하지 못했어요.'));
  }, [saveSignal]);

  return (
    <div role="region" aria-label="영수증 방문 순서 지도" style={{ position: 'relative', width: '100%', height: MAP_HEIGHT, background: paper }}>
      <div ref={container} style={{ position: 'absolute', inset: 0, background: paper }} />
      {status !== 'ready' && (
        <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          pointerEvents: 'none', color: palette.mapInk, fontSize: fontSize.body, zIndex: 1000 }}>
          {status === 'failed' ? '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' : '지도 불러오는 중…'}
        </div>
      )}
      {problem && (
        <div role="alert" style={{ position: 'absolute', left: 8, right: 8, bottom: 28, background: palette.white, color: palette.mapError, fontSize: fontSize.body, padding: space.sm, zIndex: 1000 }}>{problem}</div>
      )}
    </div>
  );
}
