import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildSplit, draftOf, isInUse, ME, myNameProblem, myShareOf, nameProblem, settleSplits, sharesOf, splitNote } from '../src/domain/split.ts';
import type { WalletEvent } from '../src/domain/types.ts';
import { runWallet } from '../src/domain/wallet.ts';

const members = [{ id: 'a', name: '민지' }, { id: 'b', name: '준호' }];
const spend = (amount: number, payer: string, shares: Record<string, number>) =>
  ({ id: `${payer}${amount}`, kind: 'spend' as const, date: '2027-01-10', currency: 'JPY', amount, method: 'cash' as const, split: { payer, shares } });

test('똑같이 나누고 남는 1엔은 낸 사람이 맡는다', () => {
  assert.deepEqual(sharesOf(spend(1000, 'a', { [ME]: 1, a: 1, b: 1 })), { a: 334, [ME]: 333, b: 333 });
  assert.deepEqual(sharesOf(spend(-1000, 'a', { [ME]: 1, a: 1, b: 1 })), { a: -334, [ME]: -333, b: -333 });
});

test('서로 낸 돈을 상계해 주고받을 돈을 계산한다', () => {
  const [result] = settleSplits([spend(3000, ME, { [ME]: 1, a: 1, b: 1 }), spend(600, 'a', { [ME]: 1, a: 1 })]);
  assert.equal(result.total, 3600);
  assert.equal(result.mine, 1300);
  assert.deepEqual(result.transfers, [{ from: 'b', to: ME, amount: 1000 }, { from: 'a', to: ME, amount: 700 }]);
});

test('지출에는 내 몫만 더하고 현금은 실제로 낸 만큼 줄인다', () => {
  const events: WalletEvent[] = [
    { kind: 'openingCash', date: '2027-01-10', currency: 'JPY', amount: 10000 },
    spend(3000, ME, { [ME]: 1, a: 1 }),
    spend(2000, 'a', { [ME]: 1, a: 1 }),
  ];
  const wallet = runWallet(events).get('JPY')!;
  assert.equal(wallet.cashSpent, 2500);
  assert.equal(wallet.balance, 7000);
  assert.equal(wallet.lentCash, 1500);
  assert.equal(wallet.borrowedCash, 1000);
  assert.equal(myShareOf(spend(900, ME, { a: 1 })), 0);
});

test('금액을 직접 나누면 합이 맞아야 하고 다시 열어도 그대로다', () => {
  const draft = { payer: ME, among: [ME, 'a'], fixed: { [ME]: '700', a: '200' } };
  assert.ok('error' in buildSplit(draft, 1000, 'JPY'));
  const made = buildSplit({ ...draft, fixed: { [ME]: '700', a: '300' } }, 1000, 'JPY');
  assert.ok('split' in made && made.split);
  const event = { ...spend(1000, ME, {}), split: made.split };
  assert.deepEqual(sharesOf(event), { [ME]: 700, a: 300 });
  assert.deepEqual(draftOf(members, event).fixed, { [ME]: '700', a: '300' });
});

test('나 혼자 쓴 것은 나누기로 남기지 않고, 이름이 올라 있는 친구는 사용 중이다', () => {
  assert.deepEqual(buildSplit({ payer: ME, among: [ME], fixed: null }, 500, 'JPY'), { split: undefined });
  assert.ok('error' in buildSplit({ payer: ME, among: [], fixed: null }, 500, 'JPY'));
  const events = [spend(500, 'a', { [ME]: 1 })];
  assert.ok(isInUse(events, 'a'));
  assert.ok(!isInUse(events, 'b'));
  assert.equal(splitNote(members, events[0]), '민지 결제 · 나 나눔');
  assert.ok(nameProblem(members, ' 민지 '));
  assert.ok(nameProblem(members, '나'));
  assert.equal(nameProblem(members, '서연'), '');
  assert.ok(nameProblem(members, '희수', '희수'));
  assert.ok(myNameProblem(members, '민지'));
  assert.equal(myNameProblem(members, ''), '');
  assert.equal(splitNote(members, events[0], '희수'), '민지 결제 · 희수 나눔');
});
