import assert from 'node:assert/strict';
import { test } from 'node:test';

import { osakaEvents } from '../src/domain/sample.ts';
import { runWallet } from '../src/domain/wallet.ts';

test('PRD 예시: 가중평균 환율 적용', () => {
  const wallet = runWallet(osakaEvents);
  assert.deepEqual(wallet.spentKrw, [184_000, 92_000, 93_800]);
  assert.equal(wallet.foreign, 40_000);
  assert.equal(wallet.krw, 375_200);
});

test('지출 원화액과 남은 가치의 합은 환전액과 같다', () => {
  const wallet = runWallet([
    { kind: 'exchange', date: 'd1', krw: 10_000, foreign: 3 },
    { kind: 'spend', date: 'd1', foreign: 1 },
    { kind: 'spend', date: 'd1', foreign: 2 },
  ]);
  assert.equal(wallet.spentKrw.reduce((a, b) => a + b, 0), 10_000);
  assert.equal(wallet.krw, 0);
});

test('지갑보다 많이 쓰면 오류', () => {
  assert.throws(() => runWallet([{ kind: 'spend', date: 'd1', foreign: 1 }]), RangeError);
});
