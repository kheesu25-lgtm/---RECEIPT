// App.tsx가 쓰는 상태 훅: 삭제 되돌리기, 길게 찍기 진행.
import { useEffect, useState } from 'react';

import { appendReceiptPhotos } from '../domain/edits.ts';
import type { SavedState } from '../domain/saved.ts';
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
