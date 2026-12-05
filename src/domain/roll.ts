import type { Plan } from './plan.ts';
import { isPrepaid } from './trip.ts';
import type { WalletEvent } from './types.ts';

/** 하루 영수증의 한 줄 */
export type Item =
  | { kind: 'plan'; plan: Plan }
  | { kind: 'event'; event: WalletEvent };

const timeOf = (item: Item) => (item.kind === 'plan' ? item.plan.time : (item.event.time ?? ''));

// id 앞부분은 만든 시각이라 일정과 지출을 입력한 순서로 섞을 수 있다.
const madeAt = (item: Item) => parseInt((item.kind === 'plan' ? item.plan.id : item.event.id) ?? '', 10) || 0;

/** 그날의 일정과 기록을 시각 순서로 늘어놓는다. 시각이 없는 것은 뒤에 입력한 순서로 둔다. */
export function dayItems(
  events: readonly WalletEvent[], plans: readonly Plan[], date: string, currency: string,
): Item[] {
  const items: Item[] = [
    ...plans.filter((p) => p.date === date).map((plan): Item => ({ kind: 'plan', plan })),
    ...events
      .filter((e) => !isPrepaid(e) && e.currency === currency && e.date === date)
      .map((event): Item => ({ kind: 'event', event })),
  ];
  return items.sort((a, b) =>
    (timeOf(a) || '99:99').localeCompare(timeOf(b) || '99:99') || madeAt(a) - madeAt(b));
}

/** 아직 예정인 일정 */
export const isPending = (item: Item) => item.kind === 'plan' && !item.plan.done;

/** 내보낼 줄. 예정 일정은 고른 경우에만 담는다. */
export const exportItems = (items: readonly Item[], withPending: boolean) =>
  items.filter((item) => withPending || !isPending(item));

/** 앱을 열었을 때 보여줄 위치: 여행 중이면 오늘, 출발 전에는 사전비용, 끝났으면 총 경비. */
export function startSection(days: readonly string[], today: string): string {
  if (days.includes(today)) return `day:${today}`;
  if (!days.length || today < days[0]) return 'pre';
  if (today > days[days.length - 1]) return 'total';
  // 중간에 비는 날이면 지나온 마지막 일차를 보여준다.
  return `day:${days.filter((d) => d < today).at(-1)}`;
}

export const dayLabel = (days: readonly string[], date: string) =>
  `DAY ${String(days.indexOf(date) + 1).padStart(2, '0')}`;

export const sectionLabel = (id: string, days: readonly string[]) =>
  id === 'pre' ? '사전비용' : id === 'total' ? 'TRIP TOTAL' : id === 'now' ? '지금까지 정산' : dayLabel(days, id.slice(4));
