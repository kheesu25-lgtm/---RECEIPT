import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultLayout } from '../src/domain/layout.ts';
import { osakaEvents } from '../src/domain/sample.ts';
import { deserialize, initialState, serialize, type SavedState } from '../src/domain/saved.ts';

const events = osakaEvents.map((e, i) => ({ ...e, id: `saved-${i}` }));

test('저장한 기록과 설정을 그대로 되살린다', () => {
  const state: SavedState = {
    currentId: null, inbox: ['p9'], inboxFrames: { p9: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 } }, myName: '희수', mode: 'halftone', dotCell: 13, photoTint: 2, accentColor: '#112233', paperColor: null, inkColor: '#445566',
    events, trip: { startDate: '2027-01-10', endDate: '2027-01-13', title: '벚꽃 여행', region: '오사카', barcodeText: 'OSAKA2027' }, dayNames: { '2027-01-10': '첫날\n오사카' }, separateCard: true, photoLayouts:{ p1: { ...defaultLayout, placement: 'float', rotation: -6 } },
    plans: [{ id: 'p', date: '2027-01-10', time: '09:00', title: '오사카성' }],
    members: [{ id: 'm1', name: '민지' }],
    packing: [{ id: 'k1', text: '여권', done: true }, { id: 'k2', text: '충전기', done: false }],
    memories: [],
    stamps: { s1: { text: '(・ω・)ノ', layout: { ...defaultLayout, placement: 'float' } } },
    myEmoticons: [{ text: '(^q^)', shortcut: '꿀' }], myTopics: ['맛집'], favorites: ['orz'], recent: ['(^q^)'],
    tripId: 'second', pinnedId: 'first',
    shelf: [{
      id: 'first', events: [], trip: { startDate: '', endDate: '', title: '교토' }, dayNames: {}, separateCard: false,
      photoLayouts: { p3: defaultLayout }, cuts: {}, receiptPhotos: {}, receiptPages: {}, visitPoints: {}, inbox: [], inboxFrames: {}, tapes: {}, plans: [], stamps: {}, members: [], myName: '아빠', packing: [], memories: [],
    }],
    tapes: { t1: { kind: 'tape', color: 1, pattern: 'dot', layout: { ...defaultLayout, placement: 'float', rotation: 45 } } },
    cuts: { 'saved-0': { photoId: 'p2', store: { x: 0, y: 0, w: 1, h: 0.2 }, total: { x: 0.1, y: 0.5, w: 0.8, h: 0.1 }, totalPhotoId: 'menu' } },
    receiptPhotos: { p2: ['meal', 'menu'] },
    receiptPages: { p2: ['menu'] },
    visitPoints: { p2: { latitude: 34.69, longitude: 135.5 } },
  };
  assert.deepEqual(deserialize(serialize(state)), state);
});

test('내 이름은 여행마다 따로 저장하고, 따로 저장하기 전의 기록은 예전 이름을 이어받는다', () => {
  const trip = (extra: object) => ({ id: 'old', events: [], ...extra });
  // 새 기록: 지금 여행과 보관한 여행이 각자 이름을 가진다(빈 이름도 그대로)
  const now = deserialize(JSON.stringify({ version: 1, events: [], myName: ' 희수 ', shelf: [trip({ myName: '아빠' }), { ...trip({ myName: '' }), id: 'b' }] }));
  assert.equal(now?.myName, '희수');
  assert.deepEqual(now?.shelf.map((t) => t.myName), ['아빠', '']);
  // 예전 기록: 보관한 여행에 이름이 없으면 그때 앱 전체 이름을 이어받는다
  const legacy = deserialize(JSON.stringify({ version: 1, events: [], myName: '희수', shelf: [trip({})] }));
  assert.equal(legacy?.myName, '희수');
  assert.equal(legacy?.shelf[0].myName, '희수');
  assert.equal(deserialize(JSON.stringify({ version: 1, events: [], shelf: [trip({})] }))?.shelf[0].myName, '');
});

