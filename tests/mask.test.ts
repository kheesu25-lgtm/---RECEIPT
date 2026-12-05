import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countries, formatMoney } from '../src/domain/countries.ts';
import { maskMoney } from '../src/domain/mask.ts';

test('앱이 적는 모든 통화의 금액을 가린다', () => {
  for (const { currency } of countries) {
    for (const amount of [5, 1234567, -1190]) {
      assert.doesNotMatch(maskMoney(`합계 ${formatMoney(amount, currency)}`), /\d/, `${currency} ${amount}`);
    }
  }
});

test('문장 속 원화·엔화·사용률도 가린다', () => {
  assert.equal(maskMoney('2027-01-10 환전 (낸 돈 ₩100,000)'), '2027-01-10 환전 (낸 돈 ₩•••)');
  assert.equal(maskMoney('약 ₩9,800'), '약 ₩•••');
  assert.equal(maskMoney('라멘 1,190엔, 표 3만 원'), '라멘 •••엔, 표 •••원');
  assert.equal(maskMoney('42%'), '•••%');
  assert.equal(maskMoney(formatMoney(-1190, 'JPY')), '¥•••');
  assert.equal(maskMoney('¥1,200 3건'), '¥••• 3건');
});

test('날짜·시각·일차는 남긴다', () => {
  const text = '3일차 01-12 09:30 오사카성';
  assert.equal(maskMoney(text), text);
});
