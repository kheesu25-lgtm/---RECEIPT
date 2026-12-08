import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deserialize } from '../src/domain/saved.ts';
import { ME } from '../src/domain/split.ts';
import { topicTotals } from '../src/domain/topics.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const spend = (amount: number, extra: object = {}): WalletEvent =>
  ({ kind: 'spend', date: '2027-01-10', currency: 'JPY', amount, method: 'cash', ...extra }) as WalletEvent;

test('항목별로 내 몫만 더하고, 많이 쓴 순에 미분류는 맨 뒤다', () => {
  const totals = topicTotals([
    spend(1200, { topic: 'food' }),
    spend(800, { topic: 'food' }),
    spend(3000, { topic: 'transit', split: { payer: ME, shares: { [ME]: 1, a: 1 } } }),
    spend(5000),
    spend(900, { gacha: { unitPrice: 300, count: 3 } }),
    spend(40000, { prepaid: true, category: 'lodging' }),
    spend(500, { topic: 'shopping', split: { payer: 'a', shares: { a: 1 } } }),
  ], 'JPY');
  assert.deepEqual(totals, [
    { topic: 'food', amount: 2000, count: 2 },
    { topic: 'transit', amount: 1500, count: 1 },
    { topic: 'shopping', amount: 900, count: 1 },
    { topic: 'none', amount: 5000, count: 1 },
  ]);
});

test('저장한 항목은 지출에서 정해진 값일 때만 읽는다', () => {
  const read = (event: object) => deserialize(JSON.stringify({ version: 1, events: [event] }))?.events[0] as Record<string, unknown>;
  const base = { kind: 'spend', date: '2027-01-10', currency: 'JPY', amount: 100, method: 'cash' };
  assert.equal(read({ ...base, topic: 'food' }).topic, 'food');
  assert.equal(read({ ...base, topic: 'pizza' }).topic, undefined);
  assert.equal(read({ kind: 'openingCash', date: '2027-01-10', currency: 'JPY', amount: 100, topic: 'food' }).topic, undefined);
});
