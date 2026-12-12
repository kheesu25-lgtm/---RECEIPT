// App.tsx가 쓰는 상태 훅: 삭제 되돌리기, 길게 찍기 진행, 촬영→합치기→오리기→저장 흐름.
import { useEffect, useState } from 'react';

import { defaultPageTotal, intoFrame, WHOLE, type ReceiptFrame } from '../domain/cut.ts';
import { adoptMerged, appendReceiptPhotos, keepForLaterChange, toInboxChange, without } from '../domain/edits.ts';
import { defaultLayout } from '../domain/layout.ts';
import type { SavedState } from '../domain/saved.ts';
import type { WalletEvent } from '../domain/types.ts';
import type { VisitPoint } from '../domain/visits.ts';
import { newDraft, type CutDraft, type CutResult } from './CutEditor.tsx';
import type { usePhotos } from './Photos.tsx';
import type { Photo, PhotoSource } from './photoTypes.ts';

type Undo = { label: string; tripId: string; restore: (current: SavedState) => Partial<SavedState> };

/**
 * 잘못 지웠을 때 잠깐(5초) 보여 주는 되돌리기. 지운 것만 다시 넣어 그 뒤에 한 다른 변경은 그대로 둔다.
 * 다른 여행으로 옮겨 간 뒤에는 되돌리지 않는다.
 */
export function useUndo(tripId: string, update: (change: (current: SavedState) => Partial<SavedState>) => void) {
  const [undo, setUndo] = useState<Undo>();
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), 5000);
    return () => clearTimeout(timer);
  }, [undo]);
  const offerUndo = (label: string, restore: Undo['restore']) => setUndo({ label, tripId, restore });
  const runUndo = () => {
    if (!undo) return;
    const { tripId: from, restore } = undo;
    setUndo(undefined);
    update((current) => (current.tripId === from ? restore(current) : {}));
  };
  return { undo, offerUndo, runUndo };
}

export type LongRun = { photo: Photo; date?: string; count: number; from: 'page' | 'stages'; pages: string[] };

type Deps = {
  days: string[];
  today: string;
  focus: string;
  photos: readonly Photo[];
  update: (change: (current: SavedState) => Partial<SavedState>) => void;
  addToPage: (section: string, source?: PhotoSource) => Promise<Photo[]>;
  addPhotos: (source: PhotoSource) => Promise<Photo[]>;
  openStage: (stage: 'during') => void;
  /** 이어 찍기를 마친 뒤: 장이 여러 개면 이어 붙이기로, 한 장이면 바로 오리기로 간다. */
  onMerge: (photos: Photo[], date?: string) => void;
  onCut: (photo: Photo, date?: string) => void;
};

/** 영수증 찍기 선택(한 장/길게)과 길게 찍기 진행 상태 */
export function useLongShoot({ days, today, focus, photos, update, addToPage, addPhotos, openStage, onMerge, onCut }: Deps) {
  const [shoot, setShoot] = useState<'page' | 'stages'>();
  const [longRun, setLongRun] = useState<LongRun>();
  const [longBusy, setLongBusy] = useState(false);

  const startLong = async (from: 'page' | 'stages') => {
    setShoot(undefined);
    const date = from === 'stages' ? (days.includes(today) ? today : days[0]) : undefined;
    const [photo] = await addToPage(from === 'stages' ? `day:${date}` : focus, 'camera');
    if (photo) setLongRun({ photo, date, count: 1, from, pages: [] });
  };

  const longNext = async () => {
    if (!longRun || longBusy) return;
    setLongBusy(true);
    try {
      const added = await addPhotos('camera');
      if (!added.length) return;
      const id = longRun.photo.id;
      update((current) => appendReceiptPhotos(current, id, added.map((p) => p.id), true));
      setLongRun({ ...longRun, count: longRun.count + added.length, pages: [...longRun.pages, ...added.map((p) => p.id)] });
    } finally {
      setLongBusy(false);
    }
  };

  const longDone = () => {
    if (!longRun || longBusy) return;
    const run = longRun;
    setLongRun(undefined);
    if (run.from === 'stages') openStage('during');
    const pages = run.pages.flatMap((id) => photos.find((p) => p.id === id) ?? []);
    if (pages.length) onMerge([run.photo, ...pages], run.date);
    else onCut(run.photo, run.date);
  };

  return { shoot, setShoot, longRun, longBusy, startLong, longNext, longDone };
}

// ── 촬영 → 합치기 → 오리기 → 저장 흐름 ──────────────────────────────────────

export type EditingState = {
  photo: Photo; eventId?: string; draft: CutDraft;
  /** 합쳐서 만든 사진. 저장할 때 원본들을 그 사진의 뒷면 보관으로 옮기고, 취소하면 합친 사진을 지운다. */
  merged?: { firstId: string; originals: string[] };
  /** 방금 찍은 사진. 취소하면 꾸미기 사진으로 남지 않고 정리할 영수증으로 간다. */
  fresh?: boolean;
};
/** 영수증 합치기 화면. photos는 찍은 순서(첫 장 먼저). */
export type MergingState = { photos: Photo[]; date?: string; event?: WalletEvent };

