import assert from 'node:assert/strict';
import { test } from 'node:test';

import { emoticonGroups, stripColorEmoji } from '../src/domain/emoticon.ts';
import { rollcutFaces } from '../src/domain/rollcut.ts';

test('아랍 글자가 든 롤컷은 왼쪽부터 보이게 방향 표시를 둔다', () => {
  assert.equal(rollcutFaces.tasty.codePointAt(0), 0x200e);
});

test('꾸미기의 롤컷은 컬러 이모지 제외에 걸리지 않는다', () => {
  const group = emoticonGroups.find((g) => g.name === '롤컷')!;
  assert.equal(group.items.length, 9);
  for (const { text } of group.items) assert.equal(stripColorEmoji(text).removed, false, text);
});
