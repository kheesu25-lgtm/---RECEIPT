import { formatMoney } from '../domain/countries.ts';
import { dayItems } from '../domain/roll.ts';
import { myShareOf } from '../domain/split.ts';
import { daySummary, spentOf } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Ink, Row, styles as receipt } from './Receipt.tsx';

export function DayExpenseRows({ events, date, currency, spendingOnly = false }: {
  events: readonly WalletEvent[]; date: string; currency: string; spendingOnly?: boolean;
}) {
  const transactions = dayItems(events, [], date, currency)
    .flatMap((item) => item.kind === 'event' && item.event.kind !== 'reexchange' ? [item.event] : [])
    .filter((event) => !spendingOnly || (event.kind === 'spend' && myShareOf(event) > 0));
  const subtotal = spentOf(daySummary(spendingOnly ? transactions : events, currency, date).today);
  const signedAmount = (amount: number) => {
    const value = formatMoney(Math.abs(amount), currency);
    return amount === 0 ? value : `${amount > 0 ? '+' : '−'} ${value}`;
  };
  return (
    <>
      {spendingOnly && !transactions.length && <Ink muted style={receipt.center}>이날 쓴 내역이 없어요.</Ink>}
      {transactions.map((event) => {
        const label = event.kind === 'spend'
          ? `${event.memo?.trim() || '지출'} · ${event.method === 'cash' ? '현금' : '카드'}`
          : event.kind === 'exchange' ? '환전' : '가져간 현금';
        const amount = event.kind === 'spend' ? -myShareOf(event) : event.amount;
        return <Row key={event.id} label={label} value={spendingOnly ? formatMoney(-amount, currency) : signedAmount(amount)} />;
      })}
      <Row label="하루 소계" value={spendingOnly ? formatMoney(subtotal, currency) : signedAmount(-subtotal)} bold />
    </>
  );
}
