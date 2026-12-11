/** 가져간 돈과 환전에 적는 환율. 환율로 원화를 계산하고, 낸 원화로 환율을 되짚는다. */
import { formatMoney } from './countries.ts';
import type { WalletEvent } from './types.ts';

/** 환율을 말하는 외화의 단위. 한국에서 엔 환율은 100엔당 원이다. */
export const rateUnit = (currency: string) => (['JPY', 'VND', 'IDR'].includes(currency) ? 100 : 1);

/** 입력한 글자를 환율(단위당 원)로 바꾼다. 소수 넷째 자리까지, 0보다 커야 한다. */
export function parseRate(text: string): number | null {
  const cleaned = text.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,4})?$/.test(cleaned)) return null;
  const rate = Number(cleaned);
  return rate > 0 && rate <= 1e7 ? rate : null;
}

export const wonOf = (amount: number, rate: number, currency: string) => Math.round((amount * rate) / rateUnit(currency));

/** 그 기록에 적어 둔 원화. 환율을 적지 않은 가져간 돈과 지출은 null */
export function recordedKrw(event: WalletEvent): number | null {
  switch (event.kind) {
    case 'exchange':
    case 'reexchange':
      return event.krw;
    case 'openingCash':
      return event.rate ? wonOf(event.amount, event.rate, event.currency) : null;
    default:
      return null;
  }
}

export function formatRate(rate: number, currency: string): string {
  const [whole, fraction] = String(Number(rate.toFixed(2))).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return `${formatMoney(rateUnit(currency), currency)} = ₩${grouped}${fraction ? `.${fraction}` : ''}`;
}

/** 가져간 돈·환전 줄 아래에 적는 말. 환전은 낸 원화가 줄에 이미 있어 환율만 적는다. */
export function rateNote(event: WalletEvent): string | null {
  const krw = recordedKrw(event);
  if (krw === null || event.kind === 'spend') return null;
  const typed = event.kind === 'reexchange' ? undefined : event.rate;
  // 영수증에는 외화 1단위당 원으로 짧게 적는다(엔이면 100엔당 930원 → `환율 9.3`).
  const perUnit = (typed ?? (krw * rateUnit(event.currency)) / event.amount) / rateUnit(event.currency);
  const rate = `환율 ${Number(perUnit.toFixed(2))}`;
  return event.kind === 'openingCash' ? `원화 ${formatMoney(krw, 'KRW')}\n${rate}` : rate;
}

/** 가져간 돈을 원화로 합친 값. 원화를 알 수 없는 기록이 하나라도 있으면 null */
export function broughtKrw(events: readonly WalletEvent[], currency: string): number | null {
  let total: number | null = null;
  for (const event of events) {
    if (event.currency !== currency || (event.kind !== 'openingCash' && event.kind !== 'exchange')) continue;
    const krw = recordedKrw(event);
    if (krw === null) return null;
    total = (total ?? 0) + krw;
  }
  return total;
}

/**
 * 가져간 돈을 출발 전에 준비한 돈과 여행 중에 더 환전한 돈으로 나눈다.
 * 준비한 돈은 가져간 현금과 여행 첫날 전의 환전이고, 나머지(until까지)는 여행 중 환전이다.
 */
export function broughtSplit(events: readonly WalletEvent[], currency: string, firstDay: string, until?: string): { before: number; during: number } {
  let before = 0;
  let during = 0;
  for (const event of events) {
    if (event.currency !== currency || (event.kind !== 'openingCash' && event.kind !== 'exchange')) continue;
    if (until && event.date > until) continue;
    if (event.kind === 'openingCash' || !firstDay || event.date < firstDay) before += event.amount;
    else during += event.amount;
  }
  return { before, during };
}
