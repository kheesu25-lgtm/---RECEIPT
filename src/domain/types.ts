type WalletEntry = {
  /** 사진을 끼워 넣을 자리를 가리킬 때 쓴다. */
  id?: string;
  date: string;
  currency: string;
  amount: number;
  /** 'HH:MM'. 정하지 않았으면 없다. */
  time?: string;
};

export type Exchange = WalletEntry & {
  kind: 'exchange';
  krw: number;
};

/** 출발 전에 결제하는 예약의 종류. ticket은 입장권·교통권, other는 그 밖의 예약이다. */
export type PrepaidCategory = 'flight' | 'lodging' | 'ticket' | 'other';

export type WalletEvent =
  | Exchange
  | (WalletEntry & { kind: 'reexchange'; krw: number })
  | (WalletEntry & { kind: 'openingCash' })
  | (WalletEntry & { kind: 'spend'; method: 'cash' | 'card'; prepaid?: boolean; memo?: string; category?: PrepaidCategory; planId?: string });

export type WalletState = {
  brought: number;
  balance: number;
  cashSpent: number;
  cardSpent: number;
  prepaidSpent: number;
};
