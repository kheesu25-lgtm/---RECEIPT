type WalletEntry = {
  /** 사진을 끼워 넣을 자리를 가리킬 때 쓴다. */
  id?: string;
  date: string;
  currency: string;
  amount: number;
};

export type Exchange = WalletEntry & {
  kind: 'exchange';
  krw: number;
};

export type WalletEvent =
  | Exchange
  | (WalletEntry & { kind: 'reexchange'; krw: number })
  | (WalletEntry & { kind: 'openingCash' })
  | (WalletEntry & { kind: 'spend'; method: 'cash' | 'card'; prepaid?: boolean; memo?: string; category?: 'flight' | 'lodging' });

export type WalletState = {
  brought: number;
  balance: number;
  cashSpent: number;
  cardSpent: number;
  prepaidSpent: number;
};
