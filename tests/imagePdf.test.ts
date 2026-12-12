import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ImagePdf } from '../src/domain/imagePdf.ts';

/** 가운데 칸만 보이는 가로 w, 세로 h 조각 */
function slice(w: number, h: number, visible: { x0: number; x1: number; y0: number; y1: number } | null) {
  const rgba = new Uint8Array(w * h * 4);
  if (visible) {
    for (let y = visible.y0; y <= visible.y1; y++) {
      for (let x = visible.x0; x <= visible.x1; x++) rgba.set([200, 100, 50, 255], (y * w + x) * 4);
    }
  }
  return rgba;
}

const text = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);

test('종이 모양(crop)만 남겨 PDF 한 파일로 만든다', () => {
  const pdf = new ImagePdf();
  pdf.add(20, 10, slice(20, 10, { x0: 5, x1: 14, y0: 3, y1: 9 }));
  pdf.add(20, 10, slice(20, 10, { x0: 2, x1: 17, y0: 0, y1: 9 }));
  pdf.add(20, 10, slice(20, 10, { x0: 4, x1: 10, y0: 0, y1: 4 }));
  // 전체 20×30에서 가로 2~17(16칸), 세로 3~24(22줄)만 남긴다.
  const out = text(pdf.build({ left: 2 / 20, right: 18 / 20, top: 3 / 30, bottom: 25 / 30 }));
  assert.ok(out.startsWith('%PDF-1.5'));
  assert.ok(out.trimEnd().endsWith('%%EOF'));
  assert.match(out, /\/Width 16 \/Height 7 /);
  assert.match(out, /\/Width 16 \/Height 10 /);
  assert.match(out, /\/Width 16 \/Height 5 /);
  assert.equal(out.match(/\/Type \/Page /g)?.length, 1);
  assert.match(out, /\/SMask /);
});

test('아주 긴 영수증은 쪽을 나눈다', () => {
  const pdf = new ImagePdf();
  for (let i = 0; i < 8; i++) pdf.add(10, 4000, slice(10, 4000, { x0: 0, x1: 9, y0: 0, y1: 3999 }));
  const out = text(pdf.build());
  assert.ok((out.match(/\/Type \/Page /g)?.length ?? 0) > 1);
});

test('남는 화소가 없거나 크기가 맞지 않으면 던진다', () => {
  const pdf = new ImagePdf();
  assert.throws(() => pdf.build());
  pdf.add(4, 4, slice(4, 4, null));
  assert.throws(() => pdf.build({ left: 0.5, right: 0.5, top: 0, bottom: 1 }));
  assert.throws(() => pdf.add(4, 4, new Uint8Array(3)), RangeError);
  assert.throws(() => pdf.add(5, 4, slice(5, 4, null)), RangeError);
});

test('PNG를 RGBA로 맞출 때 8비트 RGBA·RGB는 빠른 길로, 나머지는 기존대로 바꾼다', async () => {
  const { toRgba } = await import('../src/domain/pngFilter.ts');
  const base = { width: 2, height: 1, depth: 8 as const };
  const rgba = toRgba({ ...base, channels: 4, data: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]) } as never);
  assert.deepEqual([...rgba], [1, 2, 3, 4, 5, 6, 7, 8]);
  const rgb = toRgba({ ...base, channels: 3, data: new Uint8Array([1, 2, 3, 4, 5, 6]) } as never);
  assert.deepEqual([...rgb], [1, 2, 3, 255, 4, 5, 6, 255]);
  const gray = toRgba({ ...base, channels: 1, data: new Uint8Array([9, 10]) } as never);
  assert.deepEqual([...gray], [9, 9, 9, 255, 10, 10, 10, 255]);
  const wide = toRgba({ ...base, depth: 16 as const, channels: 1, data: new Uint16Array([0x1234, 0xff00]) } as never);
  assert.deepEqual([...wide], [0x12, 0x12, 0x12, 255, 0xff, 0xff, 0xff, 255]);
});
