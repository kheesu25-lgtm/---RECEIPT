import type { WalletEvent, WalletState } from './types.ts';

/**
 * 가중평균 환율로 현금 지갑을 계산한다 (PRD 5.3).
 * events는 시간순이어야 하며, 추가 환전은 이전 지출의 원화액을 바꾸지 않는다.
 */
export function runWallet(events: readonly WalletEvent[]): WalletState {
  let foreign = 0;
  let krw = 0;
  const spentKrw: number[] = [];

  for (const event of events) {
    if (!(event.foreign > 0)) {
      throw new RangeError(`${event.date}: 외화 금액은 0보다 커야 합니다`);
    }

    if (event.kind === 'exchange') {
      if (!(event.krw > 0)) {
        throw new RangeError(`${event.date}: 원화 금액은 0보다 커야 합니다`);
      }
      foreign += event.foreign;
      krw += event.krw;
      continue;
    }

    if (event.foreign > foreign) {
      throw new RangeError(`${event.date}: 지갑의 현금보다 많이 지출했습니다`);
    }
    const cost = event.foreign === foreign ? krw : Math.round((krw * event.foreign) / foreign);
    foreign -= event.foreign;
    krw -= cost;
    spentKrw.push(cost);
  }

  return { foreign, krw, spentKrw };
}
