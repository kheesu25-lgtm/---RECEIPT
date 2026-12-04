import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decode, encode } from 'fast-png';

import { filterPng } from '../src/domain/pngFilter.ts';

const red = (channels: 3 | 4) =>
  encode({
    width: 2,
    height: 2,
    channels,
    depth: 8,
    data: new Uint8Array(Array.from({ length: 4 }, () => [255, 0, 0, 255].slice(0, channels)).flat()),
  });

test('RGB·RGBA PNG를 흑백으로 바꾼다', () => {
  for (const channels of [3, 4] as const) {
    const result = decode(filterPng(red(channels), 'mono', 9));
    assert.equal(result.width, 2);
    assert.deepEqual([...result.data.slice(0, 4)], [76, 76, 76, 255]);
  }
});

test('하프톤 PNG는 검정과 흰색 점으로만 이루어진다', () => {
  const result = decode(filterPng(red(4), 'halftone', 6));
  const values = new Set([...result.data].filter((_, i) => i % 4 === 0));
  assert.ok([...values].every((v) => v === 17 || v === 255));
});
