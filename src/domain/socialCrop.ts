export type CropRange = { start: number; end: number };
export type SocialFormat = 'story' | 'feed' | 'square' | 'cut';

export const socialFormats = {
  story: { label: '스토리 9:16', ratio: 9 / 16 },
  feed: { label: '피드 4:5', ratio: 4 / 5 },
  square: { label: '정사각 1:1', ratio: 1 },
  cut: { label: '투명 조각', ratio: null },
} as const;

export const fullRange: CropRange = { start: 0, end: 1 };
export const socialInset = 24;

export function moveCrop(range: CropRange, edge: keyof CropRange, position: number): CropRange {
  return edge === 'start'
    ? { ...range, start: Math.max(0, Math.min(range.end - 0.02, position)) }
    : { ...range, end: Math.min(1, Math.max(range.start + 0.02, position)) };
}

/** 이어지는 조각의 경계에 누락이나 겹침이 없도록 같은 분할점을 사용한다. */
export function socialPieces(range: CropRange, sourceRatio: number, width: number, format: SocialFormat, split: boolean): CropRange[] {
  const ratio = socialFormats[format].ratio;
  if (!split) return [range];
  const room = ratio ? (width / ratio - 2 * socialInset) / (width - 2 * socialInset) : 2;
  const count = Math.max(1, Math.ceil((range.end - range.start) / (sourceRatio * room)));
  const boundary = (i: number) => range.start + (range.end - range.start) * i / count;
  return Array.from({ length: count }, (_, i) => ({
    start: boundary(i),
    end: i === count - 1 ? range.end : boundary(i + 1),
  }));
}
