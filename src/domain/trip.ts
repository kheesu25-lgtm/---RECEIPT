import type { PrepaidCategory, WalletEvent, WalletState } from './types.ts';
import { runWallet } from './wallet.ts';

/** 첫날과 마지막 날은 일차를 더하거나 지울 때 정해지고, 정해지지 않았으면 빈 글자다. title은 영수증 머리에 적는 여행 제목이다. */
export type Trip = {
  startDate: string; endDate: string; title?: string; region?: string;
  /** 다녀온 뒤 적는 여행 한 줄 총평과 만족도(별 1~5개) */
  review?: string; rating?: number;
  /** 여행 영수증에 공통으로 넣는 CODE128 문구 */
  barcodeText?: string;
};

export const MAX_REVIEW = 60;

/** 영수증의 일차 아래에 적는 일자. 직접 적은 표기가 있으면 그대로 쓴다. */
export function dayText(names: Readonly<Record<string, string>>, days: readonly string[], date: string): string {
  return names[date] || `${days.indexOf(date) + 1}일차 · ${date}`;
}

/** 표와 단추에 쓰는 한 줄짜리 일자 */
export function shortDay(names: Readonly<Record<string, string>>, days: readonly string[], date: string): string {
  return names[date]?.split('\n')[0] || `${days.indexOf(date) + 1}일차 ${date.slice(5)}`;
}
export const MAX_DAYS = 60;

/** 날짜를 입력하는 동안 연·월·일 사이에 하이픈을 넣는다. */
export function formatDateInput(text: string): string {
  // `2027.1.15`처럼 점·빗금·하이픈으로 끊어 쓴 한 자리 월·일은 0을 채워 넣는다.
  const normalized = text.normalize('NFKC');
  const parts = normalized.match(/\d+/g) ?? [];
  const trailing = /\D$/.test(normalized);
  const done = (i: number) => i > 0 && i < 3 && (i < parts.length - 1 || trailing);
  if (parts.length <= 3 && parts.every((p, i) => p.length <= (i === 0 ? 4 : 2)) && parts.some((p, i) => done(i) && p.length === 1)) {
    const padded = parts.map((p, i) => (done(i) && p.length === 1 ? `0${p}` : p)).join('-');
    return trailing && parts.length < 3 ? `${padded}-` : padded;
  }
  const digits = text.normalize('NFKC').replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('-');
}

export function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(text);
}

function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/** 출발일을 포함한 여행 일수로 날짜 범위를 만든다. */
export function tripPeriod(startDate: string, count: number): Pick<Trip, 'startDate' | 'endDate'> | null {
  if (!isDate(startDate) || !Number.isInteger(count) || count < 1 || count > MAX_DAYS) return null;
  const end = new Date(Date.parse(startDate) + (count - 1) * 86_400_000).toISOString().slice(0, 10);
  return isDate(end) ? { startDate, endDate: end } : null;
}

export const categoryNames: Record<PrepaidCategory, string> = { flight: '비행기', lodging: '숙소', ticket: '티켓', other: '예약' };

export const isPrepaid = (event: WalletEvent) => event.kind === 'spend' && event.prepaid === true;

/**
 * 일차별 날짜. 기간을 정하지 않았으면 첫 기록부터 마지막 기록까지다.
 * 기간 뒤에 남긴 기록의 날짜도 빠지지 않게 넣는다.
 */
export function tripDays(
  events: readonly WalletEvent[], trip: Trip, currency: string, planDates: readonly string[] = [],
): string[] {
  const dated = events
    .filter((e) => !isPrepaid(e) && e.currency === currency)
    .map((e) => e.date)
    .concat(planDates)
    .filter(isDate)
    .sort();
  const start = trip.startDate || dated[0];
  if (!start) return [];
  const last = [start, trip.endDate, dated.at(-1) ?? ''].sort().at(-1)!;
  const days: string[] = [];
  for (let day = start; day <= last && days.length < MAX_DAYS; day = nextDay(day)) days.push(day);
  for (const date of dated) if (date >= start && !days.includes(date)) days.push(date);
  return days;
}


