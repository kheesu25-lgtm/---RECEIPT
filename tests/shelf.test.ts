import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultLayout } from '../src/domain/layout.ts';
import { deserialize, initialState, serialize, type SavedState } from '../src/domain/saved.ts';
import { dropTrip, listTrips, openTrip, pinnedTrip, startTrip, tripPhotoIds } from '../src/domain/shelf.ts';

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

test('관련 사진은 원래 여행에 남고 보관용 사진의 배치는 생기지 않는다', () => {
  const withArchive: SavedState = {
    ...first,
    inbox: ['receipt'],
    receiptPhotos: { receipt: ['meal', 'menu'] },
    photoLayouts: { meal: defaultLayout },
  };
  const ids = ['receipt', 'meal', 'menu'];
  const next: SavedState = { ...withArchive, ...startTrip(withArchive, ids, 'second') };
  assert.deepEqual(tripPhotoIds(next, [...ids, 'new']), ['new']);
  assert.deepEqual(new Set(dropTrip(next, 'first', ids, 'third').photoIds), new Set(ids));
  const back = { ...next, ...openTrip(next, 'first', ids) };
  assert.deepEqual(back.receiptPhotos, withArchive.receiptPhotos);
  assert.equal(back.photoLayouts.menu, undefined);
  assert.deepEqual(back.photoLayouts.meal, defaultLayout);
});

test('목록에는 제목, 날짜, 사전비용을 합친 지출이 나온다', () => {
  const next: SavedState = { ...first, ...startTrip(first, [], 'second') };
  const card = listTrips(next, []).current;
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

test('지난 여행을 지우면 그 여행의 사진만 함께 지울 목록에 오르고 고정도 풀린다', () => {
  const next: SavedState = { ...first, pinnedId: 'first', ...startTrip(first, ['old'], 'second') };
  const { change, photoIds } = dropTrip(next, 'first', ['old', 'new'], 'third');
  assert.deepEqual(photoIds, ['old']);
  assert.deepEqual(change, { shelf: [], pinnedId: null, currentId: null });
  assert.deepEqual(dropTrip(next, 'gone', [], 'third'), { change: {}, photoIds: [] });

  // 펼쳐 둔 여행을 지우면 보관한 여행과 그 사진은 남고 빈 여행이 자리를 잡는다.
  const loose: SavedState = { ...next, currentId: null };
  const now = dropTrip(loose, 'second', ['old', 'new'], 'third');
  assert.deepEqual(now.photoIds, ['new']);
  const after: SavedState = { ...loose, ...now.change };
  assert.equal(after.tripId, 'third');
  assert.equal(after.shelf.length, 1);
  assert.equal(after.pinnedId, 'first');

  // 등록한 지금 여행이 따로 있으면 그 여행을 펼친다.
  const back: SavedState = { ...next, ...dropTrip(next, 'second', ['old', 'new'], 'third').change };
  assert.equal(back.tripId, 'first');
  assert.deepEqual(back.shelf, []);
});
test('영수증을 열어 보아도 지금 여행은 등록한 여행 그대로다', () => {
  const second: SavedState = { ...first, ...startTrip(first, [], 'second') };
  // 새 여행을 만들어도 등록한 여행이 있으면 바뀌지 않는다.
  assert.equal(second.currentId, 'first');
  const looked: SavedState = { ...second, events: first.events, ...openTrip({ ...second, events: first.events }, 'first', []) };
  const list = listTrips(looked, []);
  assert.equal(list.current?.id, 'first');
  assert.deepEqual(list.past.map((card) => card.id), ['second']);
  const none = listTrips({ ...looked, currentId: null }, []);
  assert.equal(none.current, null);
  assert.equal(none.past.length, 2);
  // 등록한 여행이 없으면 새 여행이 지금 여행이 된다.
  assert.equal(startTrip({ ...looked, currentId: null }, [], 'third').currentId, 'third');
});

test('등록값이 없던 기록은 펼쳐 둔 여행을 지금 여행으로 읽는다', () => {
  const { currentId: _unused, ...old } = { ...first, tripId: 'kyoto' };
  assert.equal(deserialize(JSON.stringify({ version: 1, ...old }))?.currentId, 'kyoto');
  assert.equal(deserialize(serialize({ ...first, currentId: null }))?.currentId, null);
});
