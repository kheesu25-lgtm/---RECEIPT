import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { deserialize, initialState, serialize, type SavedState, type ShelvedTrip } from './saved.ts';
import { photoIdsOf, putAway, recordOf } from './shelf.ts';

export const MAX_BACKUP_BYTES = 256 * 1024 * 1024;
const MANIFEST = 'receipt-cut.json';
const ID = /^[a-z0-9][a-z0-9._-]{0,150}$/i;
const pathFor = (id: string | number) => `photos/${id}`;

export type BackupPhoto = { id: string; bytes: Uint8Array };
export type Backup = { key: string; trips: ShelvedTrip[]; photos: Map<string, Uint8Array> };

export function backupTrips(state: SavedState, photoIds: readonly string[]): ShelvedTrip[] {
  return putAway(state, photoIds);
}

export function makeBackup(key: string, trips: ShelvedTrip[], photos: BackupPhoto[]): Uint8Array {
  const entries = Object.create(null) as Record<string, Uint8Array>;
  const photoIds = photos.map(({ id }) => id);
  entries[MANIFEST] = strToU8(JSON.stringify({ format: 'receipt-cut-backup', key, photoIds, state: serialize({ ...initialState, shelf: trips }) }));
  photos.forEach(({ bytes }, index) => {
    if (!bytes.length) throw new Error(`백업할 사진 ${index + 1}장이 비어 있습니다.`);
    entries[pathFor(index)] = bytes;
  });
  const available = new Set(photoIds);
  if (trips.flatMap(photoIdsOf).some((id) => !available.has(id))) throw new Error('연결된 사진을 찾지 못해 백업을 만들 수 없습니다.');
  if (Object.values(entries).reduce((size, bytes) => size + bytes.length, 0) > MAX_BACKUP_BYTES) throw new Error('백업 파일이 너무 큽니다.');
  const archive = zipSync(entries, { level: 0 });
  if (archive.length > MAX_BACKUP_BYTES) throw new Error('백업 파일이 너무 큽니다.');
  return archive;
}

export function readBackup(bytes: Uint8Array): Backup {
  if (bytes.length > MAX_BACKUP_BYTES) throw new Error('백업 파일이 너무 큽니다.');
  try {
    let size = 0;
    const names = new Set<string>();
    const entries = unzipSync(bytes, { filter: (file) => {
      size += file.originalSize;
      const validName = file.name === MANIFEST || (file.name.startsWith('photos/') && ID.test(file.name.slice(7)));
      // 이 앱은 압축하지 않은 ZIP만 만들므로 같은 형식만 읽는다.
      if (!validName || names.has(file.name) || file.compression !== 0 || file.size !== file.originalSize || size > MAX_BACKUP_BYTES) throw new Error();
      names.add(file.name);
      return true;
    } });
    const manifest = JSON.parse(strFromU8(entries[MANIFEST]));
    const state = typeof manifest.state === 'string' ? deserialize(manifest.state) : null;
    if (manifest.format !== 'receipt-cut-backup' || typeof manifest.key !== 'string' || !ID.test(manifest.key) || !state?.shelf.length) throw new Error();
    const indexed = new Map<string, number>();
    if (manifest.photoIds !== undefined) {
      if (!Array.isArray(manifest.photoIds)) throw new Error();
      for (const [index, id] of manifest.photoIds.entries()) {
        if (typeof id !== 'string' || indexed.has(id)) throw new Error();
        indexed.set(id, index);
      }
    }
    const photos = new Map<string, Uint8Array>();
    for (const id of new Set(state.shelf.flatMap(photoIdsOf))) {
      const index = indexed.get(id);
      const photo = manifest.photoIds === undefined ? entries[pathFor(id)] : index === undefined ? undefined : entries[pathFor(index)];
      if (!photo?.length) throw new Error();
      photos.set(id, photo);
    }
    return { key: manifest.key, trips: state.shelf, photos };
  } catch {
    throw new Error('receipt cut 백업 파일을 읽을 수 없습니다.');
  }
}

export function tripsToRestore(backup: Backup, existing: readonly ShelvedTrip[]): ShelvedTrip[] {
  return backup.trips.flatMap((trip, index) => {
    const id = `backup-${backup.key}-${index}`;
    const duplicate = existing.some((item) => item.id === id ||
      (item.id === trip.id && JSON.stringify(recordOf(item)) === JSON.stringify(recordOf(trip))));
    return duplicate ? [] : [{ ...trip, id }];
  });
}

export function remapTripPhotos(trip: ShelvedTrip, ids: ReadonlyMap<string, string>): ShelvedTrip {
  const idOf = (id: string) => ids.get(id) ?? id;
  const rekey = <T>(map: Record<string, T>): Record<string, T> =>
    Object.fromEntries(Object.entries(map).map(([id, value]) => [idOf(id), value]));
  const remapPages = (map: Record<string, string[]>) =>
    rekey(Object.fromEntries(Object.entries(map).map(([id, pages]) => [id, pages.map(idOf)])));
  return {
    ...trip,
    photoLayouts: rekey(trip.photoLayouts),
    inboxFrames: rekey(trip.inboxFrames),
    visitPoints: rekey(trip.visitPoints),
    receiptPhotos: remapPages(trip.receiptPhotos),
    receiptPages: remapPages(trip.receiptPages),
    inbox: trip.inbox.map(idOf),
    cuts: Object.fromEntries(Object.entries(trip.cuts).map(([id, cut]) => [id, {
      ...cut,
      photoId: idOf(cut.photoId),
      ...(cut.totalPhotoId ? { totalPhotoId: idOf(cut.totalPhotoId) } : {}),
    }])),
  };
}
