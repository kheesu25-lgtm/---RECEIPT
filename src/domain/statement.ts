import { formatMoney } from './countries.ts';
import { starsText } from './rating.ts';
import type { Memory } from './saved.ts';
import { myShareOf } from './split.ts';
import { topicLabel, topicOf, topicTotals, topicWayText } from './topics.ts';
import { categoryNames, settle, shortDay, tripDays, type Trip } from './trip.ts';
import type { WalletEvent } from './types.ts';

/** 표 한 칸. 숫자는 숫자로 두어 엑셀이 합계를 낼 수 있게 한다. */
export type Cell = string | number;
export type Sheet = { name: string; rows: Cell[][] };

export type Statement = {
  title: string;
  /** 명세서 표와 요약 표. CSV·엑셀·PDF가 같은 내용을 쓴다. */
  sheets: Sheet[];
};

export const statementHeader = ['일차', '날짜', '시각', '구분', '내용', '결제', '항목', '통화', '내 몫', '결제 금액', '면세', '낸 원화', '환율(외화 단위당 원)'] as const;

const byTime = (a: WalletEvent, b: WalletEvent) =>
  a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '');

function kindOf(event: WalletEvent): string {
  switch (event.kind) {
    case 'spend': return event.prepaid ? `사전비용·${categoryNames[event.category ?? 'other']}` : '지출';
    case 'exchange': return '환전';
    case 'reexchange': return '재환전';
    case 'openingCash': return '준비한 현금';
  }
}

/** 지출은 그 나라 통화로만, 원화는 환전 줄에만 적는다. */
function rowOf(event: WalletEvent, days: readonly string[], dayNames: Readonly<Record<string, string>>): Cell[] {
  const prepaid = event.kind === 'spend' && event.prepaid;
  const day = prepaid || !days.includes(event.date) ? '사전' : shortDay(dayNames, days, event.date);
  const spend = event.kind === 'spend' ? event : undefined;
  const exchange = event.kind === 'exchange' || event.kind === 'reexchange' ? event : undefined;
  const rate = event.kind === 'exchange'
    ? event.rate ?? Math.round((event.krw / event.amount) * 10_000) / 10_000
    : '';
  return [
    day, event.date, event.time ?? '', kindOf(event),
    spend?.memo?.trim() ?? '',
    spend ? (spend.method === 'cash' ? '현금' : '카드') : '',
    spend && !spend.prepaid ? topicLabel(topicOf(spend)) : '',
    event.currency,
    // 환전·준비한 현금은 경비가 아니라서 '내 몫'을 비워 두어, 이 열만 더하면 지출 합계가 된다.
    spend ? myShareOf(spend) : '',
    event.amount,
    spend?.taxFree ? '면세' : '',
    exchange ? exchange.krw : '',
    rate,
  ];
}

const money = (amount: number, currency: string) => formatMoney(amount, currency);

type Spend = Extract<WalletEvent, { kind: 'spend' }>;
const sumShares = (spends: readonly Spend[]) => spends.reduce((sum, e) => sum + Math.round(myShareOf(e) * 1000), 0) / 1000;

