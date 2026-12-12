// 저장 기록(SavedState)을 바꾸는 작은 규칙들. App.tsx의 인라인 코드를 옮겨 와 따로 시험한다.
import { isWhole, type ReceiptFrame } from './cut.ts';
import { without } from './edits.ts';
import { MAX_MEMORIES, MAX_PACKING, type SavedState } from './saved.ts';
import type { WalletEvent } from './types.ts';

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
