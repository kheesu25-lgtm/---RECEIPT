import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isStamp } from '../src/domain/emoticon.ts';
import { MAX_STARS, newRatingStamp, ratingOf, starsText } from '../src/domain/rating.ts';

test('별점은 5점 만점으로 채운 별과 빈 별을 그린다', () => {
  assert.equal(MAX_STARS, 5);
  assert.equal(starsText(0), '☆☆☆☆☆');
  assert.equal(starsText(3), '★★★☆☆');
  assert.equal(starsText(5), '★★★★★');
});

test('범위를 벗어난 점수는 0~5로 맞춘다', () => {
  assert.equal(starsText(-2), '☆☆☆☆☆');
  assert.equal(starsText(9), '★★★★★');
  assert.equal(starsText(3.6), '★★★★☆');
});

test('별점 글자에서 점수를 읽고, 다른 글자는 읽지 않는다', () => {
  assert.equal(ratingOf('★★★★☆'), 4);
  assert.equal(ratingOf('☆☆☆☆☆'), 0);
  assert.equal(ratingOf('★☆★☆☆'), undefined);
  assert.equal(ratingOf('★★★'), undefined);
  assert.equal(ratingOf('(・ω・)ノ'), undefined);
});

test('별점은 글 사이에 넣는 이모티콘 조각으로 만들어진다', () => {
  const stamp = newRatingStamp('day:2026-12-06', 4);
  assert.equal(stamp.text, '★★★★☆');
  assert.equal(stamp.layout.placement, 'inline');
  assert.equal(stamp.layout.page, 'day:2026-12-06');
  assert.equal(isStamp(stamp), true);
});

test('별점의 색은 포인트 색이 기본이고 흑백도 고를 수 있다', () => {
  assert.equal(newRatingStamp('pre', 3).tone, 'accent');
  assert.equal(newRatingStamp('pre', 3, 'ink').tone, 'ink');
  assert.equal(isStamp({ ...newRatingStamp('pre', 3), tone: 'ink' }), true);
});

test('알 수 없는 색 값은 조각으로 인정하지 않고, 색이 없던 옛 조각은 그대로 인정한다', () => {
  const { tone: _tone, ...legacy } = newRatingStamp('pre', 2);
  assert.equal(isStamp(legacy), true);
  assert.equal(isStamp({ ...legacy, tone: 'red' }), false);
});
