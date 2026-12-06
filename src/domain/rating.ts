import { newStamp, type Stamp, type StampTone } from './emoticon.ts';

/** 별점은 5점 만점이다. */
export const MAX_STARS = 5;

const FULL = '★';
const EMPTY = '☆';

/** 별 점수를 영수증에 찍는 글자로 만든다. 예: 3점 → ★★★☆☆ */
export function starsText(rating: number): string {
  const stars = Math.min(MAX_STARS, Math.max(0, Math.round(rating)));
  return FULL.repeat(stars) + EMPTY.repeat(MAX_STARS - stars);
}

/** 별점 글자에서 점수를 읽는다. 별점이 아니면 undefined. */
export function ratingOf(text: string): number | undefined {
  if (text.length !== MAX_STARS) return undefined;
  const chars = [...text];
  const stars = chars.filter((c) => c === FULL).length;
  return text === starsText(stars) ? stars : undefined;
}

/** 별점도 이모티콘처럼 글 사이에 넣거나 영수증 위에 붙인다. */
export function newRatingStamp(page: string, rating: number, tone: StampTone = 'accent'): Stamp {
  const stamp = newStamp(page, starsText(rating));
  return { ...stamp, tone, layout: { ...stamp.layout, width: 0.55 } };
}
