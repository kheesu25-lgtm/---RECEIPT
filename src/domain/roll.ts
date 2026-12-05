import type { Plan } from './plan.ts';
import { isPrepaid } from './trip.ts';
import type { WalletEvent } from './types.ts';

export type Spend = Extract<WalletEvent, { kind: 'spend' }>;

/** 하루 영수증의 한 줄. 일정에는 연결한 지출이 딸린다. */
export type Item =
  | { kind: 'plan'; plan: Plan; linked: Spend[] }
  | { kind: 'event'; event: WalletEvent };

const timeOf = (item: Item) => (item.kind === 'plan' ? item.plan.time : (item.event.time ?? ''));

// id 앞부분은 만든 시각이라 일정과 지출을 입력한 순서로 섞을 수 있다.
const madeAt = (item: Item) => parseInt((item.kind === 'plan' ? item.plan.id : item.event.id) ?? '', 10) || 0;

/**
 * 그날의 일정과 기록을 시각 순서로 늘어놓는다. 시각이 없는 것은 뒤에 입력한 순서로 둔다.
 * 일정에 연결한 지출은 그 일정 아래에만 나오므로 두 번 세지 않는다.
 */
export function dayItems(
  events: readonly WalletEvent[], plans: readonly Plan[], date: string, currency: string,
): Item[] {
  const day = events.filter((e) => !isPrepaid(e) && e.currency === currency && e.date === date);
  const own = plans.filter((p) => p.date === date);
  const planOf = (e: WalletEvent) => (e.kind === 'spend' ? own.find((p) => p.id === e.planId)?.id : undefined);
  const items: Item[] = [
    ...own.map((plan): Item => ({
      kind: 'plan', plan, linked: byTime(day.filter((e): e is Spend => planOf(e) === plan.id)),
    })),
    ...day.filter((e) => !planOf(e)).map((event): Item => ({ kind: 'event', event })),
  ];
  return items.sort((a, b) =>
    (timeOf(a) || '99:99').localeCompare(timeOf(b) || '99:99') || madeAt(a) - madeAt(b));
}

function byTime(list: Spend[]): Spend[] {
  return [...list].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
}

/** 아직 예정이고 쓴 돈도 없는 일정 */
export const isPending = (item: Item) => item.kind === 'plan' && !item.plan.done && item.linked.length === 0;

/** 내보낼 줄. 예정 일정은 고른 경우에만 담는다. */
export const exportItems = (items: readonly Item[], withPending: boolean) =>
  items.filter((item) => withPending || !isPending(item));

/** 지출을 일정에 연결하거나(planId) 연결을 푼다(undefined). */
export function linkSpend(events: readonly WalletEvent[], eventId: string, planId: string | undefined): WalletEvent[] {
  return events.map((e) => (e.id === eventId && e.kind === 'spend' ? { ...e, planId } : e));
}

/** 지운 일정에 연결했던 지출은 따로 남긴다. */
export function unlinkPlan(events: readonly WalletEvent[], planId: string): WalletEvent[] {
  return events.map((e) => (e.kind === 'spend' && e.planId === planId ? { ...e, planId: undefined } : e));
}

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