test('사진에 포인트 색을 입히는 정도는 없던 기록과 이상한 값에서 없음으로 읽는다', () => {
  const read = (extra: object) => deserialize(JSON.stringify({ version: 1, events: [], ...extra }))?.photoTint;
  assert.equal(read({}), 0);
  assert.equal(read({ photoTint: 1 }), 1);
  assert.equal(read({ photoTint: 7 }), 0);
  assert.equal(read({ photoTint: 'strong' }), 0);
});

test('합계 장 id가 글자가 아닌 조각은 읽지 않는다', () => {
  const cut = { photoId: 'p', store: { x: 0, y: 0, w: 1, h: 0.2 }, total: { x: 0, y: 0.5, w: 1, h: 0.1 } };
  const read = (extra: object) => deserialize(JSON.stringify({ version: 1, events: [], cuts: { c: { ...cut, ...extra } } }))?.cuts;
  assert.deepEqual(read({ totalPhotoId: 'q' }), { c: { ...cut, totalPhotoId: 'q' } });
  assert.deepEqual(read({ totalPhotoId: 3 }), {});
});

test('품목 줄은 자리가 올바른 것만, 최대 개수까지 읽는다', () => {
  const cut = { photoId: 'p', store: { x: 0, y: 0, w: 1, h: 0.2 }, total: { x: 0, y: 0.5, w: 1, h: 0.1 } };
  const read = (items: unknown) => deserialize(JSON.stringify({ version: 1, events: [], cuts: { c: { ...cut, items } } }))?.cuts;
  const item = { rect: { x: 0.05, y: 0.3, w: 0.9, h: 0.05 }, name: '우유' };
  assert.deepEqual(read([item, { rect: item.rect }]), { c: { ...cut, items: [item, { rect: item.rect }] } });
  assert.deepEqual(read([{ rect: { x: 2, y: 0, w: 1, h: 1 } }]), {});
  assert.deepEqual(read([{ ...item, name: 3 }]), {});
  assert.deepEqual(read([{ ...item, name: 'x'.repeat(41) }]), {});
  assert.deepEqual(read('item'), {});
  assert.deepEqual(read(Array.from({ length: 6 }, () => item)), {});
});

test('정산 완료 표시는 나눈 지출에서 참·거짓일 때만 읽는다', () => {
  const spend = { kind: 'spend', date: '2027-01-10', currency: 'JPY', amount: 1000, method: 'cash' };
  const split = { payer: 'me', shares: { me: 1, a: 1 } };
  const read = (event: object) => deserialize(JSON.stringify({ version: 1, events: [event] }))?.events[0] as Record<string, unknown>;
  assert.equal(read({ ...spend, split, settled: true }).settled, true);
  assert.equal(read({ ...spend, split, settled: 'yes' }).settled, undefined);
  assert.equal(read({ ...spend, settled: true }).settled, undefined);
});

test('크레인 뽑기 표시는 참일 때만 읽고, 이상하면 뽑기 정보를 버린다', () => {
  const spend = { kind: 'spend', date: '2027-01-10', currency: 'JPY', amount: 600, method: 'cash', memo: '크레인 뽑기' };
  const read = (event: object) => deserialize(JSON.stringify({ version: 1, events: [event] }))?.events[0] as Record<string, unknown>;
  assert.deepEqual(read({ ...spend, gacha: { unitPrice: 200, count: 3, crane: true } }).gacha, { unitPrice: 200, count: 3, crane: true });
  assert.equal(read({ ...spend, gacha: { unitPrice: 200, count: 3 } }).gacha !== undefined, true);
  assert.equal(read({ ...spend, gacha: { unitPrice: 200, count: 3, crane: 'yes' } }).gacha, undefined);
});

test('준비물은 글자가 있고 길이가 맞는 것만 읽는다', () => {
  const read = (packing: unknown) => deserialize(JSON.stringify({ version: 1, events: [], packing }))?.packing;
  const ok = { id: 'a', text: '여권', done: false };
  assert.deepEqual(read([ok]), [ok]);
  assert.deepEqual(read([ok, { id: 'b', text: '  ', done: false }, { id: 'c', text: 'x'.repeat(61), done: false }, { id: 'd', text: '우산', done: 'no' }, 3]), [ok]);
  assert.deepEqual(read('여권'), []);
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
