// 화면과 상관없이 저장 기록(SavedState)을 고치는 규칙들(줄 수정·삭제 되돌리기·사진 합치기·나누기·준비물 등). App.tsx에서 옮겨 와 따로 시험한다.
import { isWhole, WHOLE, type ReceiptFrame } from './cut.ts';
import type { Plan } from './plan.ts';
import { rateUnit, wonOf } from './rate.ts';
import { MAX_MEMORIES, MAX_PACKING, type SavedState } from './saved.ts';
import type { SpendTopic } from './topics.ts';
import { isPrepaid } from './trip.ts';
import type { WalletEvent } from './types.ts';
import { eventPointKey } from './visits.ts';

/** 줄(일정·기록)을 고친 내용. 바꾸지 않은 칸은 없다. */
export type RowEdit = { /** 바꾼 날짜 'YYYY-MM-DD'. 날짜를 고칠 수 없는 줄이면 없다. */ date?: string; name?: string; amount?: number; /** 바꾼 환율(외화 단위당 원). 그대로 두면 없다. 선택 환율(준비한 현금)을 비웠으면 null */ rate?: number | null; /** 항목을 고칠 수 있는 줄이면 고른 항목, 풀었으면 null */ topic?: SpendTopic | null; /** 면세 표시를 켰는지 */ taxFree?: boolean; /** 바꾼 결제 방법 */ method?: 'cash' | 'card'; time: string };

