import type { SpendTopic } from './topics.ts';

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
  /** 낸 원화를 환율로 계산했을 때 적은 환율. 외화 단위(엔은 100엔)당 원이다. */
  rate?: number;
};

/** 나눠 낸 지출. payer는 낸 사람, shares는 나눠 쓴 사람마다의 비중이다. 나는 'me'다. */
export type Split = { payer: string; shares: Record<string, number> };

/** 출발 전에 결제하는 예약의 종류. ticket은 입장권·교통권, other는 그 밖의 예약이다. */
export type PrepaidCategory = 'flight' | 'lodging' | 'ticket' | 'other';
/** 캡슐 뽑기와 크레인 뽑기 지출. crane이 true면 크레인 뽑기다. */
export type Gacha = { unitPrice: number; count: number; result?: string; crane?: true };

export type WalletEvent =
  | Exchange
  | (WalletEntry & { kind: 'reexchange'; krw: number })
  | (WalletEntry & { kind: 'openingCash'; rate?: number })
  | (WalletEntry & {
      kind: 'spend'; method: 'cash' | 'card'; prepaid?: boolean; memo?: string; category?: PrepaidCategory; split?: Split;
      /** 나눈 돈을 주고받아 정산을 마쳤는지. 마치면 현금에 반영한다. */
      settled?: boolean;
      gacha?: Gacha;
      /** 여행 중 지출의 항목(식비·교통 등). 고르지 않았으면 없다. */
      topic?: SpendTopic;
      /** 카드사가 청구한 원화. 나눠 냈어도 전체 금액이다. */
      billed?: number;
      /** 면세(택스 리펀드) 영수증이 있는 지출. 여행 중 지출에만 붙인다. */
      taxFree?: boolean;
    });

export type WalletState = {
  brought: number;
  balance: number;
  /** 아래 지출 셋은 나눠 낸 것이면 내 몫만 더한다. */
  cashSpent: number;
  cardSpent: number;
  prepaidSpent: number;
  /** 친구 몫까지 내 현금으로 낸 돈 가운데 친구 몫 */
  lentCash: number;
  /** 친구가 현금으로 대신 낸 내 몫 */
  borrowedCash: number;
};
