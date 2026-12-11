import { formatMoney } from './countries.ts';
import { myShareOf } from './split.ts';
import type { WalletEvent } from './types.ts';

/** 여행 중 지출의 기본 항목. 사전비용은 따로 나눈다(PrepaidCategory). */
export type FixedTopic = 'food' | 'transit' | 'shopping' | 'sights' | 'mart' | 'other';
/** 사용자가 직접 적은 항목. `my:` 뒤에 이름을 붙여 저장한다. */
export type CustomTopic = `my:${string}`;
export type SpendTopic = FixedTopic | CustomTopic;

/** 직접 적는 항목 이름의 최대 글자 수와, 저장해 두는 이름의 최대 개수 */
export const MAX_TOPIC_NAME = 12;
export const MAX_MY_TOPICS = 20;

/** 적은 글을 항목 이름으로 다듬는다. 비었거나 너무 길면 undefined. */
export const cleanTopicName = (text: string) => {
  const name = text.trim().replace(/\s+/g, ' ');
  return name && [...name].length <= MAX_TOPIC_NAME ? name : undefined;
};

export const customTopic = (name: string): CustomTopic | undefined => {
  const clean = cleanTopicName(name);
  return clean ? `my:${clean}` : undefined;
};

export const isCustomTopic = (value: unknown): value is CustomTopic =>
  typeof value === 'string' && value.startsWith('my:') && cleanTopicName(value.slice(3)) === value.slice(3);

export const spendTopics: readonly { id: FixedTopic; label: string }[] = [
  { id: 'food', label: '식비·카페' },
  { id: 'transit', label: '교통' },
  { id: 'shopping', label: '쇼핑' },
  { id: 'sights', label: '관광·체험' },
  { id: 'mart', label: '편의점·마트' },
  { id: 'other', label: '기타' },
];

export const topicLabel = (topic: SpendTopic | 'none') =>
  topic === 'none' ? '미분류'
    : isCustomTopic(topic) ? topic.slice(3)
    : spendTopics.find((t) => t.id === topic)?.label ?? '기타';

export const isSpendTopic = (value: unknown): value is SpendTopic =>
  spendTopics.some((t) => t.id === value) || isCustomTopic(value);

/** 지출의 항목. 고르지 않은 가챠는 쇼핑으로 센다. */
export function topicOf(event: WalletEvent): SpendTopic | 'none' {
  if (event.kind !== 'spend') return 'none';
  return event.topic ?? (event.gacha ? 'shopping' : 'none');
}

export type TopicTotal = { topic: SpendTopic | 'none'; amount: number; count: number; /** 그 가운데 현금으로 쓴 것과 카드로 쓴 것 (amount = cash + card) */ cash: number; card: number };

/** 여행 중 지출(사전비용 제외)을 항목별로 내 몫만 더한다. 많이 쓴 순, 미분류는 맨 뒤. */
export function topicTotals(events: readonly WalletEvent[], currency: string): TopicTotal[] {
  const sums = new Map<SpendTopic | 'none', TopicTotal>();
  for (const event of events) {
    if (event.kind !== 'spend' || event.prepaid || event.currency !== currency) continue;
    const share = myShareOf(event);
    if (share === 0) continue;
    const topic = topicOf(event);
    const total = sums.get(topic) ?? { topic, amount: 0, count: 0, cash: 0, card: 0 };
    // 소수 통화도 오차 없이 더하도록 1/1000 단위로 계산한다.
    total.amount = Math.round(total.amount * 1000 + share * 1000) / 1000;
    const way = event.method === 'card' ? 'card' : 'cash';
    total[way] = Math.round(total[way] * 1000 + share * 1000) / 1000;
    total.count += 1;
    sums.set(topic, total);
  }
  return [...sums.values()]
    .filter((t) => t.amount !== 0)
    .sort((a, b) => (a.topic === 'none' ? 1 : b.topic === 'none' ? -1 : b.amount - a.amount));
}

/** 한 항목의 현금·카드 내역 글. 둘 중 쓴 것만 적는다. 예: `현금 ¥2,000 · 카드 ¥1,500` */
export function topicWayText(total: Pick<TopicTotal, 'cash' | 'card'>, currency: string) {
  return [
    total.cash !== 0 ? `현금 ${formatMoney(total.cash, currency)}` : '',
    total.card !== 0 ? `카드 ${formatMoney(total.card, currency)}` : '',
  ].filter(Boolean).join(' · ');
}
