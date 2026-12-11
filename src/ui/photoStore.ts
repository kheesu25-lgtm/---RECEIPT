// 휴대폰: 원본은 앱 문서 폴더에 복사해 두고, 변환한 그림은 캐시에 만든다.
import { Directory, File, Paths } from 'expo-file-system';
import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Location from 'expo-location';

import { filterPng } from '../domain/pngFilter.ts';
import { exifTime } from '../domain/photoTime.ts';
import { visitPointFromExif, type VisitPoint } from '../domain/visits.ts';
import { CAMERA_DENIED, MAX_WIDTH, newPhotoId, takenAtOf, type BackgroundPhoto, type Photo, type PhotoStore } from './photoTypes.ts';

/** 합성용 배경은 현재 편집 화면에서만 사용한다. */
export async function pickBackground(): Promise<BackgroundPhoto | undefined> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
  if (result.canceled) return;
  const [asset] = result.assets;
  const { width, height } = asset.width && asset.height
    ? asset
    : await ImageManipulator.manipulate(asset.uri).renderAsync();
  if (!(width > 0 && height > 0)) throw new Error('사진 크기를 읽을 수 없습니다');
  return { uri: asset.uri, ratio: width / height };
}

function photoFolder(): Directory {
  const folder = new Directory(Paths.document, 'photos');
  folder.create({ idempotent: true, intermediates: true });
  return folder;
}

const toPhoto = (file: File): Photo => ({ id: file.name, uri: file.uri });
const cached = (id: string, suffix: string) => new File(Paths.cache, `${id}.${suffix}.png`);
const suffixes = ['mono', 'halftone-6', 'halftone-9', 'halftone-13'];

/** 촬영 직후 한 번만 위치를 읽고 위치가 늦어도 사진은 저장한다. */
async function capturePoint(): Promise<VisitPoint | undefined> {
  let timer: number | undefined;
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return;
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<undefined>((resolve) => { timer = setTimeout(resolve, 3500); }),
    ]);
    if (fix) return { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
  } catch {
    return undefined;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** 찍은 영수증은 사진 앱에도 한 장 남긴다. 권한을 거절하거나 저장이 안 돼도 앱 안의 사진은 그대로 둔다. */
async function saveToPhotos(uri: string): Promise<void> {
  try {
    if (!(await MediaLibrary.requestPermissionsAsync(true, ['photo'])).granted) return;
    await MediaLibrary.Asset.create(uri);
  } catch {
    // 사진 앱 저장은 덤이라 실패해도 촬영은 그대로 진행한다.
  }
}
/** 만든 그림(data URI)을 사진 앱에 저장한다. 권한을 거절하면 false. */
export async function saveDataToGallery(dataUri: string): Promise<boolean> {
  if (!(await MediaLibrary.requestPermissionsAsync(true, ['photo'])).granted) return false;
  const base64 = dataUri.slice(dataUri.indexOf(',') + 1);
  const file = new File(Paths.cache, `receipt-merged-${Date.now()}.png`);
  await file.write(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)));
  try {
    await MediaLibrary.Asset.create(file.uri);
  } finally {
    if (file.exists) file.delete();
  }
  return true;
}
export const photoStore: PhotoStore = {
  async readBytes(photo) {
    const file = new File(photo.uri);
    if (!file.exists) throw new Error('기기에 원본 사진 파일이 없습니다.');
    const bytes = await file.bytes().catch(() => undefined);
    if (bytes?.length && bytes.length === file.size) return bytes;
    const base64 = await readAsStringAsync(photo.uri, { encoding: EncodingType.Base64 });
    const restored = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    if (!restored.length) throw new Error('원본 사진 파일이 비어 있습니다.');
    return restored;
  },

  async restoreBytes(id, bytes) {
    const file = new File(photoFolder(), id);
    if (file.exists) throw new Error('같은 이름의 사진이 이미 있습니다.');
    try {
      await file.write(bytes);
      return toPhoto(file);
    } catch (problem) {
      if (file.exists) file.delete();
      throw problem;
    }
  },

  async load() {
    return photoFolder()
      .list()
      .filter((item): item is File => item instanceof File)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(toPhoto);
  },

  async add(source) {
    if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      throw new Error(CAMERA_DENIED);
    }
    const picked = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
      // 사진에 적힌 찍은 시각을 읽는다.
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: source === 'photos', exif: true });
    if (picked.canceled) return [];
    const capturedAt = Date.now();
    const cameraPoint = source === 'camera' ? await capturePoint() : undefined;
    const folder = photoFolder();
    const added: Photo[] = [];
    for (const [index, asset] of picked.assets.entries()) {
      const extension = /\.([a-z0-9]+)$/i.exec(asset.uri)?.[1] ?? 'jpg';
      const takenAt = source === 'camera' ? capturedAt : exifTime(asset.exif?.DateTimeOriginal);
      const target = new File(folder, `${newPhotoId(index, takenAt)}.${extension}`);
      await new File(asset.uri).copy(target);
      if (source === 'camera') await saveToPhotos(target.uri);
      const point = source === 'camera' ? cameraPoint : visitPointFromExif(asset.exif);
      added.push({ ...toPhoto(target), ...(point ? { point } : {}) });
    }
    return added;
  },

  async addImage(dataUri, like) {
    const base64 = dataUri.slice(dataUri.indexOf(',') + 1);
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const target = new File(photoFolder(), `${newPhotoId(0, takenAtOf(like.id))}.png`);
    await target.write(bytes);
    return toPhoto(target);
  },

  async remove(photo) {
    new File(photo.uri).delete();
    for (const suffix of suffixes) {
      const file = cached(photo.id, suffix);
      if (file.exists) file.delete();
    }
  },

  async convert(photo, mode, cell) {
    const original = await ImageManipulator.manipulate(photo.uri).renderAsync();
    const ratio = original.width / original.height;
    if (mode === 'color') return { uri: photo.uri, ratio };

    const target = cached(photo.id, mode === 'mono' ? 'mono' : `halftone-${cell}`);
    if (target.exists && target.size > 0) return { uri: target.uri, ratio };

    const small = original.width > MAX_WIDTH
      ? await ImageManipulator.manipulate(photo.uri).resize({ width: MAX_WIDTH }).renderAsync()
      : original;
    const png = await small.saveAsync({ format: SaveFormat.PNG });
    const result = filterPng(await new File(png.uri).bytes(), mode, cell);
    target.create({ overwrite: true });
    await target.write(result);
    return { uri: target.uri, ratio };
  },
};
