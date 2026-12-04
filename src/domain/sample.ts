import type { WalletEvent } from './types.ts';

/** PRD의 오사카 예시 (환율은 설명용 가정값) */
export const osakaEvents: WalletEvent[] = [
  { kind: 'exchange', date: '1일차', krw: 460_000, foreign: 50_000 },
  { kind: 'spend', date: '1일차', foreign: 20_000 },
  { kind: 'spend', date: '2일차', foreign: 10_000 },
  { kind: 'exchange', date: '3일차', krw: 285_000, foreign: 30_000 },
  { kind: 'spend', date: '3일차', foreign: 10_000 },
];
