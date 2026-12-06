import assert from 'node:assert/strict';
import { test } from 'node:test';

import { WHOLE } from '../src/domain/cut.ts';
import type { Receipt } from '../src/domain/receipts.ts';
import { visitPointFromExif, visitsOf } from '../src/domain/visits.ts';

test('동선은 입력한 시각을 우선하고 촬영 시각과 위치도 표시한다', () => {
  const captured = new Date(2026, 11, 6, 10, 15).getTime();
  const photoId = `stored-t${captured}.jpg`;
  const expense = { kind: 'spend', date: '2026-12-06', amount: 500, currency: 'JPY', method: 'cash' } as const;
  const receipts: Receipt[] = [
    { event: { ...expense, id: 'unknown' }, cut: { photoId: 'other', store: WHOLE, total: WHOLE } },
    { event: { ...expense, id: 'captured' }, cut: { photoId, store: WHOLE, total: WHOLE } },
    { event: { ...expense, id: 'manual', time: '09:30' }, cut: { photoId, store: WHOLE, total: WHOLE } },
  ];
  const point = { latitude: 34.69, longitude: 135.5 };
  const visits = visitsOf(receipts, { [photoId]: point });
  assert.deepEqual(visits.map(({ id, time }) => [id, time]), [['manual', '09:30'], ['captured', '10:15'], ['unknown', undefined]]);
  assert.deepEqual(visits[1].point, point);
});

test('사진의 GPS 방향을 적용하고 잘못된 좌표는 비운다', () => {
  assert.deepEqual(visitPointFromExif({ GPSLatitude: 33, GPSLatitudeRef: 'S', GPSLongitude: 72, GPSLongitudeRef: 'W' }),
    { latitude: -33, longitude: -72 });
  assert.equal(visitPointFromExif({ GPSLatitude: 100, GPSLongitude: 135 }), undefined);
});
