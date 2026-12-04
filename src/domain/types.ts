/** 환전: 낸 원화(수수료 포함)와 받은 외화 */
export type Exchange = {
  kind: 'exchange';
  date: string;
  krw: number;
  foreign: number;
};

/** 현금 지출 (외화) */
export type CashSpend = {
  kind: 'spend';
  date: string;
  foreign: number;
};

export type WalletEvent = Exchange | CashSpend;

export type WalletState = {
  /** 남은 외화 */
  foreign: number;
  /** 남은 외화의 원화 가치 */
  krw: number;
  /** 현금 지출별 원화액 (입력 순서) */
  spentKrw: number[];
};
