import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addMemoryChange, addPackingChange, adoptMerged, appendReceiptPhotos, applyGachaEdit, applyRowEdit, eventRemoval, keepForLaterChange,
  periodProblem, putBack, reviewChange, setSettledChange, setSplitChange, toInboxChange, togglePackingChange, without,
} from '../src/domain/edits.ts';
import { MAX_MEMORIES, MAX_PACKING, initialState, type SavedState } from '../src/domain/saved.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const spend = (id: string, extra: Partial<WalletEvent> = {}): WalletEvent =>
  ({ id, kind: 'spend', date: '2026-12-12', amount: 1000, currency: 'JPY', method: 'cash', memo: '라멘', ...extra }) as WalletEvent;
const withEvents = (events: WalletEvent[], extra: Partial<SavedState> = {}): SavedState => ({ ...initialState, events, ...extra });

test('putBack은 자리에 끼우고, 목록이 짧으면 맨 뒤에 둔다', () => {
  assert.deepEqual(putBack(['a', 'c'], 'b', 1), ['a', 'b', 'c']);
  assert.deepEqual(putBack(['a'], 'z', 9), ['a', 'z']);
  assert.deepEqual(without({ a: 1, b: 2 }, 'a'), { b: 2 });
});

test('일정 줄 고치기: 시각은 바꾸고 이름은 있을 때만 바꾼다', () => {
  const plans = [{ id: 'p1', date: '2026-12-12', title: '공항', time: '09:00' }];
  const target = { plan: plans[0] } as never;
  const changed = applyRowEdit({ plans, events: [] } as never, target, { time: '10:30' });
  assert.equal((changed.plans as { time: string; title: string }[])[0].time, '10:30');
  assert.equal((changed.plans as { time: string; title: string }[])[0].title, '공항');
  const renamed = applyRowEdit({ plans, events: [] } as never, target, { time: '10:30', name: '체크인' });
  assert.equal((renamed.plans as { title: string }[])[0].title, '체크인');
});

test('지출 줄 고치기: 이름·금액·항목·면세를 바꾸고 비우면 지운다', () => {
  const event = spend('e1', { topic: 'food' as never, taxFree: true } as never);
  const edited = applyRowEdit(withEvents([event]), { event }, { time: '12:00', amount: 1500, name: '', topic: null, taxFree: false, method: 'card' });
  const row = edited.events![0] as Record<string, unknown>;
  assert.equal(row.time, '12:00');
  assert.equal(row.amount, 1500);
  assert.equal(row.method, 'card');
  assert.ok(!('memo' in row) && !('topic' in row) && !('taxFree' in row));
  // 시각이 빈 글자면 시각을 지운다.
  const cleared = applyRowEdit(withEvents([{ ...event, time: '09:00' } as never]), { event: { ...event, time: '09:00' } as never }, { time: '' });
  assert.ok(!('time' in (cleared.events![0] as object)));
});

test('환전 줄 금액만 고치면 지금 환율 그대로 낸 원화를 다시 계산한다', () => {
  const exchange = { id: 'x1', kind: 'exchange', date: '2026-12-10', amount: 10000, currency: 'JPY', krw: 93000 } as WalletEvent;
  const edited = applyRowEdit(withEvents([exchange]), { event: exchange }, { time: '', amount: 20000 });
  const row = edited.events![0] as { amount: number; krw: number };
  assert.equal(row.amount, 20000);
  assert.equal(row.krw, 186000);
  const byRate = applyRowEdit(withEvents([exchange]), { event: exchange }, { time: '', rate: 9.5 });
  assert.equal((byRate.events![0] as { krw: number; rate: number }).rate, 9.5);
});

test('가챠 고치기는 id를 지키고 시각을 붙인다', () => {
  const old = spend('g1');
  const next = spend('', { amount: 600 });
  const edited = applyGachaEdit(withEvents([old]), old, next, '14:00');
  const row = edited.events![0] as { id: string; amount: number; time: string };
  assert.deepEqual([row.id, row.amount, row.time], ['g1', 600, '14:00']);
});

test('기간 바꾸기: 기록이 있는 날짜가 빠지면 이유를 돌려준다', () => {
  const state = withEvents([spend('e1', { date: '2026-12-13' })]);
  assert.equal(periodProblem(state, ['2026-12-13'], { startDate: '2026-12-12', endDate: '2026-12-14' }), undefined);
  assert.match(periodProblem(state, ['2026-12-13'], { startDate: '2026-12-14', endDate: '2026-12-15' }) ?? '', /날짜를 포함/);
});

test('기록 지우기와 되돌리기는 자리와 딸린 값을 되살린다', () => {
  const a = spend('a'), b = spend('b'), c = spend('c');
  const cut = { photoId: 'photo-b' } as never;
  const state = withEvents([a, b, c], { cuts: { b: cut }, visitPoints: { 'event:b': { latitude: 1, longitude: 2 } as never } });
  const { remove, restore } = eventRemoval(state, b);
  const removed = { ...state, ...remove(state) };
  assert.deepEqual(removed.events.map((e) => e.id), ['a', 'c']);
  assert.ok(!('b' in removed.cuts) && !('event:b' in removed.visitPoints));
  assert.ok(removed.inbox.includes('photo-b'));
  const back = { ...removed, ...restore(removed) };
  assert.deepEqual(back.events.map((e) => e.id), ['a', 'b', 'c']);
  assert.deepEqual(back.cuts.b, cut);
  assert.ok(!back.inbox.includes('photo-b'));
  assert.ok('event:b' in back.visitPoints);
});

