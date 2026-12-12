import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addMemoryChange, addPackingChange, adoptMerged, appendReceiptPhotos, keepForLaterChange,
  reviewChange, setSettledChange, setSplitChange, toInboxChange, togglePackingChange,
} from '../src/domain/changes.ts';
import { MAX_MEMORIES, MAX_PACKING, initialState, type SavedState } from '../src/domain/saved.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const base = (extra: Partial<SavedState> = {}): SavedState => ({ ...initialState, ...extra });
const spend = (id: string, extra: object = {}) => ({ id, kind: 'spend', date: '2026-12-12', amount: 100, currency: 'JPY', method: 'cash', ...extra }) as WalletEvent;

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
  const events = [spend('a'), spend('b', { split: { payer: 'me', shares: { me: 50, f: 50 } }, settled: true })];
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
