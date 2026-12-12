import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countries, formatMoney, parseAmount } from '../src/domain/countries.ts';

test('나라를 고르면 통화가 정해진다', () => {
  const currencyOf = (code: string) => countries.find((c) => c.code === code)?.currency;
  assert.equal(currencyOf('JP'), 'JPY');
  assert.equal(currencyOf('US'), 'USD');
  assert.equal(currencyOf('FR'), 'EUR');
});

test('통화의 기호와 자릿수로 표기한다', () => {
  assert.equal(formatMoney(1234567, 'JPY'), '¥1,234,567');
  assert.equal(formatMoney(1234.5, 'USD'), '$1,234.50');
  assert.equal(formatMoney(-500, 'KRW'), '-₩500');
});

test('통화 자릿수에 맞지 않는 입력은 거부한다', () => {
  assert.equal(parseAmount('1,200', 'JPY'), 1200);
  assert.equal(parseAmount('342,000원', 'KRW'), 342000);
  assert.equal(parseAmount('¥5,480', 'JPY'), 5480);
  assert.equal(parseAmount('5480엔', 'JPY'), 5480);
  assert.equal(parseAmount('$12.50', 'USD'), 12.5);
  assert.equal(parseAmount('12.34', 'USD'), 12.34);
  assert.equal(parseAmount('-300', 'JPY'), -300);
  for (const [text, currency] of [['12.5', 'JPY'], ['1.234', 'USD'], ['', 'USD'], ['0', 'JPY'], ['abc', 'JPY']]) {
    assert.equal(parseAmount(text, currency), null);
  }
});
