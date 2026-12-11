// 웹: 사진 원본은 용량이 커서 IndexedDB에 저장하고, 캔버스로 변환한다.
import { toGrayscale, toHalftone } from '../domain/imageFilter.ts';
import type { VisitPoint } from '../domain/visits.ts';
import { MAX_WIDTH, newPhotoId, takenAtOf, type BackgroundPhoto, type Photo, type PhotoSource, type PhotoStore } from './photoTypes.ts';

const DB = 'travel-receipt';
const STORE = 'photos';

type Stored = { id: string; blob: Blob };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  }).finally(() => db.close());
}

const toPhoto = ({ id, blob }: Stored): Photo => ({ id, uri: URL.createObjectURL(blob) });

function chooseFiles(source: PhotoSource): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = source === 'photos';
    // 휴대폰 브라우저에서는 카메라가 바로 열린다. PC에서는 파일 선택이 된다.
    if (source === 'camera') input.setAttribute('capture', 'environment');
    input.hidden = true;
    const done = () => {
      input.remove();
      resolve(Array.from(input.files ?? []));
    };
    input.onchange = done;
    input.oncancel = done;
    document.body.appendChild(input);
    input.click();
  });
}

/** 촬영 직후 한 번만 위치를 읽는다. 거절하거나 늦어도(3.5초) 사진은 위치 없이 저장한다. */
function capturePoint(): Promise<VisitPoint | undefined> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(undefined);
    const timer = setTimeout(() => resolve(undefined), 3500);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        clearTimeout(timer);
        resolve({ latitude: coords.latitude, longitude: coords.longitude });
      },
      () => {
        clearTimeout(timer);
        resolve(undefined);
      },
      { timeout: 3500, maximumAge: 60000 },
    );
  });
}

export async function pickBackground(): Promise<BackgroundPhoto | undefined> {
  const [file] = await chooseFiles('receipt');
  if (!file) return;
  const uri = URL.createObjectURL(file);
  const release = () => URL.revokeObjectURL(uri);
  try {
    const image = new window.Image();
    image.src = uri;
    await image.decode();
    if (!(image.naturalWidth > 0 && image.naturalHeight > 0)) throw new Error('사진 크기를 읽을 수 없습니다');
    return { uri, ratio: image.naturalWidth / image.naturalHeight, release };
  } catch (error) {
    release();
    throw error;
  }
}

/** 웹에는 사진 앱이 없어 PNG 파일로 내려받는다. */
export async function saveDataToGallery(dataUri: string): Promise<boolean> {
  const link = document.createElement('a');
  link.href = dataUri;
  link.download = `receipt-merged-${Date.now()}.png`;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}
export const photoStore: PhotoStore = {
  async readBytes(photo) {
    const stored: Stored | undefined = await run('readonly', (store) => store.get(photo.id));
    if (!stored) throw new Error('백업할 사진을 찾을 수 없습니다.');
    return new Uint8Array(await stored.blob.arrayBuffer());
  },

  async restoreBytes(id, bytes) {
    const stored = { id, blob: new Blob([bytes as BlobPart]) };
    await run('readwrite', (store) => store.add(stored));
    return toPhoto(stored);
  },

  async load() {
    return (await run<Stored[]>('readonly', (store) => store.getAll())).map(toPhoto);
  },

  async add(source) {
    const added: Photo[] = [];
    const files = await chooseFiles(source);
    const point = source === 'camera' && files.length > 0 ? await capturePoint() : undefined;
    for (const [index, file] of files.entries()) {
      // 웹은 파일에 적힌 찍은 시각을 읽지 않는다. 지금 찍은 것만 알 수 있다.
      const stored = { id: newPhotoId(index, source === 'camera' ? Date.now() : null), blob: file };
      await run('readwrite', (store) => store.put(stored));
      added.push({ ...toPhoto(stored), ...(point ? { point } : {}) });
    }
    return added;
  },

  async addImage(dataUri, like) {
    const blob = await (await fetch(dataUri)).blob();
    const stored = { id: newPhotoId(0, takenAtOf(like.id)), blob };
    await run('readwrite', (store) => store.put(stored));
    return toPhoto(stored);
  },

  async remove(photo) {
    await run('readwrite', (store) => store.delete(photo.id));
    URL.revokeObjectURL(photo.uri);
  },

  convert({ uri }, mode, cell) {
    return new Promise((resolve, reject) => {
      const image = new window.Image();
      image.onerror = () => reject(new Error('이미지를 읽을 수 없습니다'));
      image.onload = () => {
        const ratio = image.width / image.height;
        if (mode === 'color') return resolve({ uri, ratio });
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(image.width, MAX_WIDTH);
        canvas.height = Math.max(1, Math.round(canvas.width / ratio));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('이미지를 변환할 수 없습니다'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
        const result = mode === 'mono' ? toGrayscale(data) : toHalftone(data, width, height, cell);
        context.putImageData(new ImageData(result, width, height), 0, 0);
        resolve({ uri: canvas.toDataURL('image/png'), ratio });
      };
      image.src = uri;
    });
  },
};
