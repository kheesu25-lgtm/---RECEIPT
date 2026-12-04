import type { DotCell, Mode } from '../domain/saved.ts';

export type Photo = { id: string; uri: string };
export type Shown = { uri: string; ratio: number };

/** 휴대폰(photoStore.ts)과 웹(photoStore.web.ts)이 같은 모양으로 구현한다. */
export type PhotoStore = {
  load(): Promise<Photo[]>;
  /** 사진을 고르게 한 뒤 저장한다. 취소하면 빈 배열. */
  add(): Promise<Photo[]>;
  remove(photo: Photo): Promise<void>;
  /** 모드에 맞게 보여줄 그림을 만든다. 저장한 원본은 바꾸지 않는다. */
  convert(photo: Photo, mode: Mode, cell: DotCell): Promise<Shown>;
};

export const MAX_WIDTH = 700;

/** 시각을 앞에 두어 이름순이 넣은 순서가 되게 한다. */
export const newPhotoId = (index: number) =>
  `${Date.now()}-${String(index).padStart(4, '0')}-${Math.random().toString(36).slice(2, 8)}`;
