import { rateUnit } from './rate.ts';
import type { WalletEvent } from './types.ts';

/**
 * 외화 금액이 원화로 약 얼마인지 계산한다. 환전과 환율을 적은 준비한 현금 가운데 날짜가 가장 늦은 것의
 * 환율을 쓰고, 같은 날짜면 나중에 입력한 것을 쓴다. 그런 기록이 없으면 null. 참고용이며 합산에는 쓰지 않는다.
 */
export function approxKrw(events: readonly WalletEvent[], currency: string, amount: number): number | null {
  let date = '';
  let won: number | null = null;
  for (const event of events) {
    if (event.currency !== currency || event.date < date) continue;
    if (event.kind === 'openingCash' && event.rate) {
      won = (amount * event.rate) / rateUnit(currency);
    } else if (event.kind === 'exchange') {
      won = (amount * event.krw) / event.amount;
    } else {
      continue;
    }
    date = event.date;
  }
  return won === null ? null : Math.round(won);
}
