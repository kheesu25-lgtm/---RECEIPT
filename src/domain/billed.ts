/**
 * 카드 결제는 며칠 뒤 카드사의 환율과 수수료로 청구된다. 청구된 원화를 적어 두면 어림값 대신 그 금액을 쓴다.
 */
import { approxKrw } from './approx.ts';
import { formatMoney } from './countries.ts';
import { myShareOf, paidByOther } from './split.ts';
import type { Exchange, WalletEvent } from './types.ts';

/** 내 카드로 낸 외화 지출에만 청구 원화를 적는다. */
export const canBill = (event: WalletEvent) =>
  event.kind === 'spend' && event.method === 'card' && event.currency !== 'KRW' && !paidByOther(event);

/** 청구 원화 가운데 내 몫. 적지 않았으면 null. 나눠 낸 지출은 외화 몫의 비율로 나눈다. */
export function billedShare(event: WalletEvent): number | null {
  if (event.kind !== 'spend' || !canBill(event) || event.billed === undefined || event.amount === 0) return null;
  return Math.round((event.billed * myShareOf(event)) / event.amount);
}

export type Won = { won: number; exact: boolean; exchangeBased?: true };

/** 같은 환율로 마련한 현금만 썼으면 환전 기록의 실제 결제액을 기준으로 계산한다. */
function matchingExchangeKrw(
  events: readonly WalletEvent[], currency: string, total: number, spends: readonly WalletEvent[],
): number | null {
  const funds = events.filter((event) => event.currency === currency
    && (event.kind === 'exchange' || event.kind === 'openingCash') && event.amount > 0);
  const exchanges = funds.filter((event): event is Exchange => event.kind === 'exchange' && event.krw > 0);
  if (!exchanges.length || exchanges.length !== funds.length) return null;
  const matching = spends.filter((event) => event.currency === currency);
  if (!matching.length || matching.some((event) => event.kind !== 'spend' || event.method !== 'cash'
    || paidByOther(event) || !exchanges.some((exchange) => exchange.date <= event.date))) return null;
  const sum = matching.reduce((amount, event) => amount + myShareOf(event), 0);
  const exchanged = exchanges.reduce((amount, exchange) => amount + exchange.amount, 0);
  if (Math.abs(sum - total) >= 0.000001 || Math.abs(total) > exchanged) return null;
  // 쓴 날까지 환전한 돈의 평균 환율로 계산한다. 나중에 환율이 다르게 한 환전은 그 전에 쓴 돈에 영향을 주지 않는다.
  // 더하는 순서가 달라도 같은 값이 나오게 날짜·id 순으로 센다(부동소수 합이 순서에 따라 1원 달라질 수 있다).
  const ordered = [...matching].sort((a, b) => (a.date + (a.id ?? '')).localeCompare(b.date + (b.id ?? '')));
  let won = 0;
  for (const event of ordered) {
    const lots = exchanges.filter((exchange) => exchange.date <= event.date);
    const lotAmount = lots.reduce((amount, exchange) => amount + exchange.amount, 0);
    const lotPaid = lots.reduce((amount, exchange) => amount + exchange.krw, 0);
    won += (myShareOf(event) * lotPaid) / lotAmount;
  }
  return Math.round(won);
}

/**
 * 외화 합계 total이 원화로 얼마인지. spends는 그 합계에 든 지출이다.
 * 청구 원화를 적은 몫은 그대로 더하고 나머지만 환율로 어림한다. 어림할 환율이 없으면 null.
 */
export function wonOf(
  events: readonly WalletEvent[], currency: string, total: number, spends: readonly WalletEvent[] = [],
): Won | null {
  if (total === 0) return null;
  const exchangeWon = matchingExchangeKrw(events, currency, total, spends);
  if (exchangeWon !== null) return { won: exchangeWon, exact: false, exchangeBased: true };
  let rest = total;
  let won = 0;
  const unbilled: WalletEvent[] = [];
  for (const event of spends) {
    const billed = event.currency === currency ? billedShare(event) : null;
    if (billed === null) {
      unbilled.push(event);
      continue;
    }
    rest -= myShareOf(event);
    won += billed;
  }
  if (rest === 0) return { won, exact: true };
  // 청구 원화를 적지 않은 현금 지출은 환전 기록으로 계산한다.
  const dated = matchingExchangeKrw(events, currency, rest, unbilled);
  if (dated !== null) return won === 0 ? { won: dated, exact: false, exchangeBased: true } : { won: won + dated, exact: false };
  const guess = approxKrw(events, currency, rest);
  return guess === null ? null : { won: won + guess, exact: false };
}

/** 기록 한 줄 아래의 원화 표시 */
export function wonNote(events: readonly WalletEvent[], event: WalletEvent): string | null {
  const billed = billedShare(event);
  if (billed !== null) return billed === 0 ? null : `청구 ${formatMoney(billed, 'KRW')}`;
  const found = wonOf(events, event.currency, myShareOf(event), [event]);
  return found && `${found.exchangeBased ? '환전 기준' : '약'} ${formatMoney(found.won, 'KRW')}`;
}

/** 합계 아래의 원화 표시. 모두 청구된 금액이면 '약'을 붙이지 않는다. */
export function totalNote(
  events: readonly WalletEvent[], currency: string, total: number, spends?: readonly WalletEvent[],
): string | null {
  const found = wonOf(events, currency, total, spends);
  return found && `${found.exchangeBased ? '환전 기준' : found.exact ? '청구' : '약'} ${formatMoney(found.won, 'KRW')}`;
}

/** 청구 원화를 적거나(won) 지운다(null). */
export const setBilled = (events: readonly WalletEvent[], id: string, won: number | null): WalletEvent[] =>
  events.map((event) => {
    if (event.id !== id || event.kind !== 'spend') return event;
    const { billed: _before, ...rest } = event;
    return won === null ? rest : { ...rest, billed: won };
  });
