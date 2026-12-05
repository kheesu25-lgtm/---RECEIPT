import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addRecent, applyShortcut, emoticonGroups, findShortcuts, fontSizeFor, isStamp, MAX_RECENT, newStamp, stripColorEmoji,
} from '../src/domain/emoticon.ts';

test('낱말로 적은 단축어만 이모티콘으로 바꾼다', () => {
  const [found] = findShortcuts('라멘 냠', []);
  assert.deepEqual(found, { shortcut: '냠', text: '(๑´ڡ`๑)' });
  assert.equal(applyShortcut('냠 라멘 냠냠\n냠', found), '(๑´ڡ`๑) 라멘 냠냠\n(๑´ڡ`๑)');
  assert.deepEqual(findShortcuts('냠냠 출발점', []), []);
});

test('내가 등록한 단축어가 기본 단축어보다 먼저다', () => {
  assert.equal(findShortcuts('냠', [{ shortcut: '냠', text: '(^q^)' }])[0].text, '(^q^)');
});

test('컬러 이모지는 빼고 특수문자 이모티콘은 남긴다', () => {
  assert.deepEqual(stripColorEmoji('라멘 🍜👨‍👩‍👧❤️1️⃣🇯🇵'), { text: '라멘 ', removed: true });
  for (const { text } of emoticonGroups.flatMap((g) => g.items)) {
    assert.deepEqual(stripColorEmoji(text), { text, removed: false }, text);
  }
});

test('기호가 많은 한 줄 이모티콘도 붙인 폭 안에 들어가게 크기를 정한다', () => {
  // Windows 고정폭 글꼴에서 잰 폭은 글자 크기의 9배다.
  assert.ok(fontSizeFor('(@・ω・)っ✂ ┄┄', 200) * 9 <= 200);
});

test('최근에 쓴 것을 앞에 두고 개수를 넘기지 않는다', () => {
  assert.deepEqual(addRecent(['a', 'b'], 'b'), ['b', 'a']);
  assert.equal(addRecent(Array.from({ length: 20 }, (_, i) => `${i}`), 'new').length, MAX_RECENT);
});

test('새 이모티콘은 기록 아래 내용 안에 들어가고 폭에 맞춰 글자 크기를 정한다', () => {
  const stamp = newStamp('day:2027-01-10', '(・ω・)ノ');
  assert.ok(isStamp(stamp));
  assert.equal(stamp.layout.placement, 'inline');
  assert.equal(stamp.layout.anchor, 'records');
  assert.ok(fontSizeFor('(・ω・)ノ', 200) > fontSizeFor('(・ω・)ノ', 100));
  assert.ok(!isStamp({ text: '', layout: stamp.layout }));
});