export function buildStatement(input: {
  events: readonly WalletEvent[]; trip: Trip; currency: string;
  dayNames: Readonly<Record<string, string>>; memories: readonly Memory[];
}): Statement {
  const { events, trip, currency, dayNames, memories } = input;
  const days = tripDays(events, trip, currency);
  const sorted = [...events].sort(byTime);
  const sheet: Sheet = { name: '명세서', rows: [[...statementHeader], ...sorted.map((event) => rowOf(event, days, dayNames))] };

  const dayTotal = settle(events, currency, { days, prepaid: true });
  // 출발일 전에 적은 지출은 일차에 들지 않지만 총 정산 화면의 여행 중 지출에는 들어가므로 명세서도 같게 센다.
  const before = sorted.filter((e): e is Spend => e.kind === 'spend' && !e.prepaid && e.currency === currency && !days.includes(e.date));
  const beforeOf = (way: 'cash' | 'card') => sumShares(before.filter((e) => e.method === way));
  const add = (a: number, b: number) => Math.round((a + b) * 1000) / 1000;
  const total = { ...dayTotal, cash: add(dayTotal.cash, beforeOf('cash')), card: add(dayTotal.card, beforeOf('card')) };
  total.spent = add(total.cash, total.card);
  const topics = topicTotals(events, currency);
  const taxFree = sorted.flatMap((e) => (e.kind === 'spend' && e.taxFree && !e.prepaid && e.currency === currency ? [e] : []));
  const taxFreeSum = sumShares(taxFree);

  const summary: Cell[][] = [['구분', '내용', '값']];
  const title = trip.title?.trim() || (trip.region ? `${trip.region} 여행` : '여행');
  summary.push(['여행', '이름', title]);
  if (trip.startDate) summary.push(['여행', '기간', `${trip.startDate} ~ ${trip.endDate || trip.startDate}`]);
  summary.push(['경비', '현금 지출', money(total.cash, currency)]);
  summary.push(['경비', '카드 지출', money(total.card, currency)]);
  summary.push(['경비', '여행 중 지출 합계', money(total.spent, currency)]);
  for (const [code, value] of total.prepaid) summary.push(['경비', '사전비용', money(value, code)]);
  for (const t of topics) summary.push(['항목별', `${topicLabel(t.topic)} (${t.count}건) · ${topicWayText(t, currency)}`, money(t.amount, currency)]);
  summary.push(['면세', `면세 영수증 ${taxFree.length}건`, money(taxFreeSum, currency)]);
  for (const e of taxFree) summary.push(['면세', `${e.date} ${e.memo?.trim() || '지출'}`, money(myShareOf(e), currency)]);
  for (const m of memories) summary.push(['추억 품목', m.text, '']);
  if (trip.rating) summary.push(['총평', '만족도', starsText(trip.rating)]);
  if (trip.review) summary.push(['총평', '한 줄 총평', trip.review]);

  // 일자별 상세: 날짜마다 품목을 늘어놓고 하루 소계를 붙인다.
  const detail: Cell[][] = [['일차', '날짜', '시각', '내용', '결제', '항목', '통화', '금액(내 몫)', '비고']];
  for (const date of days) {
    const day = sorted.filter((e): e is Spend => e.kind === 'spend' && !e.prepaid && e.currency === currency && e.date === date);
    if (day.length === 0) continue;
    for (const e of day) {
      const notes = [
        e.taxFree ? '면세' : '',
        e.split ? `나눠 냄(전체 ${money(e.amount, currency)})` : '',
        e.gacha ? `${e.gacha.crane ? '크레인 뽑기' : '가챠'} ${money(e.gacha.unitPrice, currency)} × ${e.gacha.count}${e.gacha.result ? ` → ${e.gacha.result}` : ''}` : '',
      ].filter(Boolean).join(', ');
      detail.push([shortDay(dayNames, days, date), date, e.time ?? '', e.memo?.trim() ?? '', e.method === 'cash' ? '현금' : '카드', topicLabel(topicOf(e)), currency, myShareOf(e), notes]);
    }
    detail.push([shortDay(dayNames, days, date), date, '', '하루 소계', '', '', currency, sumShares(day), '']);
  }
  if (before.length) {
    for (const e of before) {
      const notes = [e.taxFree ? '면세' : '', e.split ? `나눠 냄(전체 ${money(e.amount, currency)})` : ''].filter(Boolean).join(', ');
      detail.push(['출발 전', e.date, e.time ?? '', e.memo?.trim() ?? '', e.method === 'cash' ? '현금' : '카드', topicLabel(topicOf(e)), currency, myShareOf(e), notes]);
    }
    detail.push(['출발 전', '', '', '출발 전 소계', '', '', currency, sumShares(before), '']);
  }
  detail.push(['', '', '', '여행 중 지출 합계', '', '', currency, total.spent, '']);

  const taxRows: Cell[][] = [['날짜', '내용', '결제', '통화', '금액(내 몫)']];
  for (const e of taxFree) taxRows.push([e.date, e.memo?.trim() ?? '', e.method === 'cash' ? '현금' : '카드', currency, myShareOf(e)]);
  taxRows.push(['', `면세 ${taxFree.length}건 합계`, '', currency, taxFreeSum]);

  const memoryRows: Cell[][] = [['구분', '내용']];
  for (const m of memories) memoryRows.push(['추억 품목', m.text]);
  if (trip.rating) memoryRows.push(['만족도', starsText(trip.rating)]);
  if (trip.review) memoryRows.push(['한 줄 총평', trip.review]);

  return {
    title,
    sheets: [
      sheet,
      { name: '일자별 상세', rows: detail },
      { name: '면세 영수증', rows: taxRows },
      { name: '추억·총평', rows: memoryRows },
      { name: '요약', rows: summary },
    ],
  };
}

const csvCell = (cell: Cell) => {
  // 엑셀에서 수식으로 읽히지 않게 =, +, -, @로 시작하는 글자 앞에 따옴표를 붙인다. 숫자는 그대로 둔다.
  const text = typeof cell === 'number' ? String(cell) : /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** 엑셀이 한글을 바로 읽도록 BOM을 붙인 CSV. CSV는 시트가 없어서, 명세서 뒤에 빈 줄과 `[시트 이름]` 줄을 두고 나머지 표를 잇는다. */
export function toCsv(statement: Statement): string {
  const blocks = statement.sheets.map((sheet, i) => [...(i === 0 ? [] : [[`[${sheet.name}]`]]), ...sheet.rows].map((row) => row.map(csvCell).join(',')).join('\r\n'));
  return `﻿${blocks.join('\r\n\r\n')}\r\n`;
}

const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** 인쇄해서 PDF로 저장할 문서. 글꼴은 기기에 있는 것을 쓴다. */
export function toHtml(statement: Statement): string {
  const tables = statement.sheets.map((sheet) => {
    const [head, ...body] = sheet.rows;
    const cell = (tag: string, value: Cell) =>
      `<${tag}${typeof value === 'number' ? ' class="n"' : ''}>${escapeHtml(String(value))}</${tag}>`;
    return `<h2>${escapeHtml(sheet.name)}</h2><table><thead><tr>${head.map((c) => cell('th', c)).join('')}</tr></thead>` +
      `<tbody>${body.map((row) => `<tr>${row.map((c) => cell('td', c)).join('')}</tr>`).join('')}</tbody></table>`;
  }).join('');
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>${escapeHtml(statement.title)} 총 경비 명세서</title>` +
    `<style>@page{size:A4 landscape;margin:12mm}body{font-family:'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif;font-size:10px;color:#111}` +
    `h1{font-size:16px;margin:0 0 4px}h2{font-size:12px;margin:14px 0 4px}table{border-collapse:collapse;width:100%}` +
    `th,td{border:1px solid #999;padding:2px 4px;text-align:left}th{background:#eee}td.n,th.n{text-align:right}tr{page-break-inside:avoid}</style></head>` +
    `<body><h1>${escapeHtml(statement.title)} · 총 경비 명세서</h1>${tables}</body></html>`;
}
