import { useRef, useState } from 'react';

import { backupTrips, makeBackup, MAX_BACKUP_BYTES, readBackup, remapTripPhotos, tripsToRestore } from '../domain/backup.ts';
import type { SavedState, ShelvedTrip } from '../domain/saved.ts';
import { photoIdsOf } from '../domain/shelf.ts';
import { Chip } from './Chip.tsx';
import { exportBytes } from './exportFile';
import { photoStore } from './photoStore';
import { newPhotoId, takenAtOf, type Photo } from './photoTypes.ts';
import { pickBackup } from './pickBackup';
import { Ink, styles as receipt } from './Receipt.tsx';
import { Sheet } from './Sheet.tsx';

type Props = {
  state: SavedState;
  photos: Photo[];
  onSave: (next: SavedState) => Promise<void>;
  onPhotos: (photos: Photo[]) => void;
  onClose: () => void;
};

function restoredPhotoId(original: string, bytes: Uint8Array, index: number): string {
  const extension = /\.[a-z0-9]+$/i.exec(original)?.[0] ?? (bytes[0] === 137 ? '.png' : bytes[0] === 82 ? '.webp' : bytes[0] === 71 ? '.gif' : '.jpg');
  const addedAt = /^\d{12,14}(?=-)/.exec(original)?.[0];
  const id = newPhotoId(index, takenAtOf(original)).replace(/^(\d+)-/, (_, now: string) => `${addedAt ?? now}-restore-`);
  return `${id}${extension}`;
}

export function TravelBackup({ state, photos, onSave, onPhotos, onClose }: Props) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ trips: ShelvedTrip[]; photos: Map<string, Uint8Array> }>();
  const running = useRef(false);
  const current = backupTrips(state, photos.map((photo) => photo.id));

  const run = async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      await work();
    } catch (problem) {
      setMessage(problem instanceof Error ? problem.message : '백업 작업을 완료하지 못했습니다.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const save = () => run(async () => {
    if (!current.length) return;
    const ids = new Set(current.flatMap(photoIdsOf));
    const files = [];
    let size = 0;
    for (const photo of photos) {
      if (!ids.has(photo.id)) continue;
      const bytes = await photoStore.readBytes(photo).catch((problem: unknown) => {
        const reason = problem instanceof Error ? problem.message : '원본을 열 수 없습니다.';
        throw new Error(`백업할 사진 ${files.length + 1}번째를 읽지 못했습니다. ${reason}`);
      });
      size += bytes.length;
      if (size > MAX_BACKUP_BYTES) throw new Error('백업 파일이 너무 큽니다.');
      files.push({ id: photo.id, bytes });
    }
    const key = newPhotoId(0);
    const name = `receipt-cut-${key}.zip`;
    await exportBytes(name, makeBackup(key, current, files), 'application/zip', 'public.zip-archive');
    setMessage(`여행 ${current.length}개의 백업 파일을 만들었어요.\n${name}`);
  });

  const choose = () => run(async () => {
    setPending(undefined);
    const bytes = await pickBackup();
    if (!bytes) return;
    const backup = readBackup(bytes);
    const trips = tripsToRestore(backup, current);
    if (!trips.length) {
      setMessage('이 백업의 여행은 이미 있어요.');
      return;
    }
    setPending({ trips, photos: backup.photos });
    if (trips.length < backup.trips.length) setMessage(`이미 있는 여행 ${backup.trips.length - trips.length}개는 건너뛰어요.`);
  });

  const restore = () => run(async () => {
    if (!pending) return;
    const added: Photo[] = [];
    const ids = new Map<string, string>();
    try {
      for (const id of new Set(pending.trips.flatMap(photoIdsOf))) {
        const bytes = pending.photos.get(id);
        if (!bytes) throw new Error('백업에서 연결된 사진을 찾지 못했습니다.');
        const photo = await photoStore.restoreBytes(restoredPhotoId(id, bytes, added.length), bytes);
        added.push(photo);
        ids.set(id, photo.id);
      }
      const shelf = [...state.shelf, ...pending.trips.map((trip) => remapTripPhotos(trip, ids))];
      await onSave({ ...state, shelf, currentId: current.length ? state.currentId : pending.trips[0].id });
    } catch (problem) {
      await Promise.allSettled(added.map((photo) => photoStore.remove(photo)));
      throw problem;
    }
    onPhotos(added);
    setMessage(`여행 ${pending.trips.length}개와 사진 ${added.length}장을 복원했어요.`);
    setPending(undefined);
  });

  return (
    <Sheet title="여행 백업·복원" onClose={() => { if (!running.current) onClose(); }}>
      <Ink muted style={receipt.center}>여행 기록과 원본 사진을 ZIP 파일에 저장해요.</Ink>
      {!!message && <Ink style={receipt.center} accessibilityLiveRegion="polite">{message}</Ink>}
      {busy ? <Ink style={receipt.center}>파일을 처리하고 있어요…</Ink> : pending ? (
        <>
          <Ink style={receipt.center}>{`여행 ${pending.trips.length}개를 추가할까요?`}</Ink>
          {pending.trips.map((trip) => <Ink key={trip.id}>{trip.trip.title || trip.trip.startDate || '제목 없는 여행'}</Ink>)}
          <Chip label="복원하기" selected onPress={restore} tall />
          <Chip label="파일 다시 선택" selected={false} onPress={choose} tall />
        </>
      ) : (
        <>
          {current.length > 0 && <Chip label="전체 여행 백업" selected onPress={save} tall />}
          <Chip label="백업에서 복원" selected={false} onPress={choose} tall />
        </>
      )}
    </Sheet>
  );
}
