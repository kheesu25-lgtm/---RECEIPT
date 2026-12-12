import assert from 'node:assert/strict';
import test from 'node:test';

import { billedShare, canBill, setBilled, totalNote, wonNote } from '../src/domain/billed.ts';
import { deserialize, initialState, serialize } from '../src/domain/saved.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const exchange: WalletEvent = { id: 'x', kind: 'exchange', date: '2027-01-30', currency: 'JPY', amount: 10_000, krw: 90_000 };
const card: WalletEvent = { id: 'c', kind: 'spend', method: 'card', date: '2027-01-31', currency: 'JPY', amount: 1_000 };
const cash: WalletEvent = { id: 'm', kind: 'spend', method: 'cash', date: '2027-01-31', currency: 'JPY', amount: 2_000 };

test('청구 원화를 적기 전에는 어림하고, 적으면 그 금액을 보인다', () => {
  assert.equal(wonNote([exchange, card], card), '약 ₩9,000');
  const [, billed] = setBilled([exchange, card], 'c', 9_420);
  assert.equal(wonNote([exchange, billed], billed), '청구 ₩9,420');
  const [, cleared] = setBilled([exchange, billed], 'c', null);
  assert.deepEqual(cleared, card);
});

test('환율 기록이 없어도 청구 원화는 보인다', () => {
  const [billed] = setBilled([card], 'c', 9_420);
  assert.equal(wonNote([card], card), null);
  assert.equal(wonNote([billed], billed), '청구 ₩9,420');
});

test('한 번 환전한 현금만 쓰면 실제 환전 결제액을 기준으로 표시한다', () => {
  const exchanged = { ...exchange, krw: 95_000 } as WalletEvent;
  assert.equal(wonNote([exchanged, cash], cash), '환전 기준 ₩19,000');
  assert.equal(totalNote([exchanged, cash], 'JPY', 2_000, [cash]), '환전 기준 ₩19,000');
  const sameRate = { ...exchanged, id: 'x2', amount: 5_000, krw: 47_500 } as WalletEvent;
  assert.equal(wonNote([exchanged, sameRate, cash], cash), '환전 기준 ₩19,000');
  const extra = { ...exchange, date: '2027-02-01', krw: 98_000 } as WalletEvent;
  // 쓴 뒤에 한 환전은 그 지출의 환산에 영향을 주지 않는다.
  assert.equal(wonNote([exchanged, cash, extra], cash), '환전 기준 ₩19,000');
  // 환전한 뒤에 쓴 돈은 그날까지 환전한 돈의 평균 환율로 계산한다.
  const later = { ...cash, id: 'm2', date: '2027-02-02' } as WalletEvent;
  assert.equal(wonNote([exchanged, extra, later], later), '환전 기준 ₩19,300');
});

test('카드 지출과 섞인 합계에서도 현금 지출은 환전 기록으로 계산한다', () => {
  const exchanged = { ...exchange, krw: 95_000 } as WalletEvent;
  const billedCard = { ...card, billed: 9_800 } as WalletEvent;
  assert.equal(totalNote([exchanged, billedCard, cash], 'JPY', 3_000, [billedCard, cash]), '약 ₩28,800');
});

test('합계는 청구분을 그대로 더하고 나머지만 어림한다', () => {
  const [billed] = setBilled([card], 'c', 9_420);
  const events = [exchange, billed, cash];
  assert.equal(totalNote(events, 'JPY', 3_000, [billed, cash]), '약 ₩27,420');
  assert.equal(totalNote(events, 'JPY', 1_000, [billed]), '청구 ₩9,420');
  assert.equal(totalNote([billed, cash], 'JPY', 3_000, [billed, cash]), null);
});

test('나눠 낸 카드 결제는 내 몫만, 친구 카드와 현금에는 적지 않는다', () => {
  const shared: WalletEvent = { ...card, billed: 9_000, split: { payer: 'me', shares: { me: 1, a: 1 } } } as WalletEvent;
  assert.equal(billedShare(shared), 4_500);
  assert.equal(canBill({ ...card, split: { payer: 'a', shares: { me: 1, a: 1 } } } as WalletEvent), false);
  assert.equal(canBill(cash), false);
});

test('저장한 청구 원화를 읽고 이상한 값은 버린다', () => {
  const read = (billed: unknown) =>
    deserialize(serialize({ ...initialState, events: [{ ...card, billed } as WalletEvent] }))?.events[0];
  assert.deepEqual(read(9_420), { ...card, billed: 9_420 });
  for (const bad of [-1, 0, 1.5, '9420']) assert.deepEqual(read(bad), card);
});