type PhotoApi = ReturnType<typeof usePhotos>;

type CutFlowDeps = {
  state: SavedState;
  update: (change: (current: SavedState) => Partial<SavedState>) => void;
  photos: readonly Photo[];
  days: string[];
  events: readonly WalletEvent[];
  planDates: readonly string[];
  currency: string;
  today: string;
  suggested: string;
  focus: string;
  view: 'roll' | 'now';
  addPhotos: PhotoApi['add'];
  addImage: PhotoApi['addImage'];
  removePhoto: PhotoApi['remove'];
  addToPage: (section: string, source?: PhotoSource) => Promise<Photo[]>;
  pointsOf: (items: readonly Photo[]) => Record<string, VisitPoint>;
  sectionFor: (date: string, events: readonly WalletEvent[], planDates: readonly string[]) => string;
  newId: () => string;
  quiet: () => void;
  jump: (id: string) => void;
  celebrate: () => void;
  openStage: (stage: 'during') => void;
  setMenu: (menu: undefined) => void;
  setGallery: (on: boolean) => void;
  capturingFromStages: boolean;
  setCapturingFromStages: (on: boolean) => void;
};

/**
 * 영수증을 찍거나 가져와 합치고, 오려서 지출로 저장하는 흐름.
 * 오리기 화면(editing)과 합치기 화면(merging)의 상태, 길게 찍기, 취소·보관·저장 규칙을 한곳에서 맡는다.
 */
