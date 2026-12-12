import assert from 'node:assert/strict';
import { test } from 'node:test';

import { osakaEvents } from '../src/domain/sample.ts';
import { runWallet } from '../src/domain/wallet.ts';

test('추가 환전은 현금과 준비한 현금을 늘리고 이전 지출은 유지한다', () => {
  const before = runWallet(osakaEvents.slice(0, 3)).get('JPY');
  const after = runWallet(osakaEvents.slice(0, 4)).get('JPY');
  assert.deepEqual(before, {
    brought: 50_000, balance: 20_000, cashSpent: 30_000, cardSpent: 0, prepaidSpent: 0, lentCash: 0, borrowedCash: 0,
  });
  assert.deepEqual(after, { ...before, brought: 80_000, balance: 50_000 });
  assert.equal(runWallet(osakaEvents).get('JPY')?.balance, 40_000);
});

test('통화별로 합산하고 카드와 사전비용은 현금 잔액에서 제외한다', () => {
  const wallets = runWallet([
    { kind: 'openingCash', date: 'd1', currency: 'JPY', amount: 1_000 },
    { kind: 'spend', date: 'd1', currency: 'JPY', amount: 200, method: 'card' },
    { kind: 'spend', date: 'd1', currency: 'JPY', amount: 300, method: 'cash' },
    { kind: 'spend', date: 'd2', currency: 'JPY', amount: -100, method: 'cash' },
    { kind: 'reexchange', date: 'd2', currency: 'JPY', amount: 500, krw: 4_500 },
    { kind: 'spend', date: 'd0', currency: 'KRW', amount: 20_000, method: 'cash', prepaid: true },
  ]);
  assert.deepEqual(wallets.get('JPY'), {
    brought: 1_000, balance: 300, cashSpent: 200, cardSpent: 200, prepaidSpent: 0, lentCash: 0, borrowedCash: 0,
  });
  assert.deepEqual(wallets.get('KRW'), {
    brought: 0, balance: 0, cashSpent: 0, cardSpent: 0, prepaidSpent: 20_000, lentCash: 0, borrowedCash: 0,
  });
});

test('소수 통화는 오차 없이 합산한다', () => {
  const wallet = runWallet([
    { kind: 'openingCash', date: 'd1', currency: 'USD', amount: 0.3 },
    { kind: 'spend', date: 'd1', currency: 'USD', amount: 0.1, method: 'cash' },
    { kind: 'spend', date: 'd1', currency: 'USD', amount: 0.2, method: 'cash' },
    { kind: 'spend', date: 'd1', currency: 'USD', amount: 12.34, method: 'card' },
    { kind: 'spend', date: 'd1', currency: 'USD', amount: 0.005, method: 'card' },
  ]).get('USD');
  assert.deepEqual(wallet, {
    brought: 0.3, balance: 0, cashSpent: 0.3, cardSpent: 12.345, prepaidSpent: 0, lentCash: 0, borrowedCash: 0,
  });
});

test('소수 넷째 자리 이하 금액은 거부한다', () => {
  assert.throws(
    () => runWallet([{ kind: 'openingCash', date: 'd1', currency: 'USD', amount: 1.0001 }]),
    RangeError,
  );
});

test('현금이 부족해도 지출과 음수 잔액을 표시한다', () => {
  const wallets = runWallet([
    { kind: 'spend', date: 'd1', currency: 'KRW', amount: 500, method: 'cash' },
  ]);
  assert.equal(wallets.get('KRW')?.balance, -500);
});
