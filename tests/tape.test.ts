import assert from 'node:assert/strict';
import { test } from 'node:test';

import { grayHex } from '../src/domain/color.ts';
import { deserialize, initialState, serialize } from '../src/domain/saved.ts';
import { isTape, MARKER_THICKNESS, newHighlight, newTape, rotateTape, stretch } from '../src/domain/tape.ts';

test('새 테이프는 보고 있는 페이지에 비스듬하게 붙고 서로 겹치지 않는다', () => {
  const [a, b] = [newTape('pre', 0), newTape('pre', 1)];
  assert.equal(a.layout.placement, 'float');
  assert.equal(a.layout.page, 'pre');
  assert.notEqual(a.layout.y, b.layout.y);
  assert.notEqual(a.color, b.color);
  assert.ok(isTape(a) && isTape(b));
});

test('형광펜은 그은 방향과 상관없이 종이 안의 가로줄이 된다', () => {
  const mark = newHighlight('pre', 0, 0.8, 0.2, 0.5)!;
  assert.equal(mark.kind, 'highlight');
  assert.equal(mark.layout.x, 0.2);
  assert.equal(mark.layout.width, 0.6);
  assert.equal(mark.layout.y, 0.5 - MARKER_THICKNESS / 2);
  assert.equal(newHighlight('pre', 0, -1, 2, 0)!.layout.width, 1);
  assert.equal(newHighlight('pre', 0, 0.5, 0.51, 0.5), null);
});

test('테이프는 세로로 세울 때까지만 돌리고 너무 짧아지지 않는다', () => {
  const { layout } = newTape('pre', 0);
  assert.equal(rotateTape(layout, 200).rotation, 90);
  assert.equal(rotateTape(layout, -200).rotation, -90);
  assert.ok(stretch(layout, -5).width > 0);
});

test('흑백 모드의 색은 같은 밝기의 회색이다', () => {
  assert.equal(grayHex('#ffffff'), '#ffffff');
  assert.match(grayHex('#f2a7b8'), /^#([0-9a-f]{2})\1\1$/);
});

test('테이프와 형광펜은 저장했다가 되살리고, 잘못된 것은 버린다', () => {
  const tape = newTape('day:2027-01-10', 2);
  const mark = newHighlight('pre', 3, 0.1, 0.5, 0.2)!;
  const text = serialize({ ...initialState, tapes: { t1: tape, t2: mark, t3: { ...mark, color: 9 } } });
  assert.deepEqual(deserialize(text)?.tapes, { t1: tape, t2: mark });
  assert.deepEqual(deserialize(JSON.stringify({ version: 1, events: [] }))?.tapes, {});
});
