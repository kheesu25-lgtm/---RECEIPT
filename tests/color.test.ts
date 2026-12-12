import assert from 'node:assert/strict';
import { test } from 'node:test';

import { colorWheel, cuteGrays, cuteWheel, contrastRatio, meetsAAOnWhite, normalizeHex, readableInk } from '../src/domain/color.ts';

test('원형 색상표는 겹치지 않는 색상 코드로 이루어진다', () => {
  const colors = colorWheel().map((d) => d.color);
  assert.equal(colors.length, 61);
  assert.equal(new Set(colors).size, 61);
  assert.ok(colors.every((c) => normalizeHex(c) === c));
});

test('명암 대비를 계산한다', () => {
  assert.equal(Math.round(contrastRatio('#000000', '#ffffff')), 21);
  assert.equal(contrastRatio('#336699', '#336699'), 1);
});

test('색상 코드를 한 형식으로 맞춘다', () => {
  assert.equal(normalizeHex('#ABC'), '#aabbcc');
  assert.equal(normalizeHex(' 1864ab '), '#1864ab');
  for (const text of ['', '#12', 'red', '#12345g']) assert.equal(normalizeHex(text), null);
});

test('흰 배경에서 대비 3:1을 지키는 색만 가려낸다', () => {
  for (const ok of ['#111111', '#888888', '#1864ab', '#710e0e']) assert.equal(meetsAAOnWhite(ok), true, ok);
  for (const bad of ['#ffffff', '#cccccc', '#aaaaaa', '#f08989', '#e3e31c', '#89f0bd']) assert.equal(meetsAAOnWhite(bad), false, bad);
});

test('포인트 색 색상표는 모든 색이 기준을 지키고 겹치지 않는다', () => {
  const colors = [...cuteWheel().map((d) => d.color), ...cuteGrays];
  assert.equal(cuteWheel().length, 19);
  assert.equal(cuteGrays.length, 3);
  assert.equal(new Set(colors).size, colors.length);
  for (const c of colors) {
    assert.equal(normalizeHex(c), c, c);
    assert.equal(meetsAAOnWhite(c), true, c);
  }
});

test('어두운 종이에는 흰 글자, 밝은 종이에는 검은 글자를 쓴다', () => {
  assert.equal(readableInk('#102040'), '#ffffff');
  assert.equal(readableInk('#fff6e0'), '#000000');
});
