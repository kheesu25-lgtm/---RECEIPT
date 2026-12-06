import { formatMoney } from '../domain/countries.ts';
import { cashOutOf, emptyWallet } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { runWallet } from '../domain/wallet.ts';
import type { Theme } from '../ui/theme.ts';

export const CAPTURE_URL = 'receiptcut://capture';
export const RECEIPTS_URL = 'receiptcut://receipts';

export type WidgetSnapshot = Pick<Theme, 'paper' | 'ink' | 'accent' | 'onAccent'> & {
  funded: string;
  cashSpent: string;
  cash: string;
};

export const initialWidgetSnapshot: WidgetSnapshot = {
  funded: '¥0', cashSpent: '¥0', cash: '¥0', paper: '#fbfbf8', ink: '#111111', accent: '#111111', onAccent: '#ffffff',
};

export function widgetSnapshot(
  events: readonly WalletEvent[], currency: string, theme: Pick<Theme, 'paper' | 'ink' | 'accent' | 'onAccent'>,
): WidgetSnapshot {
  const wallet = runWallet(events).get(currency) ?? emptyWallet;
  const { paper, ink, accent, onAccent } = theme;
  return {
    funded: formatMoney(wallet.brought, currency),
    cashSpent: formatMoney(cashOutOf(wallet), currency),
    cash: formatMoney(wallet.balance, currency),
    paper, ink, accent, onAccent,
  };
}
