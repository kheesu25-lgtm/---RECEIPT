import assert from 'node:assert/strict';
import test from 'node:test';

import { pixelCrop, readRows, readText, type TextRow } from '../src/domain/ocr.ts';

const row = (text: string, top: number): TextRow => ({ text, left: 0, top, right: 500, bottom: top + 30 });

test('상호 네모의 글자를 한 줄로 만든다', () => {
  assert.equal(readText([row('一蘭ラーメン', 0), row(' 渋谷店 ', 40)]), '一蘭ラーメン 渋谷店');
  assert.equal(readText([]), '');
});

test('글자마다 온 응답을 줄로 모으고 좌우로 떨어진 글자를 붙인다', () => {
  const word = (WordText: string, Left: number, Top: number) => ({ WordText, Left, Top, Width: 20, Height: 20 });
  const rows = readRows({
    IsErroredOnProcessing: false,
    ParsedResults: [{ TextOverlay: { Lines: [
      { Words: [word('渋', 400, 102), word('谷', 422, 102)] },
      { Words: [word('一', 20, 100), word('蘭', 42, 100)] },
    ] } }],
  });
  assert.deepEqual(rows.map((r) => r.text), ['一蘭 渋谷']);
});

test('영어 상호는 낱말을 띄우고 일본어와 함께 읽는다', () => {
  const word = (WordText: string, Left: number, Width: number, Top: number) => ({ WordText, Left, Top, Width, Height: 20 });
  const rows = readRows({
    IsErroredOnProcessing: false,
    ParsedResults: [{ TextOverlay: { Lines: [
      { Words: [word('TOHO', 20, 80, 10), word('CINEMAS', 108, 140, 10)] },
      { Words: [word('新', 20, 20, 60), word('宿', 42, 20, 60)] },
    ] } }],
  });
  assert.equal(readText(rows), 'TOHO CINEMAS 新宿');
});

test('서버가 실패를 알리면 이유를 담아 던진다', () => {
  assert.throws(() => readRows({ IsErroredOnProcessing: true, ErrorMessage: ['E301'] }), /E301/);
  assert.throws(() => readRows('You may only perform this action upto 500 times'), /읽지 못했습니다/);
});

test('네모를 사진 안의 화소 자리로 바꾼다', () => {
  assert.deepEqual(pixelCrop({ x: 0.1, y: 0.5, w: 0.8, h: 0.1 }, 1000, 2000), { originX: 100, originY: 1000, width: 800, height: 200 });
  assert.deepEqual(pixelCrop({ x: 0.9, y: 0.9, w: 0.5, h: 0.5 }, 10, 10), { originX: 9, originY: 9, width: 1, height: 1 });
});
