import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  completeDate, dailyAllowance, daySummary, dayText, formatDateInput, removeLastDay, selectionLabel, settle, shortDay, spentOf, tripDays, tripPeriod,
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

test('날짜를 숫자로 입력하거나 붙여넣으면 하이픈을 넣는다', () => {
  assert.equal(formatDateInput('2026'), '2026');
  assert.equal(formatDateInput('20261'), '2026-1');
  assert.equal(formatDateInput('2026-12-'), '2026-12');
  assert.equal(formatDateInput('20261206'), '2026-12-06');
  assert.equal(formatDateInput('２０２６/１２/０６'), '2026-12-06');
  // 점·빗금으로 끊어 쓴 한 자리 월·일은 0을 채운다.
  assert.equal(formatDateInput('2027.1.15'), '2027-01-15');
  assert.equal(formatDateInput('2027.1.'), '2027-01-');
  assert.equal(formatDateInput('2027/3/5'), '2027-03-5');
  assert.equal(formatDateInput('2027-01-1'), '2027-01-1');
  // 저장할 때 맨 끝 한 자리는 0을 채운다.
  assert.equal(completeDate('2027-01-5'), '2027-01-05');
  assert.equal(completeDate(' 2027-1-5 '), '2027-01-05');
  assert.equal(completeDate('2027-01'), '2027-01');
});

test('출발일을 포함해 여행 일차를 한 번에 만들고 잘못된 기간을 거부한다', () => {
  const period = tripPeriod('2026-12-30', 4);
  assert.deepEqual(period, { startDate: '2026-12-30', endDate: '2027-01-02' });
  assert.deepEqual(tripDays([], period!, 'JPY'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(tripPeriod('2027-02-29', 4), null);
  assert.equal(tripPeriod('2026-12-30', 61), null);
});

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

test('마지막 일차를 뺀다', () => {
  const two = { startDate: '2026-12-31', endDate: '2027-01-01' };
  assert.deepEqual(two, { startDate: '2026-12-31', endDate: '2027-01-01' });
  const days = tripDays([], two, 'JPY');
  assert.deepEqual(days, ['2026-12-31', '2027-01-01']);
  assert.deepEqual(removeLastDay([...days, '2027-01-02']), { startDate: '2026-12-31', endDate: '2027-01-01' });
  assert.deepEqual(removeLastDay(days), { startDate: '', endDate: '' });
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

test('일자는 직접 적은 표기가 있으면 그대로 쓰고 없으면 일차와 날짜를 쓴다', () => {
  const days = tripDays(events, trip, 'JPY');
  const names = { [days[1]]: '비 오는 교토\n둘째 줄' };
  assert.equal(dayText(names, days, days[0]), '1일차 · 2027-01-10');
  assert.equal(dayText(names, days, days[1]), names[days[1]]);
  assert.equal(shortDay(names, days, days[0]), '1일차 01-10');
  assert.equal(shortDay(names, days, days[1]), '비 오는 교토');
});