const base = (extra: Partial<SavedState> = {}): SavedState => ({ ...initialState, ...extra });
const sharedSpend = (id: string, extra: object = {}) => ({ id, kind: 'spend', date: '2026-12-12', amount: 100, currency: 'JPY', method: 'cash', ...extra }) as WalletEvent;

test('정리할 영수증에 두기는 중복 없이 한 번만 넣는다', () => {
  assert.deepEqual(toInboxChange({ inbox: ['a'] }, 'b').inbox, ['a', 'b']);
  assert.deepEqual(toInboxChange({ inbox: ['a'] }, 'a').inbox, ['a']);
});

test('딸린 장 더하기: 이어진 장이면 이어 붙이기 대상에도 적는다', () => {
  const current = { receiptPhotos: { p: ['x'] }, receiptPages: {} as Record<string, string[]> };
  const pages = appendReceiptPhotos(current, 'p', ['y'], true);
  assert.deepEqual(pages.receiptPhotos, { p: ['x', 'y'] });
  assert.deepEqual(pages.receiptPages, { p: ['y'] });
  const only = appendReceiptPhotos(current, 'q', ['z'], false);
  assert.deepEqual(only.receiptPhotos, { p: ['x'], q: ['z'] });
  assert.ok(!('receiptPages' in only));
});

test('합친 사진 확정: 원본은 정리하고 원래 뒷면 사진만 합친 사진으로 옮긴다', () => {
  const state = base({
    receiptPhotos: { first: ['menu', 'page2'] }, receiptPages: { first: ['page2'] },
    photoLayouts: { first: {} as never, page2: {} as never, other: {} as never },
    inbox: ['first', 'keep'], inboxFrames: { first: { x: 0, y: 0, w: 1, h: 1 } as never },
    visitPoints: { first: { latitude: 1, longitude: 2 } as never },
  });
  const change = adoptMerged(state, 'merged', { firstId: 'first', originals: ['first', 'page2'] });
  assert.deepEqual(change.receiptPhotos, { merged: ['menu'] });
  assert.deepEqual(change.receiptPages, {});
  assert.deepEqual(Object.keys(change.photoLayouts!), ['other']);
  assert.deepEqual(change.inbox, ['keep']);
  assert.deepEqual(change.inboxFrames, {});
  assert.deepEqual(Object.keys(change.visitPoints!), ['merged']);
});

test('나중에 정리하기: 전체 틀이면 틀 기록을 지우고, 기울거나 잘렸으면 남긴다', () => {
  const state = base({ inbox: [] });
  const whole = keepForLaterChange(state, 'p', { x: 0, y: 0, w: 1, h: 1 });
  assert.deepEqual(whole.inbox, ['p']);
  assert.deepEqual(whole.inboxFrames, {});
  const cropped = keepForLaterChange(state, 'p', { x: 0.1, y: 0.1, w: 0.5, h: 0.5 });
  assert.deepEqual(cropped.inboxFrames, { p: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 } });
});

test('나누기와 정산 표시', () => {
  const events = [sharedSpend('a'), sharedSpend('b', { split: { payer: 'me', shares: { me: 50, f: 50 } }, settled: true })];
  const split = setSplitChange({ events }, 'a', { payer: 'me', shares: { me: 100 } });
  assert.deepEqual((split.events![0] as { split: unknown }).split, { payer: 'me', shares: { me: 100 } });
  const settled = setSettledChange({ events }, 'a', true);
  assert.equal((settled.events![0] as { settled?: boolean }).settled, undefined);
  const cleared = setSettledChange({ events }, 'b', false);
  assert.equal((cleared.events![1] as { settled?: boolean }).settled, undefined);
});

test('준비물·기억·후기', () => {
  const packing = Array.from({ length: MAX_PACKING }, (_, i) => ({ id: String(i), text: 't', done: false }));
  assert.deepEqual(addPackingChange({ packing }, 'n', '여권'), {});
  assert.equal(addPackingChange({ packing: [] }, 'n', '여권').packing![0].text, '여권');
  assert.equal(togglePackingChange({ packing: [{ id: '1', text: 'a', done: false }] }, '1').packing![0].done, true);
  const memories = Array.from({ length: MAX_MEMORIES }, (_, i) => ({ id: String(i), text: 't' }));
  assert.deepEqual(addMemoryChange({ memories }, 'n', '좋았다'), {});
  assert.equal(addMemoryChange({ memories: [] }, 'n', '좋았다').memories![0].text, '좋았다');
  const trip = { startDate: '', endDate: '', review: '옛', rating: 3 };
  assert.deepEqual(reviewChange({ trip }, '', undefined).trip, { startDate: '', endDate: '' });
  assert.deepEqual(reviewChange({ trip }, '새', 5).trip, { startDate: '', endDate: '', review: '새', rating: 5 });
});
