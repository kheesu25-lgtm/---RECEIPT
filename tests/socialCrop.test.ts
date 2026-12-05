import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fullRange, moveCrop, socialPieces } from '../src/domain/socialCrop.ts';

test('절취선은 서로 교차하거나 원본 밖으로 이동하지 않는다', () => {
  const range = { start: 0.25, end: 0.75 };
  assert.equal(moveCrop(range, 'start', 2).start, 0.73);
  assert.equal(moveCrop(range, 'end', -1).end, 0.27);
  assert.equal(moveCrop(range, 'start', -1).start, 0);
  assert.equal(moveCrop(range, 'end', 2).end, 1);
});

test('4:5 분할은 선택 범위를 빠짐없이 이어서 내보낸다', () => {
  const range = { start: 0.1, end: 0.9 };
  const pieces = socialPieces(range, 0.15, 288, 'feed', true);
  assert.ok(pieces.length > 1);
  assert.equal(pieces[0].start, range.start);
  assert.equal(pieces.at(-1)?.end, range.end);
  for (let index = 1; index < pieces.length; index++) {
    assert.equal(pieces[index - 1].end, pieces[index].start);
  }
  assert.deepEqual(socialPieces(fullRange, 0.15, 288, 'story', false), [fullRange]);
});
