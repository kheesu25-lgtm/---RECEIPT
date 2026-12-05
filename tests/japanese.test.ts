import assert from 'node:assert/strict';
import test from 'node:test';

import { hasJapanese, splitJapanese } from '../src/domain/japanese.ts';

const japanese = (text: string) => splitJapanese(text).filter((p) => p.japanese).map((p) => p.text);

test('영어·한글과 섞인 글에서 일본어 부분만 고른다', () => {
  assert.deepEqual(japanese('TOHO CINEMAS 新宿店 [현금]'), ['新宿店']);
  assert.deepEqual(japanese('ドン・キホーテ 渋谷'), ['ドン・キホーテ', '渋谷']);
  assert.deepEqual(japanese('ﾗｰﾒﾝ'), ['ﾗｰﾒﾝ']);
  assert.equal(splitJapanese('一蘭 라멘').map((p) => p.text).join(''), '一蘭 라멘');
});

test('이모티콘의 낱자와 한글·영어만 있는 글은 그대로 둔다', () => {
  assert.equal(hasJapanese('(@・ω・)ノ'), false);
  assert.equal(hasJapanese('(╬ಠ益ಠ)'), false);
  assert.equal(hasJapanese('이치란 라멘 ¥1,000'), false);
  assert.equal(hasJapanese(''), false);
});
