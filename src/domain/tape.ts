import { isLayout, type PhotoLayout } from './layout.ts';

export const tapeColors = ['#f2a7b8', '#f7d174', '#9fd3b2', '#9cc6e8', '#c9ae8c'] as const;
export const markerColors = ['#ffe83b', '#ff8fc7', '#8dff6a', '#6fd8ff'] as const;
export const tapePatterns = ['plain', 'stripe', 'dot'] as const;
export type TapePattern = (typeof tapePatterns)[number];

/** 꾸미기 조각의 종류: 마스킹 테이프와 형광펜 */
export type TapeKind = 'tape' | 'highlight';

/** 영수증 위에 붙인 테이프나 칠한 형광펜 한 줄. 배치는 붙인 사진과 같은 비율 좌표를 쓴다. */
export type Tape = { kind: TapeKind; color: number; pattern: TapePattern; layout: PhotoLayout };

export const colorsOf = (kind: TapeKind): readonly string[] => (kind === 'tape' ? tapeColors : markerColors);

export const MAX_TAPE_ROTATION = 90;
/** 형광펜 굵기와 가장 짧은 길이. 종이 폭에 대한 비율이다. */
export const MARKER_THICKNESS = 0.05;
export const MIN_MARKER = 0.04;

const round = (value: number) => Math.round(value * 1000) / 1000;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const floating = (page: string) => ({ placement: 'float' as const, page, anchor: 'bottom' });

/** 새 테이프는 종이 위쪽에 비스듬하게 놓는다. 이어 붙여도 겹치지 않게 조금씩 내린다. */
export function newTape(page: string, count: number): Tape {
  return {
    kind: 'tape',
    color: count % tapeColors.length,
    pattern: 'plain',
    layout: { ...floating(page), width: 0.3, rotation: count % 2 ? 9 : -9, x: 0.35, y: (4 + (count % 6) * 12) / 100 },
  };
}

/**
 * 손가락으로 x1에서 x2까지 그은 형광펜 한 줄. y는 시작한 높이이며 모두 종이 폭에 대한 비율이다.
 * 너무 짧게 그으면 null.
 */
export function newHighlight(page: string, color: number, x1: number, x2: number, y: number): Tape | null {
  const left = clamp(Math.min(x1, x2), 0, 1);
  const width = clamp(Math.max(x1, x2), 0, 1) - left;
  if (width < MIN_MARKER) return null;
  return {
    kind: 'highlight',
    color,
    pattern: 'plain',
    layout: { ...floating(page), width: round(width), rotation: 0, x: round(left), y: round(Math.max(0, y - MARKER_THICKNESS / 2)) },
  };
}

/** 모서리에 붙일 수 있게 사진보다 넓게 돌린다. */
export function rotateTape(layout: PhotoLayout, delta: number): PhotoLayout {
  return { ...layout, rotation: clamp(layout.rotation + delta, -MAX_TAPE_ROTATION, MAX_TAPE_ROTATION) };
}

/** 테이프나 형광펜의 길이를 바꾼다. */
export function stretch(layout: PhotoLayout, delta: number): PhotoLayout {
  return { ...layout, width: round(clamp(layout.width + delta, MIN_MARKER, 1.3)) };
}

export function isTape(value: unknown): value is Tape {
  if (typeof value !== 'object' || value === null) return false;
  const t = value as Record<string, unknown>;
  if (t.kind !== 'tape' && t.kind !== 'highlight') return false;
  return Number.isInteger(t.color) && (t.color as number) >= 0 && (t.color as number) < colorsOf(t.kind).length &&
    tapePatterns.includes(t.pattern as TapePattern) && isLayout(t.layout) && t.layout.width > 0;
}
