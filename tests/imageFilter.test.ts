import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toGrayscale, toHalftone } from '../src/domain/imageFilter.ts';

const solid = (rgb: number[], size: number) =>
  new Uint8ClampedArray(Array.from({ length: size * size }, () => [...rgb, 255]).flat());

const darkPixels = (data: Uint8ClampedArray) => data.filter((v, i) => i % 4 === 0 && v < 128).length;

test('흑백 변환은 색을 없애고 원본은 보존한다', () => {
  const source = solid([255, 0, 0], 2);
  const gray = toGrayscale(source);
  assert.deepEqual([...gray.slice(0, 4)], [76, 76, 76, 255]);
  assert.deepEqual([...source.slice(0, 4)], [255, 0, 0, 255]);
});

test('하프톤은 어두울수록 점이 커진다', () => {
  const dots = (value: number) => darkPixels(toHalftone(solid([value, value, value], 8), 8, 8, 8));
  assert.equal(dots(255), 0);
  assert.equal(dots(0), 64);
  assert.ok(dots(180) > 0 && dots(180) < dots(80) && dots(80) < 64);
});
