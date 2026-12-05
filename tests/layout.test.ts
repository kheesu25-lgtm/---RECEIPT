import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultLayout, moveAnchor, moveTo, topLimit, resize, rotate, stick } from '../src/domain/layout.ts';

test('크기와 기울기는 정해진 범위에서 바뀐다', () => {
  assert.equal(resize(defaultLayout, 0.1).width, 1.1);
  assert.equal(resize(defaultLayout, 9).width, 1.3);
  assert.equal(resize(defaultLayout, -9).width, 0.2);
  assert.equal(rotate(defaultLayout, -3).rotation, -3);
  assert.equal(rotate(defaultLayout, 99).rotation, 30);
});

test('붙인 사진은 영수증 밖으로 삐져나가되 중심은 종이 안에 남는다', () => {
  const stuck = stick(defaultLayout, 0.4);
  assert.equal(stuck.placement, 'float');
  assert.ok(stuck.x + stuck.width > 1);
  assert.notEqual(stuck.rotation, 0);
  assert.equal(moveTo(stuck, -5, 0.5, 2).x, -0.25);
  assert.equal(moveTo(stuck, 5, 9, 2).x, 0.75);
  assert.equal(moveTo(stuck, 5, 9, 2).y, 2);
});

test('붙인 것은 영수증 머리를 지나 종이 위 끝에 걸치도록 올릴 수 있다', () => {
  const stuck = stick(defaultLayout, 0.4);
  assert.equal(moveTo(stuck, 0.5, -9, 2).y, -0.2);
  assert.equal(moveTo(stuck, 0.5, -9, 2, topLimit(0.3)).y, -0.35);
  assert.equal(topLimit(0.05), -0.2);
});

test('내용 안의 자리를 위아래로 옮긴다', () => {
  const anchors = ['top', 'event:a', 'records', 'bottom'];
  assert.equal(moveAnchor(anchors, 'bottom', -1), 'records');
  assert.equal(moveAnchor(anchors, 'top', -1), 'top');
  assert.equal(moveAnchor(anchors, 'event:gone', -1), 'records');
});
