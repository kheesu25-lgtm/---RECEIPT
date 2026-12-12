import assert from 'node:assert/strict';
import { test } from 'node:test';

import { approxKrw } from '../src/domain/approx.ts';
import { broughtKrw, broughtSplit, formatRate, parseRate, rateNote, wonOf } from '../src/domain/rate.ts';
import { deserialize, initialState, serialize } from '../src/domain/saved.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const cash: WalletEvent = { kind: 'openingCash', date: '2027-01-10', currency: 'JPY', amount: 30_000, rate: 912.5 };
const change: WalletEvent = { kind: 'exchange', date: '2027-01-11', currency: 'JPY', amount: 10_000, krw: 93_000 };

test('엔 환율은 100엔당 원으로 계산하고 적는다', () => {
  assert.equal(wonOf(30_000, 912.5, 'JPY'), 273_750);
  assert.equal(formatRate(912.5, 'JPY'), '¥100 = ₩912.5');
  assert.equal(formatRate(1380, 'USD'), '$1.00 = ₩1,380');
  assert.equal(parseRate('1,380.25'), 1380.25);
  for (const bad of ['', '0', '-9', 'abc', '9.12345']) assert.equal(parseRate(bad), null);
});

test('준비한 현금과 환전의 원화와 환율을 줄 아래에 적는다', () => {
  assert.equal(rateNote(cash), '원화 ₩273,750\n환율 ¥100 = ₩912.5');
  assert.equal(rateNote(change), '환율 ¥100 = ₩930');
  assert.equal(rateNote({ ...cash, rate: undefined }), null);
});

test('원화를 모두 알 때만 준비한 현금을 원화로 합친다', () => {
  assert.equal(broughtKrw([cash, change], 'JPY'), 366_750);
  assert.equal(broughtKrw([{ ...cash, rate: undefined }, change], 'JPY'), null);
  assert.equal(broughtKrw([], 'JPY'), null);
});

test('준비한 현금을 출발 전에 준비한 돈과 여행 중 환전으로 나눈다', () => {
  const inTrip: WalletEvent = { kind: 'exchange', date: '2027-01-12', currency: 'JPY', amount: 20_000, krw: 186_000 };
  assert.deepEqual(broughtSplit([cash, change, inTrip], 'JPY', '2027-01-12'), { before: 40_000, during: 20_000 });
  // 그날까지만 센다
  assert.deepEqual(broughtSplit([cash, change, inTrip], 'JPY', '2027-01-12', '2027-01-11'), { before: 40_000, during: 0 });
  // 첫날에 적은 준비한 현금은 출발 전 준비한 돈이다
  assert.deepEqual(broughtSplit([{ ...cash, date: '2027-01-12' }, inTrip], 'JPY', '2027-01-12'), { before: 30_000, during: 20_000 });
});

test('환율을 적은 준비한 현금도 약 얼마의 기준이 된다', () => {
  assert.equal(approxKrw([cash], 'JPY', 1_000), 9_125);
  assert.equal(approxKrw([cash, change], 'JPY', 1_000), 9_300);
});

test('적은 환율은 저장했다가 다시 읽어도 남고, 이상한 값은 버린다', () => {
  const read = deserialize(serialize({ ...initialState, events: [cash, { ...cash, rate: -1 }] }))!;
  assert.deepEqual(read.events.map((e) => (e.kind === 'openingCash' ? e.rate : 'x')), [912.5, undefined]);
});
