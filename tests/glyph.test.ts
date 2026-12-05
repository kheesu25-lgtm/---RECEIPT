import assert from 'node:assert/strict';
import { test } from 'node:test';

import { printable } from '../src/domain/glyph.ts';
import { ROLLCUT_FACE } from '../src/domain/rollcut.ts';

test('글꼴에 없는 점은 같은 폭의 글자로 바꿔 그린다', () => {
  assert.equal(printable(ROLLCUT_FACE), '(@ㆍωㆍ)ノ');
  assert.equal(printable('(ﾟ､ ｡ ７'), '(°, ° ７');
  assert.equal(printable('ヽ(^o^)ノ ヾ'), '＼(^o^)ノ 〃');
});

test('다른 글자는 그대로 둔다', () => {
  const text = '이치란 라멘 ¥1,280 · コーヒー (๑´ڡ`๑)';
  assert.equal(printable(text), text);
});
