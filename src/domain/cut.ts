/** 영수증 사진에서 오려 낸 자리. 모두 사진 크기에 대한 비율(0~1)이다. */
export type Rect = { x: number; y: number; w: number; h: number; tilt?: number };
export type ReceiptFrame = Rect & { angle?: number };

/** 지출 한 건에 붙은 영수증 조각. 원본 사진은 바꾸지 않고 자리만 기억한다. */
export type Cut = {
  photoId: string;
  store: Rect;
  total: Rect;
  /** 사진에서 영수증이 있는 범위. 없으면 사진 전체다. */
  frame?: ReceiptFrame;
  /** 상호·합계 좌표가 영수증 범위에 상대적인 경우. */
  local?: true;
  /** 긴 영수증에서 합계가 다른 장에 있을 때 그 장의 사진 id. 이때 total은 그 사진 전체에 대한 비율이다. */
  totalPhotoId?: string;
  /** 합계 말고 남기고 싶은 품목 줄. 상호·합계와 같은 좌표(영수증 범위 기준)이고 위에서 아래 순서로 보여 준다. */
  items?: CutItem[];
};

/** 품목 한 줄. name은 한글 표기이고 없으면 조각만 보인다. */
export type CutItem = { rect: Rect; name?: string };
export const MAX_ITEM_NAME = 40;

/** 한 영수증에서 오릴 수 있는 품목 줄 수 */
export const MAX_ITEMS = 5;

export const WHOLE: Rect = { x: 0, y: 0, w: 1, h: 1 };

export const isWhole = (r: Rect) => !r.tilt && r.x < 0.001 && r.y < 0.001 && r.w > 0.999 && r.h > 0.999;

export const MIN_W = 0.1;
export const MIN_H = 0.02;

export const defaultStore: Rect = { x: 0.05, y: 0.04, w: 0.9, h: 0.12 };
/** 새 품목 줄 자리. 이미 있는 줄이 있으면 그 아래에서 시작한다. */
export const nextItem = (items: readonly CutItem[]): Rect => {
  const last = items.at(-1)?.rect;
  return fitRect({ x: 0.05, y: last ? last.y + last.h + 0.01 : 0.3, w: 0.9, h: 0.05 });
};
export const defaultTotal: Rect = { x: 0.05, y: 0.6, w: 0.9, h: 0.08 };
/** 긴 영수증에서 이어진 장 위의 합계 자리. 합계는 보통 영수증 맨 아래에 있다. */
export const defaultPageTotal: Rect = { x: 0.05, y: 0.8, w: 0.9, h: 0.08 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** 크기와 위치를 사진 안으로 맞춘다. */
export function fitRect({ x, y, w, h, tilt }: Rect): Rect {
  const width = clamp(w, MIN_W, 1);
  const height = clamp(h, MIN_H, 1);
  return { x: clamp(x, 0, 1 - width), y: clamp(y, 0, 1 - height), w: width, h: height, ...(tilt ? { tilt } : {}) };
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

/** 원본을 회전한 뒤, 그 외접 사각형을 기준으로 자를 자리를 계산한다. */
export function rotatedCropBox(rect: Rect, ratio: number, width: number, angle = 0) {
  const radians = angle * Math.PI / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  const rotatedWidth = ratio * cos + sin;
  const rotatedHeight = ratio * sin + cos;
  const box = cropBox(rect, rotatedWidth / rotatedHeight, width);
  const imageHeight = box.imageWidth / rotatedWidth;
  const imageWidth = imageHeight * ratio;
  const [x, y] = rotatePoint(
    box.left + (box.imageWidth - width) / 2,
    box.top + (box.imageHeight - box.height) / 2,
    -(rect.tilt ?? 0),
  );
  return {
    height: box.height,
    imageWidth,
    imageHeight,
    left: x + (width - imageWidth) / 2,
    top: y + (box.height - imageHeight) / 2,
    rotation: angle - (rect.tilt ?? 0),
  };
}

function rotatePoint(x: number, y: number, degrees: number): [number, number] {
  const radians = degrees * Math.PI / 180;
  const sin = Math.sin(radians);
  const cos = Math.cos(radians);
  return [x * cos - y * sin, x * sin + y * cos];
}

export function framedRect(rect: Rect, frame: Rect, ratio: number): Rect {
  const w = rect.w * frame.w;
  const h = rect.h * frame.h;
  const [x, y] = rotatePoint(
    (rect.x + rect.w / 2 - 0.5) * frame.w * ratio,
    (rect.y + rect.h / 2 - 0.5) * frame.h,
    frame.tilt ?? 0,
  );
  return { x: frame.x + (frame.w - w) / 2 + x / ratio, y: frame.y + (frame.h - h) / 2 + y, w, h, tilt: (rect.tilt ?? 0) + (frame.tilt ?? 0) };
}

export function rectInFrame(rect: Rect, frame: Rect, ratio: number): Rect {
  const w = rect.w / frame.w;
  const h = rect.h / frame.h;
  const [x, y] = rotatePoint(
    (rect.x + rect.w / 2 - frame.x - frame.w / 2) * ratio,
    rect.y + rect.h / 2 - frame.y - frame.h / 2,
    -(frame.tilt ?? 0),
  );
  return fitRect({ x: (1 - w) / 2 + x / (frame.w * ratio), y: (1 - h) / 2 + y / frame.h, w, h, tilt: (rect.tilt ?? 0) - (frame.tilt ?? 0) });
}

export function rotatedRatio(ratio: number, angle: number): number {
  return 1 / rotatedCropBox(WHOLE, ratio, 1, angle).height;
}


/** 사진 전체의 비율로 적은 자리를 범위 안의 비율로 바꾼다. 범위를 벗어난 부분은 안으로 맞춘다. */
export const intoFrame = (rect: Rect, frame: Rect): Rect =>
  fitRect({ x: (rect.x - frame.x) / frame.w, y: (rect.y - frame.y) / frame.h, w: rect.w / frame.w, h: rect.h / frame.h });

export function isRect(value: unknown): value is Rect {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return [r.x, r.y, r.w, r.h].every((n) => typeof n === 'number' && n >= 0 && n <= 1) &&
    (r.w as number) > 0 && (r.h as number) > 0 &&
    (r.tilt === undefined || (typeof r.tilt === 'number' && Number.isFinite(r.tilt) && Math.abs(r.tilt) <= 180));
}

export function isCutItem(value: unknown): value is CutItem {
  if (typeof value !== 'object' || value === null) return false;
  const i = value as Record<string, unknown>;
  return isRect(i.rect) && (i.name === undefined || (typeof i.name === 'string' && i.name.length <= MAX_ITEM_NAME));
}

export function isCut(value: unknown): value is Cut {
  if (typeof value !== 'object' || value === null) return false;
  const c = value as Record<string, unknown>;
  return typeof c.photoId === 'string' && isRect(c.store) && isRect(c.total) && (c.frame === undefined || isReceiptFrame(c.frame)) &&
    (c.totalPhotoId === undefined || typeof c.totalPhotoId === 'string') &&
    (c.items === undefined || (Array.isArray(c.items) && c.items.length <= MAX_ITEMS && c.items.every(isCutItem)));
}

export function isReceiptFrame(value: unknown): value is ReceiptFrame {
  if (!isRect(value)) return false;
  const { angle } = value as ReceiptFrame;
  return angle === undefined || (Number.isFinite(angle) && Math.abs(angle) <= 180);
}
