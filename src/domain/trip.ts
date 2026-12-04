import type { WalletEvent, WalletState } from './types.ts';
import { runWallet } from './wallet.ts';

/**
 * 여행 기간. 날짜는 일차를 나누는 데 쓰고, 정하지 않았으면 빈 글자다.
 * label은 영수증에 날짜 대신 적는 자유로운 기간 표기다.
 */
export type Trip = { startDate: string; endDate: string; label?: string };

/** 영수증 머리에 적을 기간. 직접 적은 표기가 있으면 그대로 쓴다. */
export function periodText({ startDate, endDate, label }: Trip): string {
  if (label) return label;
  return startDate ? `${startDate} ~ ${endDate}` : '';
}

export const MAX_DAYS = 60;

export function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(text);
}

function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/** 입력한 기간이 잘못됐으면 이유를, 괜찮으면 null을 돌려준다. */
export function checkTrip({ startDate, endDate }: Trip): string | null {
  if (!startDate && !endDate) return null;
  if (!isDate(startDate) || !isDate(endDate)) return '날짜를 2027-01-31 형식으로 입력하세요';
  if (endDate < startDate) return '돌아오는 날이 출발일보다 빠릅니다';
  const days = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000 + 1;
  return days > MAX_DAYS ? `여행 기간은 ${MAX_DAYS}일까지 정할 수 있습니다` : null;
}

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

/** 마지막 일차 다음 날을 하루 더한 여행 기간. */
export function addDay(days: readonly string[]): Trip {
  return { startDate: days[0], endDate: nextDay(days[days.length - 1]) };
}

/** 마지막 일차를 뺀 여행 기간. 1일차는 남긴다. */
export function removeLastDay(days: readonly string[]): Trip {
  return { startDate: days[0], endDate: days[Math.max(days.length - 2, 0)] };
}

export const emptyWallet: WalletState = { brought: 0, balance: 0, cashSpent: 0, cardSpent: 0, prepaidSpent: 0 };

const walletOf = (events: readonly WalletEvent[], currency: string) => runWallet(events).get(currency) ?? emptyWallet;

/** 현금과 카드를 합친 여행 중 지출. 사전 지출은 빠진다. */
export const spentOf = (w: WalletState) => Math.round((w.cashSpent + w.cardSpent) * 1000) / 1000;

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

/** 앱을 열었을 때 보여줄 페이지: 여행 중이면 오늘, 끝났으면 총 경비. */
export function defaultPage(days: readonly string[], trip: Trip, today: string): string {
  if (days.includes(today)) return `day:${today}`;
  const last = days.at(-1);
  if (!last || today < last) return 'pre';
  return trip.endDate && today > trip.endDate ? 'total' : 'now';
}
