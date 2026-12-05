/**
 * 카드 결제는 며칠 뒤 카드사의 환율과 수수료로 청구된다. 청구된 원화를 적어 두면 어림값 대신 그 금액을 쓴다.
 */
import { approxKrw } from './approx.ts';
import { formatMoney } from './countries.ts';
import { myShareOf, paidByOther } from './split.ts';
import type { WalletEvent } from './types.ts';

/** 내 카드로 낸 외화 지출에만 청구 원화를 적는다. */
export const canBill = (event: WalletEvent) =>
  event.kind === 'spend' && event.method === 'card' && event.currency !== 'KRW' && !paidByOther(event);

/** 청구 원화 가운데 내 몫. 적지 않았으면 null. 나눠 낸 지출은 외화 몫의 비율로 나눈다. */
export function billedShare(event: WalletEvent): number | null {
  if (event.kind !== 'spend' || !canBill(event) || event.billed === undefined || event.amount === 0) return null;
  return Math.round((event.billed * myShareOf(event)) / event.amount);
}

export type Won = { won: number; exact: boolean };

/**
 * 외화 합계 total이 원화로 얼마인지. spends는 그 합계에 든 지출이다.
 * 청구 원화를 적은 몫은 그대로 더하고 나머지만 환율로 어림한다. 어림할 환율이 없으면 null.
 */
export function wonOf(
  events: readonly WalletEvent[], currency: string, total: number, spends: readonly WalletEvent[] = [],
): Won | null {
  if (total === 0) return null;
  let rest = total;
  let won = 0;
  for (const event of spends) {
    const billed = event.currency === currency ? billedShare(event) : null;
    if (billed === null) continue;
    rest -= myShareOf(event);
    won += billed;
  }
  if (rest === 0) return { won, exact: true };
  const guess = approxKrw(events, currency, rest);
  return guess === null ? null : { won: won + guess, exact: false };
}

/** 기록 한 줄 아래의 원화 표시 */
export function wonNote(events: readonly WalletEvent[], event: WalletEvent): string | null {
  const billed = billedShare(event);
  if (billed !== null) return billed === 0 ? null : `청구 ${formatMoney(billed, 'KRW')}`;
  const found = wonOf(events, event.currency, myShareOf(event));
  return found && `약 ${formatMoney(found.won, 'KRW')}`;
}

/** 합계 아래의 원화 표시. 모두 청구된 금액이면 '약'을 붙이지 않는다. */
export function totalNote(
  events: readonly WalletEvent[], currency: string, total: number, spends?: readonly WalletEvent[],
): string | null {
  const found = wonOf(events, currency, total, spends);
  return found && `${found.exact ? '청구' : '약'} ${formatMoney(found.won, 'KRW')}`;
}

/** 청구 원화를 적거나(won) 지운다(null). */
export const setBilled = (events: readonly WalletEvent[], id: string, won: number | null): WalletEvent[] =>
  events.map((event) => {
    if (event.id !== id || event.kind !== 'spend') return event;
    const { billed: _before, ...rest } = event;
    return won === null ? rest : { ...rest, billed: won };
  });
