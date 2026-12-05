import assert from 'node:assert/strict';
import { test } from 'node:test';

import { centerAt, cropBox, defaultStore, defaultTotal, framedRect, grow, isCut, MIN_H, MIN_W, rectBetween, rectInFrame, rotatedCropBox, WHOLE } from '../src/domain/cut.ts';
import { deserialize, initialState, serialize } from '../src/domain/saved.ts';
import { isDate } from '../src/domain/trip.ts';

const near = (actual: object, expected: Record<string, number>) => {
  for (const [key, value] of Object.entries(expected)) {
    assert.ok(Math.abs((actual as Record<string, number>)[key] - value) < 1e-9, `${key}: ${JSON.stringify(actual)}`);
  }
};

test('회전한 사진의 가운데와 오린 자리의 좌표가 일치한다', () => {
  near(rotatedCropBox(WHOLE, 2, 100, 90), { height: 200, imageWidth: 200, imageHeight: 100, left: -50, top: 50 });
  near(rotatedCropBox(defaultStore, 2, 100), cropBox(defaultStore, 2, 100));
});

test('원본과 별도로 저장한 회전 각도를 다시 불러온다', () => {
  const frame = { ...WHOLE, angle: -6 };
  const saved = deserialize(serialize({ ...initialState, inbox: ['photo'], inboxFrames: { photo: frame } }));
  assert.deepEqual(saved?.inboxFrames.photo, frame);
  assert.ok(isCut({ photoId: 'photo', store: defaultStore, total: defaultTotal, frame }));
});

test('기울인 범위 안의 조각 위치를 원본으로 옮겼다가 되돌릴 수 있다', () => {
  const frame = { x: 0.12, y: 0.24, w: 0.76, h: 0.5, tilt: 12 };
  const piece = { ...defaultStore, tilt: -4 };
  const original = framedRect(piece, frame, 0.75);
  assert.equal(original.tilt, 8);
  assert.equal(rotatedCropBox(original, 0.75, 100).rotation, -8);
  near(rectInFrame(original, frame, 0.75), piece);
});

test('어느 방향으로 끌어도 같은 자리가 되고 사진 밖으로 나가지 않는다', () => {
  near(rectBetween(0.8, 0.5, 0.2, 0.4), { x: 0.2, y: 0.4, w: 0.6, h: 0.1 });
  near(rectBetween(-0.5, 0.9, 1.5, 1.4), { x: 0, y: 0.9, w: 1, h: 0.1 });
});

test('너무 작게 잡거나 가장자리로 옮겨도 최소 크기를 지키고 안에 남는다', () => {
  near(rectBetween(0.99, 0.99, 0.995, 0.991), { x: 1 - MIN_W, w: MIN_W, h: MIN_H });
  near(centerAt(defaultTotal, 0, 1), { x: 0, y: 1 - defaultTotal.h });
  near(grow(defaultStore, 1, 0), { x: 0, w: 1 });
});

test('조각만 칸을 채우도록 원본의 크기와 위치를 구한다', () => {
  near(cropBox({ x: 0.1, y: 0.5, w: 0.5, h: 0.1 }, 0.5, 200), {
    imageWidth: 400, imageHeight: 800, height: 80, left: -40, top: -400,
  });
});

test('조각 정보는 저장했다가 되살리고, 잘못된 것은 버린다', () => {
  const cut = { photoId: 'p1', store: defaultStore, total: defaultTotal };
  assert.ok(isCut(cut));
  assert.ok(!isCut({ ...cut, total: { x: 0, y: 0, w: 2, h: 0.1 } }));
  const text = serialize({ ...initialState, cuts: { e1: cut, e2: { photoId: 'p2' } as never } });
  assert.deepEqual(deserialize(text)?.cuts, { e1: cut });
});

test('조각이 없던 예전 저장 내용도 읽는다', () => {
  assert.deepEqual(deserialize(JSON.stringify({ version: 1, events: [] }))?.cuts, {});
});

test('달력에 없는 날짜는 거부한다', () => {
  assert.ok(isDate('2028-02-29'));
  for (const bad of ['2027-02-31', '2027-02-29', '2027-13-01', '2027-1-1']) assert.ok(!isDate(bad), bad);
});
