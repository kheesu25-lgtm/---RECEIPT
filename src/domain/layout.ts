/**
 * 사진 배치. 크기와 위치는 기기가 달라도 같은 모양이 되도록 비율로 저장한다.
 * inline은 영수증 내용 사이에 넣고, float는 영수증 위에 붙인다.
 */
import type { SavedState } from './saved.ts';
export type PhotoLayout = {
  placement: 'inline' | 'float';
  /** 사진이 놓인 페이지: pre, day:<날짜>, now, total. 없으면 pre. */
  page?: string;
  /** inline이면 내용 폭, float면 종이 폭에 대한 비율. 1을 넘으면 밖으로 삐져나간다. */
  width: number;
  /** 기울기 (도) */
  rotation: number;
  /** inline일 때 넣는 자리: top, records, totals, bottom, event:<기록 id> */
  anchor: string;
  /** float일 때 왼쪽 위 위치. 둘 다 종이 폭에 대한 비율이다. */
  x: number;
  y: number;
};

export const defaultLayout: PhotoLayout = {
  placement: 'inline', width: 1, rotation: 0, anchor: 'bottom', x: 0, y: 0,
};

export const MIN_WIDTH = 0.2;
export const MAX_WIDTH = 1.3;
export const MAX_ROTATION = 30;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const round = (value: number) => Math.round(value * 1000) / 1000;

export function resize(layout: PhotoLayout, delta: number): PhotoLayout {
  return { ...layout, width: round(clamp(layout.width + delta, MIN_WIDTH, MAX_WIDTH)) };
}

export function rotate(layout: PhotoLayout, delta: number): PhotoLayout {
  return { ...layout, rotation: clamp(layout.rotation + delta, -MAX_ROTATION, MAX_ROTATION) };
}

/** 구역 위에 있는 영수증 머리를 지나 종이 끝에 걸쳐 붙일 수 있는 가장 높은 위치. above는 머리 높이의 비율이다. */
export const topLimit = (above: number) => Math.min(-0.2, -above - 0.05);

/** 사진의 가로 중심은 종이 안에 남겨서, 반쯤 삐져나가도 다시 잡을 수 있게 한다. */
export function moveTo(layout: PhotoLayout, x: number, y: number, maxY: number, minY = topLimit(0)): PhotoLayout {
  const half = layout.width / 2;
  return { ...layout, x: round(clamp(x, -half, 1 - half)), y: round(clamp(y, minY, Math.max(0, maxY))) };
}

/** 영수증 위에 붙인다. 오른쪽으로 살짝 삐져나가고 비스듬한 모양에서 시작한다. */
export function stick(layout: PhotoLayout, y: number): PhotoLayout {
  const width = Math.min(layout.width, 0.5);
  return {
    ...layout, placement: 'float', width, rotation: layout.rotation || -6,
    x: round(1.1 - width), y: round(Math.max(0, y)),
  };
}

/** 지금 보이는 자리 목록에서 위(-1)나 아래(1)로 옮긴다. */
export function moveAnchor(anchors: readonly string[], current: string, step: -1 | 1): string {
  const at = anchors.indexOf(current);
  const from = at === -1 ? anchors.length - 1 : at;
  return anchors[clamp(from + step, 0, anchors.length - 1)];
}

export function isLayout(value: unknown): value is PhotoLayout {
  if (typeof value !== 'object' || value === null) return false;
  const l = value as Record<string, unknown>;
  return (l.placement === 'inline' || l.placement === 'float') && typeof l.anchor === 'string' &&
    (l.page === undefined || typeof l.page === 'string') &&
    [l.width, l.rotation, l.x, l.y].every((n) => Number.isFinite(n));
}

/**
 * 사진·테이프·이모티콘이 보이는 구역. 사전비용에는 꾸미기 기능이 없어 아무것도 두지 않는다.
 * 사전비용에 놓였거나 여행 기간이 바뀌어 없어진 일차의 것은 첫째 날에 보여, 거기서 옮기거나 지울 수 있다.
 */
export function shownSection(layout: Pick<PhotoLayout, 'page'>, pages: readonly string[], days: readonly string[]): string {
  return layout.page && layout.page !== 'pre' && pages.includes(layout.page) ? layout.page : `day:${days[0]}`;
}

/** 본문에 사진으로 펼치지 않는 사진: 상호·합계 조각의 원본과 긴 영수증의 이어진 장 */
export function cutPhotoIds(state: Pick<SavedState, 'cuts' | 'receiptPages'>): Set<string> {
  return new Set([
    ...Object.values(state.cuts).flatMap((cut) => cut.totalPhotoId ? [cut.photoId, cut.totalPhotoId] : [cut.photoId]),
    ...Object.values(state.receiptPages).flat(),
  ]);
}
