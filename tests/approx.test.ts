import assert from 'node:assert/strict';
import { test } from 'node:test';

import { approxKrw } from '../src/domain/approx.ts';
import { osakaEvents } from '../src/domain/sample.ts';
import type { WalletEvent } from '../src/domain/types.ts';

test('가장 최근 환전의 환율로 약 얼마인지 계산한다', () => {
  assert.equal(approxKrw(osakaEvents.slice(0, 3), 'JPY', 1_000), 9_200);
  assert.equal(approxKrw(osakaEvents, 'JPY', 1_000), 9_500);
});

test('입력 순서보다 환전 날짜를 우선한다', () => {
  const events: WalletEvent[] = [
    { kind: 'exchange', date: '2027-01-03', currency: 'JPY', amount: 100, krw: 950 },
    { kind: 'exchange', date: '2027-01-01', currency: 'JPY', amount: 100, krw: 920 },
  ];
  assert.equal(approxKrw(events, 'JPY', 100), 950);
});

test('그 통화의 환전 기록이 없으면 계산하지 않는다', () => {
  assert.equal(approxKrw(osakaEvents, 'USD', 10), null);
});
