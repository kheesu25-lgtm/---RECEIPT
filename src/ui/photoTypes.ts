import type { DotCell, Mode } from '../domain/saved.ts';
import type { VisitPoint } from '../domain/visits.ts';

export type Photo = { id: string; uri: string; point?: VisitPoint };
export type Shown = { uri: string; ratio: number };
export type BackgroundPhoto = Shown & { release?: () => void };

/** photos는 갤러리에서 여러 장, receipt는 갤러리에서 한 장, camera는 지금 찍기 */
export type PhotoSource = 'photos' | 'receipt' | 'camera';

/** 휴대폰(photoStore.ts)과 웹(photoStore.web.ts)이 같은 모양으로 구현한다. */
export type PhotoStore = {
  load(): Promise<Photo[]>;
  /** 사진을 고르거나 찍게 한 뒤 저장한다. 취소하면 빈 배열. */
  add(source: PhotoSource): Promise<Photo[]>;
  /** 만든 그림(data URI)을 사진으로 저장한다. like의 찍은 시각을 이어받아 방문 순서가 같게 한다. */
  addImage(dataUri: string, like: Photo): Promise<Photo>;
  readBytes(photo: Photo): Promise<Uint8Array>;
  restoreBytes(id: string, bytes: Uint8Array): Promise<Photo>;
  remove(photo: Photo): Promise<void>;
  /** 모드에 맞게 보여줄 그림을 만든다. 저장한 원본은 바꾸지 않는다. */
  convert(photo: Photo, mode: Mode, cell: DotCell): Promise<Shown>;
};

export const MAX_WIDTH = 700;

export const CAMERA_DENIED = '카메라 권한이 없습니다. 휴대폰 설정에서 허용하거나 갤러리에서 고르세요';

/** 사진 id에 적힌 찍은 시각(밀리초). 없으면 undefined */
export const takenAtOf = (id: string): number | undefined => {
  const taken = /-t(\d{12,14})(?=\.|$)/.exec(id)?.[1];
  return taken ? Number(taken) : undefined;
};

/** 넣은 시각을 앞에 두어 이름순이 넣은 순서가 되게 한다. 찍은 시각을 알면 뒤에 덧붙인다. */
export const newPhotoId = (index: number, takenAt?: number | null) =>
  `${Date.now()}-${String(index).padStart(4, '0')}-${Math.random().toString(36).slice(2, 8)}${takenAt ? `-t${takenAt}` : ''}`;
