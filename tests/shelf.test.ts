import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultLayout } from '../src/domain/layout.ts';
import { deserialize, initialState, serialize, type SavedState } from '../src/domain/saved.ts';
import { listTrips, openTrip, pinnedTrip, startTrip, tripPhotoIds } from '../src/domain/shelf.ts';

const first: SavedState = {
  ...initialState,
  mode: 'mono',
  events: [
    { id: 'a', kind: 'spend', currency: 'JPY', date: '2027-01-10', amount: 1200, method: 'cash' },
    { id: 'b', kind: 'spend', currency: 'KRW', date: '2026-12-01', amount: 90000, method: 'card', prepaid: true },
  ],
  trip: { startDate: '', endDate: '', title: '오사카' },
};

test('새 여행을 만들면 지금 여행은 사진과 함께 보관하고 설정은 이어 쓴다', () => {
  // 배치를 적지 않은 예전 사진도 처음 여행에 남는다.
  const next: SavedState = { ...first, ...startTrip(first, ['old'], 'second') };
  assert.equal(next.tripId, 'second');
  assert.equal(next.mode, 'mono');
  assert.deepEqual(next.events, []);
  assert.deepEqual(tripPhotoIds(next, ['old', 'new']), ['new']);

  const back: SavedState = { ...next, ...openTrip(next, 'first', ['old']) };
  assert.deepEqual(back.events, first.events);
  assert.deepEqual(back.photoLayouts, { old: defaultLayout });
  // 아무것도 적지 않은 새 여행은 남기지 않는다.
  assert.deepEqual(back.shelf, []);
});

test('빈 여행에서는 새 여행을 더 만들지 않는다', () => {
  assert.deepEqual(startTrip(initialState, [], 'x'), {});
  assert.deepEqual(listTrips(initialState, []), { current: null, past: [] });
});

test('목록에는 제목, 날짜, 사전비용을 합친 지출이 나온다', () => {
  const next: SavedState = { ...first, ...startTrip(first, [], 'second') };
  const [card] = listTrips(next, []).past;
  assert.deepEqual(card, { id: 'first', title: '오사카', first: '2027-01-10', last: '2027-01-10', dayCount: 1, yen: 1200, won: 90000 });
});

test('보관한 여행도 저장하고 되살리며, 읽을 수 없으면 전체를 버리지 않게 알린다', () => {
  const next: SavedState = { ...first, ...startTrip(first, [], 'second') };
  assert.deepEqual(deserialize(serialize(next)), next);
  assert.equal(deserialize(JSON.stringify({ version: 1, events: [], shelf: [{ id: 'x', events: [{}] }] })), null);
});

test('고정한 여행은 보관한 뒤에도 찾고, 없어졌으면 고정이 풀린 것으로 본다', () => {
  const pinned: SavedState = { ...first, pinnedId: 'first' };
  assert.equal(pinnedTrip(pinned), 'first');
  assert.equal(pinnedTrip({ ...pinned, ...startTrip(pinned, [], 'second') }), 'first');
  assert.equal(pinnedTrip({ ...pinned, pinnedId: 'gone' }), null);
  assert.equal(pinnedTrip(first), null);
});
