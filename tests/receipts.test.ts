import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultStore, defaultTotal, intoFrame, isCut, isWhole, outOfFrame, WHOLE, type Rect } from '../src/domain/cut.ts';
import { pendingOf, receiptsOf } from '../src/domain/receipts.ts';
import { initialState, type SavedState } from '../src/domain/saved.ts';
import { openTrip, startTrip } from '../src/domain/shelf.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const spend = (id: string, date: string, time?: string): WalletEvent =>
  ({ id, kind: 'spend', date, time, currency: 'JPY', amount: 100, method: 'cash' });
const cut = (photoId: string) => ({ photoId, store: defaultStore, total: defaultTotal });

test('사진에서 오린 지출만 날짜와 시각 순으로 모은다', () => {
  const events = [spend('late', '2027-01-11'), spend('typed', '2027-01-10'), spend('noTime', '2027-01-10'), spend('noon', '2027-01-10', '12:00')];
  const cuts = { late: cut('a'), noTime: cut('b'), noon: cut('c') };
  assert.deepEqual(receiptsOf(events, cuts, ['a', 'b', 'c']).map((r) => r.event.id), ['noon', 'noTime', 'late']);
});

test('원본 사진이 없는 조각은 뺀다', () => {
  assert.deepEqual(receiptsOf([spend('x', '2027-01-10')], { x: cut('gone') }, ['a']), []);
});

test('정리할 영수증은 불러온 순서로, 사진이 남은 것만 보인다', () => {
  assert.deepEqual(pendingOf(['b', 'gone', 'a'], ['a', 'b']), ['b', 'a']);
});

test('정리할 영수증은 그 여행에 남는다', () => {
  const state: SavedState = { ...initialState, inbox: ['p1'] };
  const next: SavedState = { ...state, ...startTrip(state, ['p1'], 'second') };
  assert.deepEqual(next.inbox, []);
  const back: SavedState = { ...next, ...openTrip(next, 'first', ['p1']) };
  assert.deepEqual(back.inbox, ['p1']);
});
test('영수증 범위 안에서 고른 자리는 사진 전체의 자리로 바뀌고 되돌아온다', () => {
  const frame = { x: 0.25, y: 0.1, w: 0.5, h: 0.8 };
  const whole = outOfFrame({ x: 0.2, y: 0.5, w: 0.5, h: 0.1 }, frame);
  const close = (a: Rect, b: Rect) => (['x', 'y', 'w', 'h'] as const).forEach((k) => assert.ok(Math.abs(a[k] - b[k]) < 1e-9, k));
  close(whole, { x: 0.35, y: 0.5, w: 0.25, h: 0.08 });
  close(intoFrame(whole, frame), { x: 0.2, y: 0.5, w: 0.5, h: 0.1 });
  close(outOfFrame(defaultStore, WHOLE), defaultStore);
});

test('범위가 이상한 조각은 읽지 않는다', () => {
  const base = cut('a');
  assert.ok(isCut(base) && isCut({ ...base, frame: WHOLE }) && isWhole(WHOLE));
  assert.ok(!isCut({ ...base, frame: { x: 0, y: 0, w: 0, h: 1 } }));
});