/** 목록의 index 자리에 item을 다시 끼운다. 목록이 더 짧으면 맨 뒤. */
export function putBack<T>(list: readonly T[], item: T, index: number): T[] {
  const next = [...list];
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

/** id 항목을 뺀 사본 */
export function without<T>(items: Record<string, T>, id: string): Record<string, T> {
  const { [id]: _removed, ...rest } = items;
  return rest;
}

/** 일정이나 기록의 시각·이름·금액을 고친 결과. 시각이 빈 글자면 지운다. */
export function applyRowEdit(
  current: Pick<SavedState, 'plans' | 'events'>,
  target: { plan: Plan } | { event: WalletEvent },
  edit: RowEdit,
): Partial<SavedState> {
  if ('plan' in target) {
    return {
      plans: current.plans.map((p) => (
        p.id === target.plan.id ? { ...p, time: edit.time, ...(edit.name ? { title: edit.name } : {}) } : p
      )),
    };
  }
  return {
    events: current.events.map((e) => {
      if (e !== target.event && (target.event.id === undefined || e.id !== target.event.id)) return e;
      const { time: _time, ...rest } = e as WalletEvent & { time?: string };
      let next = (edit.time ? { ...rest, time: edit.time } : rest) as WalletEvent;
      if (edit.date) next = { ...next, date: edit.date };
      if (edit.amount !== undefined) next = { ...next, amount: edit.amount };
      if (next.kind === 'exchange' && e.kind === 'exchange' && (edit.rate !== undefined || (edit.amount !== undefined && edit.amount !== e.amount))) {
        // 환율을 고치면 그 환율로, 금액만 고치면 지금 적용된 환율 그대로 낸 원화를 다시 계산한다.
        const applied = edit.rate ?? e.rate ?? (e.krw * rateUnit(e.currency)) / e.amount;
        const { rate: _rate, ...others } = next;
        next = { ...others, krw: wonOf(next.amount, applied, next.currency), ...(edit.rate ? { rate: edit.rate } : e.rate !== undefined ? { rate: e.rate } : {}) };
      }
      if (edit.rate !== undefined && next.kind === 'openingCash') {
        const { rate: _rate, ...others } = next;
        next = (edit.rate === null ? others : { ...others, rate: edit.rate }) as WalletEvent;
      }
      if (edit.topic !== undefined && next.kind === 'spend') {
        const { topic: _topic, ...others } = next;
        next = (edit.topic ? { ...others, topic: edit.topic } : others) as WalletEvent;
      }
      if (edit.method !== undefined && next.kind === 'spend') next = { ...next, method: edit.method };
      if (edit.taxFree !== undefined && next.kind === 'spend') {
        const { taxFree: _taxFree, ...others } = next;
        next = (edit.taxFree ? { ...others, taxFree: true } : others) as WalletEvent;
      }
      if (edit.name !== undefined && next.kind === 'spend') {
        const { memo: _memo, ...others } = next;
        next = (edit.name ? { ...others, memo: edit.name } : others) as WalletEvent;
      }
      return next;
    }),
  };
}

/** 가챠 기록을 가챠 입력 형식 그대로 고친 결과. 사진 붙임과 위치는 id가 같아 그대로 따라온다. */
export function applyGachaEdit(current: Pick<SavedState, 'events'>, target: WalletEvent, next: WalletEvent, time: string): Partial<SavedState> {
  return {
    events: current.events.map((e) => {
      if (e !== target && (target.id === undefined || e.id !== target.id)) return e;
      return { ...next, ...(e.id ? { id: e.id } : {}), ...(time ? { time } : {}) } as WalletEvent;
    }),
  };
}

/**
 * 출발일·도착일을 바꿀 수 있는지. 기록이나 꾸밈이 있는 날짜가 기간에서 빠지면 이유를 돌려주고, 바꿀 수 있으면 undefined.
 * days는 지금 영수증에 보이는 날짜들이다.
 */
export function periodProblem(
  state: Pick<SavedState, 'events' | 'plans' | 'dayNames' | 'photoLayouts' | 'tapes' | 'stamps'>,
  days: readonly string[],
  period: { startDate: string; endDate: string },
): string | undefined {
  const datedPages = [
    ...Object.values(state.photoLayouts),
    ...Object.values(state.tapes).map((tape) => tape.layout),
    ...Object.values(state.stamps).map((stamp) => stamp.layout),
  ].flatMap(({ page }) => page?.startsWith('day:') ? [page.slice(4)] : []);
  const occupied = [
    ...state.events.filter((event) => event.kind === 'spend' && !isPrepaid(event)).map((event) => event.date),
    ...state.plans.filter((plan) => days.includes(plan.date)).map((plan) => plan.date),
    ...Object.keys(state.dayNames),
    ...datedPages,
  ];
  return occupied.some((date) => date < period.startDate || date > period.endDate)
    ? '기록이나 꾸밈이 있는 날짜를 포함해 주세요.'
    : undefined;
}

/**
 * 기록 하나를 지우는 변경과 되돌리는 변경. 지우기 전의 저장 기록(state)에서 되돌릴 값을 미리 챙긴다.
 * 되돌릴 때는 그 사이 바뀐 기록(current)에 끼워 넣는다.
 */
export function eventRemoval(state: SavedState, event: WalletEvent): {
  remove: (current: SavedState) => Partial<SavedState>;
  restore: (current: SavedState) => Partial<SavedState>;
} {
  const index = state.events.indexOf(event);
  const cutBefore = state.cuts[event.id ?? ''];
  const pointKey = event.id ? eventPointKey(event.id) : '';
  const pointBefore = pointKey ? state.visitPoints[pointKey] : undefined;
  const inboxBefore = cutBefore ? state.inbox.includes(cutBefore.photoId) : false;
  return {
    restore: (current) => ({
      events: current.events.includes(event) ? current.events : putBack(current.events, event, index < 0 ? current.events.length : index),
      ...(cutBefore && event.id ? { cuts: { ...current.cuts, [event.id]: cutBefore } } : {}),
      ...(pointBefore ? { visitPoints: { ...current.visitPoints, [pointKey]: pointBefore } } : {}),
      ...(cutBefore && !inboxBefore ? {
        inbox: current.inbox.filter((id) => id !== cutBefore.photoId),
        inboxFrames: without(current.inboxFrames, cutBefore.photoId),
      } : {}),
    }),
    remove: (current) => {
      const { [event.id ?? '']: cut, ...cuts } = current.cuts;
      const remaining = {
        events: current.events.filter((item) => item !== event),
        cuts,
        ...(event.id ? { visitPoints: without(current.visitPoints, eventPointKey(event.id)) } : {}),
      };
      // 뒷면 사진이 없어도 원본은 꾸미기 사진으로 새어 나오지 않게 정리할 영수증으로 돌려보낸다.
      if (!cut) return remaining;
      return {
        ...remaining,
        inbox: [...new Set([...current.inbox, cut.photoId])],
        inboxFrames: { ...current.inboxFrames, [cut.photoId]: cut.frame ?? WHOLE },
      };
    },
  };
}

// 저장 기록(SavedState)을 바꾸는 작은 규칙들. App.tsx의 인라인 코드를 옮겨 와 따로 시험한다.
type Change = Partial<SavedState>;

/** 정리할 영수증(갤러리)에 사진을 둔다. 이미 있으면 그대로. */
export function toInboxChange(current: Pick<SavedState, 'inbox'>, id: string): Change {
  return { inbox: current.inbox.includes(id) ? current.inbox : [...current.inbox, id] };
}

/**
 * 첫 사진(originalId)에 딸린 장을 더한다. 이어진 장이면(asPages) 이어 붙이기 대상으로도 적는다.
 * 카메라로 이어 찍은 장은 asPages, 사진첩에서 고른 보조 사진은 보관만 한다.
 */
export function appendReceiptPhotos(current: Pick<SavedState, 'receiptPhotos' | 'receiptPages'>, originalId: string, ids: readonly string[], asPages: boolean): Change {
  return {
    receiptPhotos: { ...current.receiptPhotos, [originalId]: [...(current.receiptPhotos[originalId] ?? []), ...ids] },
    ...(asPages ? { receiptPages: { ...current.receiptPages, [originalId]: [...(current.receiptPages[originalId] ?? []), ...ids] } } : {}),
  };
}

/**
 * 합친 사진을 확정할 때: 원래 있던 뒷면 사진(메뉴판 등)만 합친 사진의 뒷면으로 옮긴다.
 * 합치기에 쓴 원본(첫 장·이어진 장)은 뒷면에 남기지 않는다(2026-12-10). 파일은 따로 지운다.
 */
export function adoptMerged(current: SavedState, mergedId: string, { firstId, originals }: { firstId: string; originals: string[] }): Change {
  const related = (current.receiptPhotos[firstId] ?? []).filter((id) => !originals.includes(id));
  const rest = without(current.receiptPhotos, firstId);
  return {
    receiptPhotos: related.length ? { ...rest, [mergedId]: related } : rest,
    receiptPages: without(current.receiptPages, firstId),
    photoLayouts: Object.fromEntries(Object.entries(current.photoLayouts).filter(([id]) => !originals.includes(id))),
    inbox: current.inbox.filter((id) => !originals.includes(id)),
    inboxFrames: without(current.inboxFrames, firstId),
    visitPoints: current.visitPoints[firstId]
      ? { ...without(current.visitPoints, firstId), [mergedId]: current.visitPoints[firstId] }
      : current.visitPoints,
  };
}

/** 지금 정리하지 않고 갤러리에 둔다. 합친 사진이면 합침도 확정한다. */
export function keepForLaterChange(raw: SavedState, photoId: string, frame: ReceiptFrame, merged?: { firstId: string; originals: string[] }): Change {
  const adopted = merged ? adoptMerged(raw, photoId, merged) : {};
  const current = { ...raw, ...adopted };
  return {
    ...adopted,
    inbox: current.inbox.includes(photoId) ? current.inbox : [...current.inbox, photoId],
    inboxFrames: isWhole(frame) && !frame.angle ? without(current.inboxFrames, photoId) : { ...current.inboxFrames, [photoId]: frame },
  };
}

/** 지출 하나의 나누기를 바꾼다. 나누기를 바꾸면 정산 표시는 지운다. */
export function setSplitChange(current: Pick<SavedState, 'events'>, eventId: string, split: unknown): Change {
  return { events: current.events.map((e) => (e.id === eventId && e.kind === 'spend' ? { ...e, split, settled: undefined } as WalletEvent : e)) };
}

/** 나눈 지출의 정산을 마쳤는지 바꾼다. 나누지 않은 지출은 그대로. */
export function setSettledChange(current: Pick<SavedState, 'events'>, eventId: string, settled: boolean): Change {
  return { events: current.events.map((e) => (e.id === eventId && e.kind === 'spend' && e.split ? { ...e, settled: settled || undefined } : e)) };
}

/** 준비물 하나를 더한다. 가득 차면 그대로. */
export function addPackingChange(current: Pick<SavedState, 'packing'>, id: string, text: string): Change {
  return current.packing.length >= MAX_PACKING ? {} : { packing: [...current.packing, { id, text, done: false }] };
}

/** 준비물을 챙겼는지 바꾼다. */
export function togglePackingChange(current: Pick<SavedState, 'packing'>, id: string): Change {
  return { packing: current.packing.map((item) => (item.id === id ? { ...item, done: !item.done } : item)) };
}

/** 여행 후 기억을 한 줄 더한다. 가득 차면 그대로. */
export function addMemoryChange(current: Pick<SavedState, 'memories'>, id: string, text: string): Change {
  return current.memories.length >= MAX_MEMORIES ? {} : { memories: [...current.memories, { id, text }] };
}

/** 여행 한 줄 후기와 별점을 바꾼다. 비우면 지운다. */
export function reviewChange(current: Pick<SavedState, 'trip'>, review: string, rating: number | undefined | null): Change {
  const { review: _review, rating: _rating, ...rest } = current.trip;
  return { trip: { ...rest, ...(review ? { review } : {}), ...(rating ? { rating } : {}) } };
}
