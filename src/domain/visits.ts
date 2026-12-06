import { photoStamp } from './photoTime.ts';
import type { Receipt } from './receipts.ts';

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

export function visitsOf(receipts: readonly Receipt[], points: Readonly<Record<string, VisitPoint>>) {
  return receipts.map(({ event, cut }) => {
    const stamp = photoStamp(cut.photoId);
    const time = event.time || (stamp?.endsWith('찍음') ? stamp.slice(11, 16) : undefined);
    return { id: event.id, date: event.date, time, label: event.memo?.trim() || '영수증', point: points[cut.photoId] };
  }).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99:99').localeCompare(b.time ?? '99:99'));
}