export function useCutFlow(d: CutFlowDeps) {
  const { state, update, photos, days, events, planDates, today, suggested, focus, view } = d;
  const [editing, setEditing] = useState<EditingState>();
  const [merging, setMerging] = useState<MergingState>();

  /** totalPhotoId: 긴 영수증에서 합계가 있는 장(보통 마지막 장). 처음부터 그 장에서 합계를 오리게 한다. */
  const startCut = (photo: Photo, date = suggested, totalPhotoId?: string, fresh = false) => {
    d.quiet();
    setEditing({ photo, fresh, draft: { ...newDraft(date), frame: state.inboxFrames[photo.id] ?? WHOLE, ...(totalPhotoId ? { totalPhotoId, total: defaultPageTotal } : {}) } });
  };
  /** 합치기에 쓴 원본 사진 파일을 지운다. 합친 사진이 확정된 뒤에만 부른다. */
  const discardOriginals = ({ originals }: { originals: string[] }) => {
    for (const id of originals) {
      const photo = photos.find((item) => item.id === id);
      if (photo) void d.removePhoto(photo);
    }
  };
  /** 취소해도 찍은 사진이 메인 영수증에 꾸미기 사진으로 남지 않게 `정리할 영수증`으로 둔다. */
  const toInbox = (id: string) => update((current) => toInboxChange(current, id));
  const goBack = () => d.jump(view === 'now' ? 'now' : focus);
  /** 지금 정리하지 않고 갤러리에 둔다. */
  const keepForLater = (photoId: string, frame: ReceiptFrame) => {
    const merged = editing?.merged;
    update((raw) => keepForLaterChange(raw, photoId, frame, merged));
    if (merged) discardOriginals(merged);
    setEditing(undefined);
    d.setGallery(true);
    goBack();
  };
  const captureReceipt = async (source: PhotoSource) => {
    d.setMenu(undefined);
    const [photo] = await d.addToPage(focus, source);
    if (photo) startCut(photo, undefined, undefined, true);
  };
  const captureFromStages = async () => {
    if (d.capturingFromStages) return;
    const date = days.includes(today) ? today : days[0];
    d.setCapturingFromStages(true);
    try {
      const [photo] = await d.addToPage(`day:${date}`, 'camera');
      if (!photo) return;
      d.openStage('during');
      startCut(photo, date, undefined, true);
    } finally {
      d.setCapturingFromStages(false);
    }
  };
  const longShoot = useLongShoot({
    days, today, focus, photos, update, addToPage: d.addToPage, addPhotos: d.addPhotos, openStage: d.openStage,
    onMerge: (list, date) => setMerging({ photos: list, date }),
    onCut: (photo, date) => startCut(photo, date, undefined, true),
  });
  /** 긴 영수증을 휴대폰 사진 여러 장에서 가져온다. 첫 사진에 나머지를 이어진 장으로 보관하고 이어 붙이기로 간다. */
  const importLong = async () => {
    d.setMenu(undefined);
    const added = await d.addToPage(focus);
    if (added.length === 0) return;
    const [first, ...pages] = added;
    if (pages.length === 0) {
      startCut(first, undefined, undefined, true);
      return;
    }
    update((current) => appendReceiptPhotos(current, first.id, pages.map((p) => p.id), true));
    setMerging({ photos: added });
  };
  const mergeReceipt = async (dataUri: string) => {
    const target = merging;
    if (!target) return undefined;
    const first = target.photos[0];
    const merged = await d.addImage(dataUri, first);
    if (!merged) return undefined;
    d.quiet();
    const event = target.event;
    setMerging(undefined);
    setEditing({
      photo: merged,
      eventId: event?.id,
      merged: { firstId: first.id, originals: target.photos.map((p) => p.id) },
      draft: {
        ...newDraft(event?.date ?? target.date ?? suggested),
        frame: WHOLE,
        ...(event && event.kind === 'spend'
          ? { time: event.time ?? '', amount: String(event.amount), label: event.memo ?? '', method: event.method, topic: event.topic }
          : {}),
      },
    });
    return merged;
  };
  const cancelMerge = () => {
    const first = merging?.photos[0];
    setMerging(undefined);
    if (first && !merging?.event) toInbox(first.id);
  };
  /** 오리기 화면에서 합치기 화면으로 돌아간다. 합쳐서 만든 사진은 버리고 원본으로 다시 맞춘다. */
  const backToMerge = () => {
    if (!editing) return;
    const ids = editing.merged?.originals
      ?? [editing.photo.id, ...(state.receiptPages[editing.photo.id] ?? [])];
    const list = ids.flatMap((id) => photos.find((p) => p.id === id) ?? []);
    if (editing.merged) void d.removePhoto(editing.photo);
    const event = editing.eventId ? events.find((e) => e.id === editing.eventId) : undefined;
    setEditing(undefined);
    if (list.length > 1) setMerging({ photos: list, date: editing.draft.date, event });
  };
  /** 오리기를 그만둔다. 합쳐서 만든 사진은 확정 전이라 버리고, 원본은 그대로 둔다. */
  const cancelEditing = () => {
    if (!editing) return;
    if (editing.merged) {
      void d.removePhoto(editing.photo);
      if (!editing.eventId) toInbox(editing.merged.firstId);
    } else if (!editing.eventId && (editing.fresh || (state.receiptPages[editing.photo.id] ?? []).length)) {
      toInbox(editing.photo.id);
    }
    setEditing(undefined);
    goBack();
  };
  /** 저장한 지출의 영수증을 다시 오린다. */
  const editCut = (event: WalletEvent) => {
    const cut = event.id ? state.cuts[event.id] : undefined;
    const photo = photos.find((p) => p.id === cut?.photoId);
    if (!cut || !photo || event.kind !== 'spend') return;
    setEditing({
      photo,
      eventId: event.id,
      draft: {
        date: event.date, time: event.time ?? '', amount: String(event.amount), label: event.memo ?? '', method: event.method, topic: event.topic,
        frame: cut.frame ?? WHOLE,
        store: cut.local ? cut.store : intoFrame(cut.store, cut.frame ?? WHOLE),
        total: cut.totalPhotoId || cut.local ? cut.total : intoFrame(cut.total, cut.frame ?? WHOLE),
        items: cut.local ? cut.items ?? [] : [],
        totalPhotoId: cut.totalPhotoId,
      },
    });
  };
  const saveCut = ({ date, time, amount, label, method, topic, cut }: CutResult) => {
    const id = editing?.eventId ?? d.newId();
    const fields = { date, time: time || undefined, amount, method, memo: label || undefined, topic };
    const next: WalletEvent[] = editing?.eventId
      ? events.map((e) => (e.id === id && e.kind === 'spend' ? { ...e, ...fields } : e))
      : [...events, { id, kind: 'spend', currency: d.currency, ...fields }];
    const target = d.sectionFor(date, next, planDates);
    update((current) => ({
      events: next,
      cuts: { ...current.cuts, [id]: cut },
      photoLayouts: {
        ...current.photoLayouts,
        ...Object.fromEntries((current.receiptPhotos[cut.photoId] ?? []).flatMap((photoId) => {
          const layout = current.photoLayouts[photoId];
          return layout?.anchor === `event:${id}` ? [[photoId, { ...layout, page: target }]] : [];
        })),
        [cut.photoId]: { ...defaultLayout, page: target },
      },
      inbox: current.inbox.filter((photo) => photo !== cut.photoId),
      inboxFrames: without(current.inboxFrames, cut.photoId),
      visitPoints: { ...current.visitPoints, ...d.pointsOf(editing ? [editing.photo] : []) },
    }));
    const merged = editing?.merged;
    if (merged) {
      update((current) => adoptMerged(current, cut.photoId, merged));
      discardOriginals(merged);
    }
    setEditing(undefined);
    d.jump(target);
    d.celebrate();
  };

  return {
    editing, setEditing, merging, setMerging, ...longShoot,
    startCut, keepForLater, captureReceipt, captureFromStages, importLong, mergeReceipt, cancelMerge,
    backToMerge, cancelEditing, toInbox, editCut, saveCut,
  };
}
