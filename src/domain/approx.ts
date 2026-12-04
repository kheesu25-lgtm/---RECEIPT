import type { Exchange, WalletEvent } from './types.ts';

/**
 * 외화 금액이 원화로 약 얼마인지 계산한다. 날짜가 가장 늦은 환전의 환율을 쓰고,
 * 같은 날짜면 나중에 입력한 것을 쓴다. 환전 기록이 없으면 null. 참고용이며 합산에는 쓰지 않는다.
 */
export function approxKrw(events: readonly WalletEvent[], currency: string, amount: number): number | null {
  let latest: Exchange | undefined;
  for (const event of events) {
    if (event.kind === 'exchange' && event.currency === currency && (!latest || event.date >= latest.date)) {
      latest = event;
    }
  }
  return latest ? Math.round((amount * latest.krw) / latest.amount) : null;
}
