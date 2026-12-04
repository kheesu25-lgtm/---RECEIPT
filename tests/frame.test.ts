import assert from 'node:assert/strict';
import { test } from 'node:test';

import { frameMargins } from '../src/domain/frame.ts';

test('종이 안의 사진만 있으면 기본 여백이다', () => {
  const margins = frameMargins([{ x: 0.2, y: 0.5, width: 0.5, height: 0.3, rotation: 0 }], 3, 0.1);
  assert.deepEqual(margins, { top: 0.1, right: 0.1, bottom: 0.1, left: 0.1 });
});

test('삐져나간 만큼 여백이 늘어난다', () => {
  const margins = frameMargins([{ x: 0.8, y: 2.9, width: 0.5, height: 0.4, rotation: 0 }], 3, 0.1);
  assert.ok(Math.abs(margins.right - 0.4) < 1e-9);
  assert.ok(Math.abs(margins.bottom - 0.4) < 1e-9);
  assert.equal(margins.left, 0.1);
});

test('기울이면 모서리가 차지하는 만큼 더 넓게 잡는다', () => {
  const box = { x: 0, y: 1, width: 1, height: 1, rotation: 30 };
  const margins = frameMargins([box], 3, 0);
  assert.ok(margins.left > 0.18 && margins.right > 0.18);
});
