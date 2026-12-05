/** 영수증 사진에서 오려 낸 자리. 모두 사진 크기에 대한 비율(0~1)이다. */
export type Rect = { x: number; y: number; w: number; h: number };

/** 지출 한 건에 붙은 영수증 조각. 원본 사진은 바꾸지 않고 자리만 기억한다. */
export type Cut = {
  photoId: string;
  store: Rect;
  total: Rect;
  /** 사진에서 영수증이 있는 범위. 없으면 사진 전체다. */
  frame?: Rect;
};

export const WHOLE: Rect = { x: 0, y: 0, w: 1, h: 1 };

export const isWhole = (r: Rect) => r.x < 0.001 && r.y < 0.001 && r.w > 0.999 && r.h > 0.999;

export const MIN_W = 0.1;
export const MIN_H = 0.02;

export const defaultStore: Rect = { x: 0.05, y: 0.04, w: 0.9, h: 0.12 };
export const defaultTotal: Rect = { x: 0.05, y: 0.6, w: 0.9, h: 0.08 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** 크기와 위치를 사진 안으로 맞춘다. */
export function fitRect({ x, y, w, h }: Rect): Rect {
  const width = clamp(w, MIN_W, 1);
  const height = clamp(h, MIN_H, 1);
  return { x: clamp(x, 0, 1 - width), y: clamp(y, 0, 1 - height), w: width, h: height };
}

/** 끌기 시작한 점과 끝난 점으로 자리를 만든다. */
export function rectBetween(x1: number, y1: number, x2: number, y2: number): Rect {
  const [left, right] = [clamp(Math.min(x1, x2), 0, 1), clamp(Math.max(x1, x2), 0, 1)];
  const [top, bottom] = [clamp(Math.min(y1, y2), 0, 1), clamp(Math.max(y1, y2), 0, 1)];
  return fitRect({ x: left, y: top, w: right - left, h: bottom - top });
}

export const centerAt = (rect: Rect, x: number, y: number) => fitRect({ ...rect, x: x - rect.w / 2, y: y - rect.h / 2 });

/** 가운데를 그대로 두고 크기를 바꾼다. */
export const grow = (rect: Rect, dw: number, dh: number) =>
  fitRect({ x: rect.x - dw / 2, y: rect.y - dh / 2, w: rect.w + dw, h: rect.h + dh });

/**
 * 폭이 width인 칸에 조각만 보이게 하려면 원본을 얼마나 키워 어디에 둘지 계산한다.
 * ratio는 원본의 가로/세로다.
 */
export function cropBox(rect: Rect, ratio: number, width: number) {
  const imageWidth = width / rect.w;
  const imageHeight = imageWidth / ratio;
  return { height: imageHeight * rect.h, imageWidth, imageHeight, left: -rect.x * imageWidth, top: -rect.y * imageHeight };
}

/** 범위(frame) 안의 비율로 적은 자리를 사진 전체의 비율로 바꾼다. */
export function outOfFrame(rect: Rect, frame: Rect): Rect {
  const x = Math.min(1, frame.x + rect.x * frame.w);
  const y = Math.min(1, frame.y + rect.y * frame.h);
  return { x, y, w: Math.min(1 - x, rect.w * frame.w), h: Math.min(1 - y, rect.h * frame.h) };
}

/** 사진 전체의 비율로 적은 자리를 범위 안의 비율로 바꾼다. 범위를 벗어난 부분은 안으로 맞춘다. */
export const intoFrame = (rect: Rect, frame: Rect): Rect =>
  fitRect({ x: (rect.x - frame.x) / frame.w, y: (rect.y - frame.y) / frame.h, w: rect.w / frame.w, h: rect.h / frame.h });

export function isRect(value: unknown): value is Rect {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return [r.x, r.y, r.w, r.h].every((n) => typeof n === 'number' && n >= 0 && n <= 1) &&
    (r.w as number) > 0 && (r.h as number) > 0;
}

export function isCut(value: unknown): value is Cut {
  if (typeof value !== 'object' || value === null) return false;
  const c = value as Record<string, unknown>;
  return typeof c.photoId === 'string' && isRect(c.store) && isRect(c.total) && (c.frame === undefined || isRect(c.frame));
}
