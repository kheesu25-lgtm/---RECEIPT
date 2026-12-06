import assert from 'node:assert/strict';
import { test } from 'node:test';

import { widgetSnapshot } from '../src/widget/snapshot.ts';

test('위젯은 추가 환전을 총 경비에 더하고 지갑에서 직접 쓴 현금만 보여준다', () => {
  const theme = { paper: '#fffefe', ink: '#222222', accent: '#aa3300', onAccent: '#ffffff' };
  const date = '2026-12-06';
  const currency = 'JPY';
  assert.deepEqual(widgetSnapshot([
    { kind: 'openingCash', date, currency, amount: 50000 },
    { kind: 'exchange', date, currency, amount: 10000, krw: 95000 },
    { kind: 'spend', date, currency, amount: 1200, method: 'cash' },
    { kind: 'spend', date, currency, amount: 2200, method: 'card' },
    { kind: 'spend', date, currency, amount: 2000, method: 'cash', split: { payer: 'me', shares: { me: 1, friend: 1 } } },
    { kind: 'spend', date, currency, amount: 1000, method: 'cash', split: { payer: 'friend', shares: { me: 1, friend: 1 } } },
    { kind: 'reexchange', date, currency, amount: 3000, krw: 28000 },
  ], currency, theme), { funded: '¥60,000', cashSpent: '¥3,200', cash: '¥53,800', ...theme });
});
