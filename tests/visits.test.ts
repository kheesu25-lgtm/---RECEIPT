import assert from 'node:assert/strict';
import { test } from 'node:test';

import { WHOLE } from '../src/domain/cut.ts';
import type { Receipt } from '../src/domain/receipts.ts';
import { eventPointKey, manualVisitsOf, sortVisits, unplacedSpendsOf, visitPointFromExif, visitsByDate, visitsOf } from '../src/domain/visits.ts';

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

test('동선은 날짜별로 묶고 번호는 그날 안에서 1부터 센다', () => {
  const days = visitsByDate([
    { id: 'a', date: '2026-12-06', label: '아침' },
    { id: 'b', date: '2026-12-06', label: '점심' },
    { id: 'c', date: '2026-12-07', label: '공항' },
  ]);
  assert.deepEqual(days.map((day) => day.date), ['2026-12-06', '2026-12-07']);
  assert.deepEqual(days[0].items.map((item) => [item.id, item.number]), [['a', 1], ['b', 2]]);
  assert.deepEqual(days[1].items.map((item) => [item.id, item.number]), [['c', 1]]);
  assert.deepEqual(visitsByDate([]), []);
});

test('직접 적은 지출은 위치를 등록한 것만 동선에 올리고 사진 지출과 사전비용은 뺀다', () => {
  const point = { latitude: 35.68, longitude: 139.76 };
  const spend = (id: string, extra = {}) => ({ id, kind: 'spend' as const, date: '2026-12-06', currency: 'JPY', amount: 500, method: 'cash' as const, ...extra });
  const events = [
    spend('a', { memo: '편의점', time: '09:00' }),
    spend('b'),
    spend('c'),
    spend('d', { prepaid: true }),
  ];
  const points = { [eventPointKey('a')]: point, [eventPointKey('c')]: point, [eventPointKey('d')]: point };
  const visits = manualVisitsOf(events, { c: {} }, points);
  assert.deepEqual(visits.map((visit) => [visit.id, visit.label, visit.time]), [['a', '편의점', '09:00']]);
  assert.equal(visits[0].point, point);
  assert.equal(visits[0].pointKey, eventPointKey('a'));
  // 위치가 없는 직접 입력 지출은 동선 밖 목록으로, 위치를 등록할 키와 함께 준다.
  assert.deepEqual(unplacedSpendsOf(events, { c: {} }, points).map((v) => [v.id, v.pointKey, v.off]), [['b', eventPointKey('b'), true]]);
  assert.deepEqual(sortVisits([{ id: 'x', date: '2026-12-06', label: 'x' }, { id: 'y', date: '2026-12-06', time: '08:00', label: 'y' }]).map((v) => v.id), ['y', 'x']);
});
