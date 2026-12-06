import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultLayout } from '../src/domain/layout.ts';
import { osakaEvents } from '../src/domain/sample.ts';
import { deserialize, initialState, serialize, type SavedState } from '../src/domain/saved.ts';

const events = osakaEvents.map((e, i) => ({ ...e, id: `saved-${i}` }));

test('저장한 기록과 설정을 그대로 되살린다', () => {
  const state: SavedState = {
    countryCode: 'US', currentId: null, inbox: ['p9'], inboxFrames: { p9: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 } }, myName: '희수', mode: 'halftone', dotCell: 13, accentColor: '#112233', paperColor: null, inkColor: '#445566',
    events, trip: { startDate: '2027-01-10', endDate: '2027-01-13', title: '벚꽃 여행', region: '오사카' }, dayNames: { '2027-01-10': '첫날\n오사카' }, separateCard: true, photoLayouts:{ p1: { ...defaultLayout, placement: 'float', rotation: -6 } },
    plans: [{ id: 'p', date: '2027-01-10', time: '09:00', title: '오사카성' }],
    members: [{ id: 'm1', name: '민지' }],
    stamps: { s1: { text: '(・ω・)ノ', layout: { ...defaultLayout, placement: 'float' } } },
    myEmoticons: [{ text: '(^q^)', shortcut: '꿀' }], favorites: ['orz'], recent: ['(^q^)'],
    tripId: 'second', pinnedId: 'first',
    shelf: [{
      id: 'first', events: [], trip: { startDate: '', endDate: '', title: '교토' }, dayNames: {}, separateCard: false,
      photoLayouts: { p3: defaultLayout }, cuts: {}, receiptPhotos: {}, receiptPages: {}, visitPoints: {}, inbox: [], inboxFrames: {}, tapes: {}, plans: [], stamps: {}, members: [],
    }],
    tapes: { t1: { kind: 'tape', color: 1, pattern: 'dot', layout: { ...defaultLayout, placement: 'float', rotation: 45 } } },
    cuts: { 'saved-0': { photoId: 'p2', store: { x: 0, y: 0, w: 1, h: 0.2 }, total: { x: 0.1, y: 0.5, w: 0.8, h: 0.1 }, totalPhotoId: 'menu' } },
    receiptPhotos: { p2: ['meal', 'menu'] },
    receiptPages: { p2: ['menu'] },
    visitPoints: { p2: { latitude: 34.69, longitude: 135.5 } },
  };
  assert.deepEqual(deserialize(serialize(state)), state);
});

test('합계 장 id가 글자가 아닌 조각은 읽지 않는다', () => {
  const cut = { photoId: 'p', store: { x: 0, y: 0, w: 1, h: 0.2 }, total: { x: 0, y: 0.5, w: 1, h: 0.1 } };
  const read = (extra: object) => deserialize(JSON.stringify({ version: 1, events: [], cuts: { c: { ...cut, ...extra } } }))?.cuts;
  assert.deepEqual(read({ totalPhotoId: 'q' }), { c: { ...cut, totalPhotoId: 'q' } });
  assert.deepEqual(read({ totalPhotoId: 3 }), {});
});

test('긴 영수증의 이어진 장은 보관한 사진 안에 있는 것만 순서대로 읽는다', () => {
  const text = JSON.stringify({ version: 1, events: [], receiptPhotos: { p: ['a', 'b', 'c'] }, receiptPages: { p: ['c', 'a', 'x', 'p', 'a'], q: ['z'] } });
  assert.deepEqual(deserialize(text)?.receiptPages, { p: ['c', 'a'] });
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
