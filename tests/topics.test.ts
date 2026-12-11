import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deserialize } from '../src/domain/saved.ts';
import { ME } from '../src/domain/split.ts';
import { formatMoney } from '../src/domain/countries.ts';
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
    { topic: 'food', amount: 2000, count: 2, cash: 2000, card: 0 },
    { topic: 'transit', amount: 1500, count: 1, cash: 1500, card: 0 },
    { topic: 'shopping', amount: 900, count: 1, cash: 900, card: 0 },
    { topic: 'none', amount: 5000, count: 1, cash: 5000, card: 0 },
  ]);
});

test('저장한 항목은 지출에서 정해진 값일 때만 읽는다', () => {
  const read = (event: object) => deserialize(JSON.stringify({ version: 1, events: [event] }))?.events[0] as Record<string, unknown>;
  const base = { kind: 'spend', date: '2027-01-10', currency: 'JPY', amount: 100, method: 'cash' };
  assert.equal(read({ ...base, topic: 'food' }).topic, 'food');
  assert.equal(read({ ...base, topic: 'pizza' }).topic, undefined);
  assert.equal(read({ kind: 'openingCash', date: '2027-01-10', currency: 'JPY', amount: 100, topic: 'food' }).topic, undefined);
});

test('직접 적은 항목은 이름 그대로 합계에 나오고, 잘못된 값은 걸러진다', async () => {
  const { customTopic, isSpendTopic, topicLabel, cleanTopicName } = await import('../src/domain/topics.ts');
  assert.equal(customTopic('  맛집  '), 'my:맛집');
  assert.equal(customTopic(''), undefined);
  assert.equal(cleanTopicName('가'.repeat(13)), undefined);
  assert.equal(topicLabel('my:맛집'), '맛집');
  assert.ok(isSpendTopic('my:선물'));
  assert.ok(!isSpendTopic('my:'));
  assert.ok(!isSpendTopic('my: 앞공백'));
  const totals = topicTotals([spend(1200, { topic: 'my:맛집' }), spend(800, { topic: 'my:맛집' }), spend(500, { topic: 'food' })], 'JPY');
  assert.deepEqual(totals.map((t) => [t.topic, t.amount, t.count]), [['my:맛집', 2000, 2], ['food', 500, 1]]);
  const restored = deserialize(JSON.stringify({ version: 1, myTopics: ['맛집', '맛집', '', 3, '가'.repeat(20), '선물'], events: [spend(900, { topic: 'my:선물' }), spend(100, { topic: 'my:' })] }));
  assert.ok(restored);
  assert.deepEqual(restored.myTopics, ['맛집', '선물']);
  assert.equal((restored.events[0] as { topic?: string }).topic, 'my:선물');
  assert.equal((restored.events[1] as { topic?: string }).topic, undefined);
});

test('항목마다 현금과 카드를 나눠 더한다', async () => {
  const { topicWayText } = await import('../src/domain/topics.ts');
  const [food, shop] = topicTotals([
    spend(1000, { topic: 'food', method: 'cash' }),
    spend(1500, { topic: 'food', method: 'card' }),
    spend(700, { topic: 'shopping', method: 'card' }),
  ], 'JPY');
  assert.deepEqual([food.topic, food.amount, food.cash, food.card], ['food', 2500, 1000, 1500]);
  assert.deepEqual([shop.cash, shop.card], [0, 700]);
  assert.equal(topicWayText(food, 'JPY'), `현금 ${formatMoney(1000, 'JPY')} · 카드 ${formatMoney(1500, 'JPY')}`);
  assert.equal(topicWayText(shop, 'JPY'), `카드 ${formatMoney(700, 'JPY')}`);
});
