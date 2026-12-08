import { photoStamp } from './photoTime.ts';
import type { Receipt } from './receipts.ts';
import type { WalletEvent } from './types.ts';

export type VisitPoint = { latitude: number; longitude: number };

export function isVisitPoint(value: unknown): value is VisitPoint {
  if (!value || typeof value !== 'object') return false;
  const { latitude, longitude } = value as Partial<VisitPoint>;
  return typeof latitude === 'number' && typeof longitude === 'number'
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
}

export function visitPointFromExif(exif?: Record<string, unknown> | null): VisitPoint | undefined {
  let latitude = exif?.GPSLatitude;
  let longitude = exif?.GPSLongitude;
  if (typeof latitude === 'number' && exif?.GPSLatitudeRef === 'S') latitude = -Math.abs(latitude);
  if (typeof longitude === 'number' && exif?.GPSLongitudeRef === 'W') longitude = -Math.abs(longitude);
  const point = { latitude, longitude };
  return isVisitPoint(point) ? point : undefined;
}

/** 일자별로 묶는다. 이미 날짜·시각 순으로 정렬된 방문을 받아 순서를 그대로 지키고, 번호는 그날 안에서 1부터 센다. */
export function visitsByDate<T extends { date: string }>(visits: readonly T[]): { date: string; items: (T & { number: number })[] }[] {
  const days: { date: string; items: (T & { number: number })[] }[] = [];
  for (const visit of visits) {
    const last = days[days.length - 1];
    const day = last && last.date === visit.date ? last : (days.push({ date: visit.date, items: [] }), days[days.length - 1]);
    day.items.push({ ...visit, number: day.items.length + 1 });
  }
  return days;
}

export type Visit = {
  id: string; date: string; time?: string; label: string; point?: VisitPoint;
  /** 위치를 저장하는 키. 영수증은 사진 id, 직접 입력 지출은 eventPointKey다. */
  pointKey?: string;
  /** 위치가 없어 아직 동선에 올리지 않은 직접 입력 지출 */
  off?: true;
};

/** 사진이 없는 직접 입력 지출의 위치는 사진 위치와 섞이지 않도록 이 키로 저장한다. */
export const eventPointKey = (eventId: string) => `event:${eventId}`;

const byTime = (a: Visit, b: Visit) => a.date.localeCompare(b.date) || (a.time ?? '99:99').localeCompare(b.time ?? '99:99');

/** 사진 없이 직접 적은 지출 가운데 위치를 등록한 것만 방문으로 본다. 사전비용은 현장에 간 것이 아니라 뺀다. */
export function manualVisitsOf(events: readonly WalletEvent[], cuts: Readonly<Record<string, unknown>>, points: Readonly<Record<string, VisitPoint>>): Visit[] {
  return events.flatMap((event) => {
    const point = event.kind === 'spend' && event.id ? points[eventPointKey(event.id)] : undefined;
    if (event.kind !== 'spend' || !event.id || event.prepaid || cuts[event.id] || !point) return [];
    return [{ id: event.id, date: event.date, time: event.time || undefined, label: event.memo?.trim() || '직접 입력 지출', point, pointKey: eventPointKey(event.id) }];
  });
}

/** 위치가 없어 동선에 오르지 않은 직접 입력 지출. 동선 보기에서 위치를 등록하면 동선에 오른다. */
export function unplacedSpendsOf(events: readonly WalletEvent[], cuts: Readonly<Record<string, unknown>>, points: Readonly<Record<string, VisitPoint>>): Visit[] {
  return events.flatMap((event) => {
    if (event.kind !== 'spend' || !event.id || event.prepaid || cuts[event.id] || points[eventPointKey(event.id)]) return [];
    return [{ id: event.id, date: event.date, time: event.time || undefined, label: event.memo?.trim() || '직접 입력 지출', pointKey: eventPointKey(event.id), off: true as const }];
  });
}

export const sortVisits = (visits: readonly Visit[]): Visit[] => [...visits].sort(byTime);

export function visitsOf(receipts: readonly Receipt[], points: Readonly<Record<string, VisitPoint>>): Visit[] {
  return receipts.map(({ event, cut }) => {
    const stamp = photoStamp(cut.photoId);
    const time = event.time || (stamp?.endsWith('찍음') ? stamp.slice(11, 16) : undefined);
    return { id: event.id, date: event.date, time, label: event.memo?.trim() || '영수증', point: points[cut.photoId], pointKey: cut.photoId };
  }).sort(byTime);
}
