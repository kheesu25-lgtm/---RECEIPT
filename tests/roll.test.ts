import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Plan } from '../src/domain/plan.ts';
import { dayItems, exportItems, linkSpend, sectionLabel, startSection, unlinkPlan, type Item } from '../src/domain/roll.ts';
import { deserialize, initialState, serialize } from '../src/domain/saved.ts';
import { daySummary, spentOf } from '../src/domain/trip.ts';
import type { WalletEvent } from '../src/domain/types.ts';

const date = '2027-01-10';
const spend = (id: string, amount: number, extra: object = {}): WalletEvent =>
  ({ id, kind: 'spend', date, currency: 'JPY', amount, method: 'cash', ...extra });
const plans: Plan[] = [
  { id: '3-b', date, time: '14:00', title: '신세카이' },
  { id: '1-a', date, time: '10:00', title: '오사카성' },
  { id: '5-c', date, time: '', title: '기념품' },
];
const events = [spend('2-r', 1200, { time: '12:30' }), spend('4-n', 100), spend('6-f', 650, { time: '15:20' })];
const names = (items: Item[]) => items.map((i) => (i.kind === 'plan' ? i.plan.title : i.event.amount));

test('일정과 지출을 시각 순서로 섞고, 시각이 없는 것은 뒤에 입력 순서로 둔다', () => {
  assert.deepEqual(names(dayItems(events, plans, date, 'JPY')), ['오사카성', 1200, '신세카이', 650, 100, '기념품']);
});

test('일정에 연결한 지출은 일정 아래에만 나오고 하루 합계에 한 번만 들어간다', () => {
  const linked = linkSpend(events, '2-r', '1-a');
  const items = dayItems(linked, plans, date, 'JPY');
  assert.deepEqual(names(items), ['오사카성', '신세카이', 650, 100, '기념품']);
  assert.equal(items[0].kind === 'plan' && items[0].linked.length, 1);
  assert.equal(spentOf(daySummary(linked, 'JPY', date).today), 1950);
  assert.deepEqual(names(dayItems(unlinkPlan(linked, '1-a'), plans, date, 'JPY')), names(dayItems(events, plans, date, 'JPY')));
});

test('날짜가 달라진 지출은 연결돼 있어도 자기 날짜에 따로 보인다', () => {
  const moved = [spend('9-m', 300, { date: '2027-01-11', planId: '1-a' })];
  assert.deepEqual(names(dayItems(moved, plans, '2027-01-11', 'JPY')), [300]);
});

test('내보낼 때 쓴 돈이 없는 예정 일정은 고른 경우에만 담는다', () => {
  const done = plans.map((p) => (p.id === '3-b' ? { ...p, done: true } : p));
  const items = dayItems(linkSpend(events, '2-r', '1-a'), done, date, 'JPY');
  assert.deepEqual(names(exportItems(items, false)), ['오사카성', '신세카이', 650, 100]);
  assert.equal(exportItems(items, true).length, items.length);
});

test('처음 보여줄 위치와 이름', () => {
  const days = ['2027-01-10', '2027-01-12'];
  assert.equal(startSection(days, '2027-01-01'), 'pre');
  assert.equal(startSection(days, '2027-01-12'), 'day:2027-01-12');
  assert.equal(startSection(days, '2027-01-11'), 'day:2027-01-10');
  assert.equal(startSection(days, '2027-02-01'), 'total');
  assert.equal(startSection([], '2027-02-01'), 'pre');
  assert.equal(sectionLabel('day:2027-01-12', days), 'DAY 02');
});

test('시각·연결·완료 표시를 저장하고, 이상한 값만 버린다', () => {
  const state = { ...initialState, events: linkSpend(events, '2-r', '1-a'), plans: [{ ...plans[1], done: true }] };
  const back = deserialize(serialize(state))!;
  assert.deepEqual(back.events[0], state.events[0]);
  assert.deepEqual(back.plans, state.plans);
  const odd = deserialize(serialize({ ...initialState, events: [spend('1-x', 1, { time: '99:99', planId: 3 })] }))!;
  assert.deepEqual(odd.events, [spend('1-x', 1)]);
});
