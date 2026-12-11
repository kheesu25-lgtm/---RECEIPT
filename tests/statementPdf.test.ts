import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { Statement } from '../src/domain/statement.ts';
import { buildStatementPdf, TrueType } from '../src/ui/statementPdf.ts';

const regular = new Uint8Array(readFileSync('assets/fonts/D2Coding.ttf'));
const bold = new Uint8Array(readFileSync('assets/fonts/D2CodingBold.ttf'));

const statement: Statement = {
  title: '오사카 여행',
  sheets: [
    { name: '명세서', rows: [['일차', '내용', '금액'], ['1일차', '라멘', 1200], ['1일차', '하루 소계', 1200]] },
    { name: '요약', rows: [['구분', '값'], ['경비', '¥1,200']] },
  ],
};

test('PDF에 한글 글자와 글자→유니코드 표가 들어 있다', async () => {
  const pdf = await buildStatementPdf(statement, regular, bold);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.5'));
  assert.ok(text.includes('/ToUnicode'));
  assert.ok(text.includes('/Type0'));
  assert.ok(text.endsWith('%%EOF'));
  // 글꼴은 쓴 글자만 남아 원본(4MB)보다 훨씬 작다.
  assert.ok(pdf.length < 600_000, `크기 ${pdf.length}`);
});

test('글꼴은 쓴 글자만 남겨 작아지고 글자 번호는 그대로다', () => {
  const font = new TrueType(regular);
  const gid = font.glyphOf('라'.codePointAt(0)!);
  assert.ok(gid > 0);
  font.used.set(gid, 0xb77c);
  const small = font.subset();
  assert.equal(new DataView(small.buffer).getUint32(0), 0x00010000);
  assert.ok(small.length < 300_000, `크기 ${small.length}`);
  assert.equal(font.advance(gid), 1000);
});
