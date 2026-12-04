import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultLayout } from '../src/domain/layout.ts';
import { osakaEvents } from '../src/domain/sample.ts';
import { deserialize, initialState, serialize, type SavedState } from '../src/domain/saved.ts';

const events = osakaEvents.map((e, i) => ({ ...e, id: `saved-${i}` }));

test('저장한 기록과 설정을 그대로 되살린다', () => {
  const state: SavedState = {
    countryCode: 'US', mode: 'halftone', dotCell: 13, accentColor: '#112233', paperColor: null, inkColor: '#445566',
    events, trip: { startDate: '2027-01-10', endDate: '2027-01-13' }, separateCard: true, photoLayouts:{ p1: { ...defaultLayout, placement: 'float', rotation: -6 } },
  };
  assert.deepEqual(deserialize(serialize(state)), state);
});

test('깨졌거나 계산할 수 없는 저장 내용은 읽지 않는다', () => {
  const bad = (event: object) => JSON.stringify({ version: 1, events: [event] });
  for (const text of [
    '{',
    'null',
    JSON.stringify({ version: 2, events: [] }),
    bad({ kind: 'spend', date: 'd', currency: 'XXX', amount: 1, method: 'cash' }),
    bad({ kind: 'exchange', date: 'd', currency: 'JPY', amount: 1 }),
    bad({ kind: 'openingCash', date: 'd', currency: 'JPY', amount: 0 }),
  ]) {
    assert.equal(deserialize(text), null);
  }
});

test('설정이나 사진 배치만 이상하면 처음 값을 쓰고 기록은 살린다', () => {
  const text = JSON.stringify({ version: 1, mode: 'neon', events: osakaEvents, photoLayouts: { p1: { width: 'x' } } });
  assert.deepEqual(deserialize(text), { ...initialState, events });
});
