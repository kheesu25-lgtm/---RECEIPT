import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseTime, sortPlans, type Plan } from '../src/domain/plan.ts';
import { deserialize, initialState, serialize } from '../src/domain/saved.ts';
import { tripDays } from '../src/domain/trip.ts';

const plan = (id: string, date: string, time: string): Plan => ({ id, date, time, title: id });

test('시각은 HH:MM으로 맞추고 없는 시각은 거부한다', () => {
  assert.equal(parseTime('9:30'), '09:30');
  assert.equal(parseTime('2105'), '21:05');
  assert.equal(parseTime('  '), '');
  for (const bad of ['24:00', '12:60', '930a', '9']) assert.equal(parseTime(bad), null, bad);
});

test('일정은 날짜와 시각 순서이고 시각 없는 것은 그날의 끝이다', () => {
  const list = [plan('c', '2027-01-11', '08:00'), plan('b', '2027-01-10', ''), plan('a', '2027-01-10', '23:00')];
  assert.deepEqual(sortPlans(list).map((p) => p.id), ['a', 'b', 'c']);
});

test('일정만 있는 날도 일차가 된다', () => {
  const none = { startDate: '', endDate: '' };
  assert.deepEqual(tripDays([], none, 'JPY', ['2027-01-12', '2027-01-10']), ['2027-01-10', '2027-01-11', '2027-01-12']);
  const trip = { startDate: '2027-01-10', endDate: '2027-01-10' };
  assert.deepEqual(tripDays([], trip, 'JPY', ['2027-01-11', '2027-01-01']), ['2027-01-10', '2027-01-11']);
});

test('일정은 저장했다가 되살리고, 잘못된 것은 버린다', () => {
  const good = plan('p1', '2027-01-10', '10:00');
  const text = serialize({ ...initialState, plans: [good, { ...good, id: 'p2', time: '99:00' }] });
  assert.deepEqual(deserialize(text)?.plans, [good]);
  assert.deepEqual(deserialize(JSON.stringify({ version: 1, events: [] }))?.plans, []);
});
