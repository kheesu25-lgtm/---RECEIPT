import { myShareOf } from './split.ts';
import type { WalletEvent } from './types.ts';

/** 여행 중 지출의 항목. 사전비용은 따로 나눈다(PrepaidCategory). */
export type SpendTopic = 'food' | 'transit' | 'shopping' | 'sights' | 'mart' | 'other';

export const spendTopics: readonly { id: SpendTopic; label: string }[] = [
  { id: 'food', label: '식비·카페' },
  { id: 'transit', label: '교통' },
  { id: 'shopping', label: '쇼핑' },
  { id: 'sights', label: '관광·체험' },
  { id: 'mart', label: '편의점·마트' },
  { id: 'other', label: '기타' },
];

export const topicLabel = (topic: SpendTopic | 'none') =>
  topic === 'none' ? '미분류' : spendTopics.find((t) => t.id === topic)?.label ?? '기타';

export const isSpendTopic = (value: unknown): value is SpendTopic =>
  spendTopics.some((t) => t.id === value);

/** 지출의 항목. 고르지 않은 가챠는 쇼핑으로 센다. */
export function topicOf(event: WalletEvent): SpendTopic | 'none' {
  if (event.kind !== 'spend') return 'none';
  return event.topic ?? (event.gacha ? 'shopping' : 'none');
}

export type TopicTotal = { topic: SpendTopic | 'none'; amount: number; count: number };

/** 여행 중 지출(사전비용 제외)을 항목별로 내 몫만 더한다. 많이 쓴 순, 미분류는 맨 뒤. */
export function topicTotals(events: readonly WalletEvent[], currency: string): TopicTotal[] {
  const sums = new Map<SpendTopic | 'none', TopicTotal>();
  for (const event of events) {
    if (event.kind !== 'spend' || event.prepaid || event.currency !== currency) continue;
    const share = myShareOf(event);
    if (share === 0) continue;
    const topic = topicOf(event);
    const total = sums.get(topic) ?? { topic, amount: 0, count: 0 };
    // 소수 통화도 오차 없이 더하도록 1/1000 단위로 계산한다.
    total.amount = Math.round(total.amount * 1000 + share * 1000) / 1000;
    total.count += 1;
    sums.set(topic, total);
  }
  return [...sums.values()]
    .filter((t) => t.amount !== 0)
    .sort((a, b) => (a.topic === 'none' ? 1 : b.topic === 'none' ? -1 : b.amount - a.amount));
}
