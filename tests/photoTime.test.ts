import assert from 'node:assert/strict';
import { test } from 'node:test';

import { exifTime, photoStamp } from '../src/domain/photoTime.ts';
import { newPhotoId } from '../src/ui/photoTypes.ts';

const at = new Date(2026, 11, 5, 14, 7, 33).getTime();

test('사진에 적힌 찍은 시각을 읽는다', () => {
  assert.equal(exifTime('2026:12:05 14:07:33'), at);
  for (const bad of [undefined, '', '2026-12-05', '0000:00:00 00:00:00', '2026:02:30 10:00:00']) assert.equal(exifTime(bad), null);
});

test('찍은 시각을 알면 찍음, 모르면 저장한 시각을 적는다', () => {
  assert.equal(photoStamp(`${newPhotoId(0, at)}.jpg`), '2026-12-05 14:07 찍음');
  assert.equal(photoStamp(newPhotoId(0, at)), '2026-12-05 14:07 찍음');
  assert.equal(photoStamp(`${at}-0000-abc123.jpg`), '2026-12-05 14:07 저장');
  assert.equal(photoStamp('p1'), null);
});
