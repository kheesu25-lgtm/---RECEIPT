import type { WalletEvent } from './types.ts';

/** PRD의 오사카 예시 (환율은 설명용 가정값) */
export const osakaEvents: WalletEvent[] = [
  { kind: 'exchange', date: '1일차', krw: 460_000, currency: 'JPY', amount: 50_000 },
  { kind: 'spend', method: 'cash', date: '1일차', currency: 'JPY', amount: 20_000 },
  { kind: 'spend', method: 'cash', date: '2일차', currency: 'JPY', amount: 10_000 },
  { kind: 'exchange', date: '3일차', krw: 285_000, currency: 'JPY', amount: 30_000 },
  { kind: 'spend', method: 'cash', date: '3일차', currency: 'JPY', amount: 10_000 },
];
