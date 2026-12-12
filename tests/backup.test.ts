import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backupTrips, makeBackup, readBackup, remapTripPhotos, tripsToRestore } from '../src/domain/backup.ts';
import { initialState } from '../src/domain/saved.ts';
import { tripPhotoIds } from '../src/domain/shelf.ts';

test('ZIP으로 사진과 이어 찍은 장, 위치, 여행 기록을 함께 복원한다', () => {
  const point = { latitude: 34.69, longitude: 135.5 };
  const state = {
    ...initialState,
    trip: { ...initialState.trip, title: '오사카' },
    inbox: ['first.jpg'],
    receiptPhotos: { 'first.jpg': ['next.jpg'] },
    receiptPages: { 'first.jpg': ['next.jpg'] },
    visitPoints: { 'first.jpg': point, 'event:1': point },
  };
  const ids = ['first.jpg', 'next.jpg'];
  const trips = backupTrips(state, ids);
  const photos = ids.map((id, i) => ({ id, bytes: new Uint8Array([i + 1]) }));
  const backup = readBackup(makeBackup('test-backup', trips, photos));
  assert.equal(backup.trips[0].trip.title, '오사카');
  assert.deepEqual([...backup.photos.values()], photos.map((photo) => photo.bytes));
  const [trip] = tripsToRestore(backup, []);
  const restored = remapTripPhotos(trip, new Map([['first.jpg', 'restored-first.jpg'], ['next.jpg', 'restored-next.jpg']]));
  assert.deepEqual(restored.inbox, ['restored-first.jpg']);
  assert.deepEqual(restored.receiptPages, { 'restored-first.jpg': ['restored-next.jpg'] });
  assert.deepEqual(restored.receiptPhotos, restored.receiptPages);
  assert.deepEqual(restored.visitPoints, { 'restored-first.jpg': point, 'event:1': point });
  assert.deepEqual(tripsToRestore(backup, [restored]), []);
  assert.deepEqual(tripsToRestore(backup, trips), []);
  assert.throws(() => makeBackup('test-backup', trips, photos.slice(0, 1)), /연결된 사진/);
  assert.throws(() => readBackup(Uint8Array.of(1, 2, 3)), /백업 파일을 읽을 수 없습니다/);
});

test('내 이름도 백업과 복원에 들어간다', () => {
  const state = { ...initialState, myName: '희수', members: [{ id: 'a', name: '민지' }], events: [{ id: 'e', kind: 'openingCash' as const, date: '2027-01-10', currency: 'JPY', amount: 1000 }] };
  const [trip] = tripsToRestore(readBackup(makeBackup('name-key', backupTrips(state, []), [])), []);
  assert.equal(trip.myName, '희수');
});

test('중단된 복원의 사진은 다른 여행에 배정하지 않는다', () => {
  const staged = '1797043200000-restore-0000-photo.jpg';
  assert.deepEqual(tripPhotoIds(initialState, [staged, 'existing.jpg']), ['existing.jpg']);
  assert.deepEqual(tripPhotoIds({ ...initialState, inbox: [staged] }, [staged]), [staged]);
});

test('기존 기기의 한글·공백 사진 이름도 ZIP 경로와 분리해 보존한다', () => {
  const id = '여행 영수증 1.jpg';
  const trips = backupTrips({ ...initialState, inbox: [id] }, [id]);
  const bytes = Uint8Array.of(255, 216, 255);
  const backup = readBackup(makeBackup('old-photo', trips, [{ id, bytes }]));
  assert.deepEqual(backup.trips[0].inbox, [id]);
  assert.deepEqual(backup.photos.get(id), bytes);
});
