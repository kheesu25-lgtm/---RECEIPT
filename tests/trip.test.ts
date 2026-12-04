import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDay, checkTrip, dailyAllowance, daySummary, defaultPage, periodText, removeLastDay, selectionLabel, settle, spentOf, tripDays,
} from '../src/domain/trip.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const events: WalletEvent[] = [
  { kind: 'spend', date: '2026-12-01', currency: 'KRW', amount: 270_000, method: 'card', prepaid: true },
  { kind: 'exchange', date: '2027-01-09', currency: 'JPY', amount: 50_000, krw: 460_000 },
  { kind: 'spend', date: '2027-01-10', currency: 'JPY', amount: 20_000, method: 'cash' },
  { kind: 'spend', date: '2027-01-10', currency: 'JPY', amount: 5_400, method: 'card' },
  { kind: 'spend', date: '2027-01-12', currency: 'JPY', amount: 10_000, method: 'cash' },
];
const trip = { startDate: '2027-01-10', endDate: '2027-01-13' };

test('기간의 모든 날이 일차가 되고, 사전 비용과 출발 전 환전은 일차가 아니다', () => {
  assert.deepEqual(tripDays(events, trip, 'JPY'), ['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13']);
  assert.deepEqual(tripDays(events, { startDate: '', endDate: '' }, 'JPY'), [
    '2027-01-09', '2027-01-10', '2027-01-11', '2027-01-12',
  ]);
  assert.deepEqual(tripDays([events[0]], { startDate: '', endDate: '' }, 'JPY'), []);
});

test('기간 뒤의 기록도 일차에 남는다', () => {
  assert.equal(tripDays(events, { startDate: '2027-01-10', endDate: '2027-01-10' }, 'JPY').at(-1), '2027-01-12');
});

test('하루 지출과 그날까지의 누적, 남은 돈을 구한다', () => {
  const first = daySummary(events, 'JPY', '2027-01-10');
  assert.equal(spentOf(first.today), 25_400);
  assert.equal(first.upTo.brought, 50_000);
  assert.equal(first.upTo.balance, 30_000);
  const third = daySummary(events, 'JPY', '2027-01-12');
  assert.equal(spentOf(third.upTo), 35_400);
  assert.equal(third.upTo.balance, 20_000);
  assert.equal(spentOf(daySummary(events, 'JPY', '2027-01-11').today), 0);
});

test('남은 날이 있을 때만 하루 사용 가능액을 계산한다', () => {
  assert.equal(dailyAllowance(20_000, 3), 6_666);
  assert.equal(dailyAllowance(20_000, 0), null);
  assert.equal(dailyAllowance(-100, 2), null);
});

test('여행 시점에 맞는 페이지를 먼저 연다', () => {
  const days = tripDays(events, trip, 'JPY');
  assert.equal(defaultPage(days, trip, '2027-01-01'), 'pre');
  assert.equal(defaultPage(days, trip, '2027-01-11'), 'day:2027-01-11');
  assert.equal(defaultPage(days, trip, '2027-01-20'), 'total');
});

test('1일차에서 하루씩 더하고 마지막 일차를 뺀다', () => {
  const two = addDay(['2026-12-31']);
  assert.deepEqual(two, { startDate: '2026-12-31', endDate: '2027-01-01' });
  const days = tripDays([], two, 'JPY');
  assert.deepEqual(days, ['2026-12-31', '2027-01-01']);
  assert.deepEqual(removeLastDay(days), { startDate: '2026-12-31', endDate: '2026-12-31' });
  assert.deepEqual(removeLastDay(['2026-12-31']), { startDate: '2026-12-31', endDate: '2026-12-31' });
});

test('고른 일차와 사전비용만 정산한다', () => {
  const some = settle(events, 'JPY', { days: ['2027-01-10', '2027-01-12'], prepaid: false });
  assert.deepEqual(some, { cash: 30_000, card: 5_400, spent: 35_400, prepaid: [] });
  const before = settle(events, 'JPY', { days: [], prepaid: true });
  assert.deepEqual(before, { cash: 0, card: 0, spent: 0, prepaid: [['KRW', 270_000]] });
});

test('고른 항목을 이름으로 적는다', () => {
  const days = tripDays(events, trip, 'JPY');
  assert.equal(selectionLabel(days, { days: [days[0], days[1], days[3]], prepaid: true }), '사전비용 + 1~2·4일차');
  assert.equal(selectionLabel(days, { days: [days[2]], prepaid: false }), '3일차');
  assert.equal(selectionLabel(days, { days: [], prepaid: true }), '사전비용');
  assert.equal(selectionLabel(days, { days: [], prepaid: false }), '');
});

test('잘못된 기간은 거부한다', () => {
  assert.equal(checkTrip(trip), null);
  assert.ok(checkTrip({ startDate: '2027-02-30', endDate: '2027-03-01' }));
  assert.ok(checkTrip({ startDate: '2027-01-10', endDate: '2027-01-09' }));
  assert.ok(checkTrip({ startDate: '2027-01-01', endDate: '2027-12-31' }));
});

test('기간은 날짜 없이 자유롭게 적을 수 있고, 적은 표기가 날짜보다 먼저 보인다', () => {
  const free = { startDate: '', endDate: '', label: '벚꽃 필 때부터\n질 때까지' };
  assert.equal(checkTrip(free), null);
  assert.equal(periodText(free), free.label);
  assert.equal(periodText({ ...trip, label: '3박 4일' }), '3박 4일');
  assert.equal(periodText(trip), '2027-01-10 ~ 2027-01-13');
  assert.equal(periodText({ startDate: '', endDate: '' }), '');
});