/** 마지막 일차를 뺀 여행 기간. 하루만 남으면 정해 둔 날을 풀어 다시 기록과 오늘을 따른다. */
export function removeLastDay(days: readonly string[]): Trip {
  return days.length > 2 ? { startDate: days[0], endDate: days[days.length - 2] } : { startDate: '', endDate: '' };
}

export const emptyWallet: WalletState = { brought: 0, balance: 0, cashSpent: 0, cardSpent: 0, prepaidSpent: 0, lentCash: 0, borrowedCash: 0 };

const walletOf = (events: readonly WalletEvent[], currency: string) => runWallet(events).get(currency) ?? emptyWallet;

/** 현금과 카드를 합친 여행 중 지출. 사전비용은 빠진다. */
export const spentOf = (w: WalletState) => Math.round((w.cashSpent + w.cardSpent) * 1000) / 1000;

/** 실제로 내 지갑에서 나간 현금. 친구 몫을 대신 낸 것은 넣고, 친구가 대신 낸 것은 뺀다. */
export const cashOutOf = (w: WalletState) => Math.round((w.cashSpent + w.lentCash - w.borrowedCash) * 1000) / 1000;

/** 그날 하루의 집계(today)와 그날까지의 누적(upTo). */
export function daySummary(events: readonly WalletEvent[], currency: string, date: string) {
  return {
    today: walletOf(events.filter((e) => e.date === date), currency),
    upTo: walletOf(events.filter((e) => e.date <= date), currency),
  };
}

/** 정산에 넣을 일차(날짜)와 사전비용 */
export type Selection = { days: readonly string[]; prepaid: boolean };

/** 고른 일차의 지출과 사전비용을 더한다. 사전비용은 통화별로 나눠 돌려준다. */
export function settle(events: readonly WalletEvent[], currency: string, selection: Selection) {
  const sum = (values: number[]) => values.reduce((total, v) => total + Math.round(v * 1000), 0) / 1000;
  const wallets = selection.days.map((date) => daySummary(events, currency, date).today);
  const cash = sum(wallets.map((w) => w.cashSpent));
  const card = sum(wallets.map((w) => w.cardSpent));
  const prepaid = selection.prepaid
    ? [...runWallet(events.filter(isPrepaid))]
        .map(([code, w]) => [code, w.prepaidSpent] as const)
        .filter(([, value]) => value !== 0)
    : [];
  return { cash, card, spent: sum([cash, card]), prepaid };
}

/** 고른 항목을 "사전비용 + 1~2·4일차"처럼 적는다. */
export function selectionLabel(days: readonly string[], selection: Selection): string {
  const runs: [number, number][] = [];
  days.forEach((date, i) => {
    if (!selection.days.includes(date)) return;
    const last = runs.at(-1);
    if (last && last[1] === i) last[1] = i + 1;
    else runs.push([i + 1, i + 1]);
  });
  const dayText = runs.map(([a, b]) => (a === b ? `${a}` : `${a}~${b}`)).join('·');
  return [selection.prepaid ? '사전비용' : '', dayText && `${dayText}일차`].filter(Boolean).join(' + ');
}

/** 남은 돈을 남은 날로 나눈 하루 사용 가능액. 남은 날이 없거나 돈이 없으면 null. */
export function dailyAllowance(balance: number, daysLeft: number): number | null {
  return daysLeft > 0 && balance > 0 ? Math.floor(balance / daysLeft) : null;
}

export const pageIds = (days: readonly string[]) => ['pre', ...days.map((d) => `day:${d}`), 'now', 'total'];

/** 입력한 날짜에서 맨 끝에 한 자리로 남은 월·일에 0을 채운다(`2027-01-5` → `2027-01-05`). 날짜 모양이 아니면 그대로 둔다. */
export function completeDate(text: string): string {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text.trim());
  return match ? `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}` : text.trim();
}
