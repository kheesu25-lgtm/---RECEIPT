import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deserialize, initialState, serialize } from '../src/domain/saved.ts';
import { buildStatement, toCsv, toHtml } from '../src/domain/statement.ts';
import type { WalletEvent } from '../src/domain/types.ts';
import { toXlsx } from '../src/domain/xlsx.ts';

const events: WalletEvent[] = [
  { id: 'a', kind: 'exchange', date: '2027-01-10', currency: 'JPY', amount: 50000, krw: 460000, rate: 920 },
  { id: 'b', kind: 'spend', date: '2027-01-10', time: '12:30', currency: 'JPY', amount: 1800, method: 'cash', memo: '라멘, "특"', topic: 'food' },
  { id: 'c', kind: 'spend', date: '2027-01-11', currency: 'JPY', amount: 12000, method: 'card', memo: '=약국', topic: 'shopping', taxFree: true },
  { id: 'd', kind: 'spend', date: '2027-01-09', currency: 'KRW', amount: 300000, method: 'card', prepaid: true, category: 'flight', memo: '항공' },
];
const trip = { startDate: '2027-01-10', endDate: '2027-01-11', title: '오사카', review: '또 가고 싶다', rating: 4 };
const build = () => buildStatement({ events, trip, currency: 'JPY', dayNames: {}, memories: [{ id: 'm', text: '라멘 3그릇' }] });

test('명세서는 지출을 그 나라 통화로, 원화는 환전 줄에만 적는다', () => {
  const { sheets } = build();
  const sheet = sheets[0];
  const summary = sheets.find((x) => x.name === '요약')!;
  assert.equal(sheet.rows.length, events.length + 1);
  const exchange = sheet.rows.find((r) => r[3] === '환전')!;
  assert.deepEqual([exchange[7], exchange[9], exchange[11], exchange[12]], ['JPY', 50000, 460000, 920]);
  const ramen = sheet.rows.find((r) => r[4] === '라멘, "특"')!;
  assert.equal(ramen[11], '');
  const texts = summary.rows.map((r) => r.join(' '));
  assert.ok(texts.some((t) => t.includes('여행 중 지출 합계') && t.includes('13,800')));
  assert.ok(texts.some((t) => t.includes('면세 영수증 1건') && t.includes('12,000')));
  assert.ok(texts.some((t) => t.includes('추억 품목') && t.includes('라멘 3그릇')));
  assert.ok(texts.some((t) => t.includes('★★★★☆')) && texts.some((t) => t.includes('또 가고 싶다')));
});

test('사전비용 줄은 일차 대신 사전으로 적고 날짜순으로 둔다', () => {
  const rows = build().sheets[0].rows.slice(1);
  assert.deepEqual(rows.map((r) => r[1]), ['2027-01-09', '2027-01-10', '2027-01-10', '2027-01-11']);
  assert.equal(rows[0][0], '사전');
  assert.equal(rows[0][3], '사전비용·비행기');
});

test('CSV는 BOM이 있고, 쉼표·따옴표를 감싸며, 수식처럼 읽히는 글자를 막는다', () => {
  const csv = toCsv(build());
  assert.ok(csv.startsWith('﻿일차,날짜'));
  assert.ok(csv.includes('"라멘, ""특"""'));
  assert.ok(csv.includes("'=약국"));
});

test('PDF용 문서는 HTML 특수 문자를 바꾼다', () => {
  const html = toHtml(buildStatement({ events: [{ ...events[1], memo: '<b>&' } as WalletEvent], trip, currency: 'JPY', dayNames: {}, memories: [] }));
  assert.ok(html.includes('&lt;b&gt;&amp;'));
  assert.ok(!html.includes('<b>&'));
});

test('엑셀 파일은 zip 머리와 시트 파일을 담는다', () => {
  const bytes = toXlsx(build().sheets);
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  assert.ok(text.includes('xl/worksheets/sheet2.xml'));
  assert.ok(text.includes('라멘 3그릇'));
});

test('출발일 전에 적은 지출도 명세서의 여행 중 지출 합계에 넣는다', () => {
  const early: WalletEvent[] = [
    ...events,
    { id: 'e', kind: 'spend', date: '2027-01-09', currency: 'JPY', amount: 700, method: 'cash', memo: '공항 편의점' },
  ];
  const { sheets } = buildStatement({ events: early, trip, currency: 'JPY', dayNames: {}, memories: [] });
  const detail = sheets.find((x) => x.name === '일자별 상세')!.rows;
  assert.ok(detail.some((r) => r[3] === '공항 편의점' && r[0] === '출발 전' && r[7] === 700));
  assert.deepEqual(detail.at(-1)?.slice(3, 8), ['여행 중 지출 합계', '', '', 'JPY', 14500]);
  const summary = sheets.find((x) => x.name === '요약')!.rows.map((r) => r.join(' '));
  assert.ok(summary.some((t) => t.includes('현금 지출') && t.includes('2,500')));
  assert.ok(summary.some((t) => t.includes('여행 중 지출 합계') && t.includes('14,500')));
});

test('면세·추억 품목·총평을 저장하고 되살린다. 잘못된 값은 버린다', () => {
  const state = { ...initialState, events, trip, memories: [{ id: 'm', text: '라멘 3그릇' }] };
  assert.deepEqual(deserialize(serialize(state)), state);
  const read = deserialize(JSON.stringify({
    version: 1, trip: { startDate: '', endDate: '', rating: 9, review: '  ' },
    memories: [{ id: 'x', text: ' ' }, { id: 'y', text: 'ok' }, { text: 'no id' }],
    events: [
      { id: 'p', kind: 'spend', date: '2027-01-10', currency: 'KRW', amount: 100, method: 'card', prepaid: true, taxFree: true },
      { id: 'q', kind: 'spend', date: '2027-01-10', currency: 'JPY', amount: 100, method: 'cash', taxFree: 'yes' },
    ],
  }))!;
  assert.deepEqual(read.memories, [{ id: 'y', text: 'ok' }]);
  assert.equal(read.trip.rating, undefined);
  assert.equal(read.trip.review, undefined);
  assert.ok(read.events.every((e) => !('taxFree' in e)));
});

test('일자별 상세·면세·추억 시트를 따로 만든다', () => {
  const sheets = build().sheets;
  assert.deepEqual(sheets.map((x) => x.name), ['명세서', '일자별 상세', '면세 영수증', '추억·총평', '요약']);
  const detail = sheets[1].rows.map((r) => r.join('|'));
  assert.ok(detail.some((r) => r.includes('이치란') || r.includes('라멘')));
  assert.ok(detail.filter((r) => r.includes('하루 소계')).length === 2);
  assert.ok(detail.at(-1)!.includes('여행 중 지출 합계') && detail.at(-1)!.includes('13800'));
  assert.ok(detail.some((r) => r.includes('면세')));
  assert.deepEqual(sheets[2].rows.at(-1), ['', '면세 1건 합계', '', 'JPY', 12000]);
  assert.deepEqual(sheets[3].rows.slice(1).map((r) => r[1]), ['라멘 3그릇', '★★★★☆', '또 가고 싶다']);
  const csv = toCsv(build());
  assert.ok(csv.includes('\r\n\r\n[일자별 상세]\r\n') && csv.includes('[면세 영수증]'));
});
