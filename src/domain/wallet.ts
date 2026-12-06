import { myShareOf, paidByOther } from './split.ts';
import type { WalletEvent, WalletState } from './types.ts';

// 소수를 그대로 더하면 오차가 쌓이므로 1/1000 단위 정수로 계산한다. 통화의 소수 자릿수는 최대 3자리다.
const SCALE = 1000;

function toUnits(amount: number, date: string): number {
  const units = Math.round(amount * SCALE);
  if (!Number.isSafeInteger(units) || units / SCALE !== amount) {
    throw new RangeError(`${date}: 금액은 소수 셋째 자리까지만 입력할 수 있습니다`);
  }
  return units;
}

/** 통화별로 여행 중 지출과 현금 잔액을 집계한다. */
export function runWallet(events: readonly WalletEvent[]): Map<string, WalletState> {
  const wallets = new Map<string, WalletState>();

  for (const event of events) {
    if (!Number.isFinite(event.amount) || event.amount === 0 ||
        (event.kind !== 'spend' && event.amount < 0)) {
      throw new RangeError(`${event.date}: 금액이 올바르지 않습니다`);
    }
    if ((event.kind === 'exchange' || event.kind === 'reexchange') &&
        (!Number.isFinite(event.krw) || event.krw <= 0)) {
      throw new RangeError(`${event.date}: 원화 금액은 0보다 커야 합니다`);
    }

    const amount = toUnits(event.amount, event.date);
    // 집계 중에는 1/1000 단위로 보관하고, 반환 직전에 원래 단위로 되돌린다.
    const wallet = wallets.get(event.currency) ?? {
      brought: 0,
      balance: 0,
      cashSpent: 0,
      cardSpent: 0,
      prepaidSpent: 0,
      lentCash: 0,
      borrowedCash: 0,
    };

    switch (event.kind) {
      case 'openingCash':
      case 'exchange':
        wallet.brought += amount;
        wallet.balance += amount;
        break;
      case 'reexchange':
        wallet.balance -= amount;
        break;
      case 'spend': {
        // 지출에는 내 몫만 더하고, 현금 잔액은 실제로 내 지갑에서 나간 만큼 줄인다.
        const mine = event.split ? toUnits(myShareOf(event), event.date) : amount;
        if (event.prepaid) {
          wallet.prepaidSpent += mine;
        } else if (event.method === 'card') {
          wallet.cardSpent += mine;
        } else {
          wallet.cashSpent += mine;
          // 정산을 마쳤으면 받은 친구 몫만큼 다시 늘리고(내가 냈을 때), 친구에게 준 내 몫만큼 줄인다(친구가 냈을 때).
          const settled = !!event.split && event.settled === true;
          if (paidByOther(event)) {
            if (settled) wallet.balance -= mine;
            else wallet.borrowedCash += mine;
          } else {
            wallet.balance -= amount;
            if (settled) wallet.balance += amount - mine;
            else wallet.lentCash += amount - mine;
          }
        }
        break;
      }
    }

    wallets.set(event.currency, wallet);
  }

  for (const wallet of wallets.values()) {
    wallet.brought /= SCALE;
    wallet.balance /= SCALE;
    wallet.cashSpent /= SCALE;
    wallet.cardSpent /= SCALE;
    wallet.prepaidSpent /= SCALE;
    wallet.lentCash /= SCALE;
    wallet.borrowedCash /= SCALE;
  }

  return wallets;
}
