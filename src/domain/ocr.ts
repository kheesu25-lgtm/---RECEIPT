/** 글자 인식 결과를 읽는다. 상호 네모 안의 글자만 보내 상호를 채운다. 금액은 사용자가 직접 입력한다. */
import type { Rect } from './cut.ts';

type Box = { left: number; top: number; right: number; bottom: number };
/** 사진에서 같은 높이에 놓인 글자 묶음. 인식 엔진이 달라도 이 모양이면 해석할 수 있다. */
export type TextRow = Box & { text: string };

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function union(boxes: readonly Box[]): Box {
  return {
    left: Math.min(...boxes.map((b) => b.left)),
    top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)),
    bottom: Math.max(...boxes.map((b) => b.bottom)),
  };
}

/** 영어 낱말 사이는 좁게 벌어져도 띄운다. */
function spaced(before: TextRow, after: TextRow) {
  const latin = /[A-Za-z0-9&'.]$/.test(before.text) && /^[A-Za-z&]/.test(after.text);
  return after.left - before.right > (after.bottom - after.top) * (latin ? 0.2 : 0.6);
}

/** 일본어는 글자마다 한 낱말로 오므로, 사이가 벌어진 곳만 띄운다. */
function joinWords(words: unknown[]): TextRow | undefined {
  const boxes = words.flatMap((item) => {
    const w = record(item);
    const [left, top, width, height] = [w.Left, w.Top, w.Width, w.Height].map(Number);
    if (typeof w.WordText !== 'string' || ![left, top, width, height].every(Number.isFinite)) return [];
    return [{ text: w.WordText, left, top, right: left + width, bottom: top + height }];
  }).sort((a, b) => a.left - b.left);
  if (!boxes.length) return undefined;
  const text = boxes.reduce((joined, word, i) => joined + (i && spaced(boxes[i - 1], word) ? ' ' : '') + word.text, '');
  return { ...union(boxes), text };
}

/** 좌우로 떨어져 따로 온 글자를 한 줄로 모은다. */
export function toRows(segments: readonly TextRow[]): TextRow[] {
  const groups: TextRow[][] = [];
  const middle = (b: Box) => (b.top + b.bottom) / 2;
  for (const segment of [...segments].sort((a, b) => middle(a) - middle(b))) {
    const group = groups[groups.length - 1];
    const box = group && union(group);
    if (box && Math.abs(middle(segment) - middle(box)) < Math.min(segment.bottom - segment.top, box.bottom - box.top) * 0.6) {
      group.push(segment);
    } else groups.push([segment]);
  }
  return groups.map((group) => ({
    ...union(group),
    // 전각 영문·숫자를 보통 글자로 바꾼다.
    text: [...group].sort((a, b) => a.left - b.left).map((s) => s.text).join(' ').normalize('NFKC'),
  }));
}

/** OCR.space 응답을 위에서 아래 순서의 줄로 바꾼다. 서버가 실패를 알리면 그 말을 담아 던진다. */
export function readRows(response: unknown): TextRow[] {
  const body = record(response);
  const result = record(list(body.ParsedResults)[0]);
  if (body.IsErroredOnProcessing === true || !list(body.ParsedResults).length) {
    const reason = [body.ErrorMessage, result.ErrorMessage].flat().filter((m) => typeof m === 'string' && m).join(' ');
    throw new Error(`글자를 읽지 못했습니다${reason ? ` (${reason})` : ''}`);
  }
  const lines = list(record(result.TextOverlay).Lines);
  return toRows(lines.flatMap((line) => joinWords(list(record(line).Words)) ?? []));
}

/** 상호 네모 안의 글자를 한 줄로 만든다. */
export const readText = (rows: readonly TextRow[]) => rows.map((r) => r.text.trim()).filter(Boolean).join(' ').slice(0, 40);
/** 보낼 그림의 너비와 JPEG 품질. 앞에서부터 시도해 크기 제한 안에 드는 첫 것을 보낸다. */
export const SEND_SIZES = [[1200, 0.7], [1000, 0.6], [800, 0.5], [600, 0.4]] as const;

/** 무료 요금제의 1MB 제한에 여유를 둔 base64 글자 수 */
export const MAX_BASE64 = 1_300_000;

/** 영수증 범위를 사진의 화소 자리로 바꾼다. */
export function pixelCrop(frame: Rect, width: number, height: number) {
  const originX = Math.min(width - 1, Math.round(frame.x * width));
  const originY = Math.min(height - 1, Math.round(frame.y * height));
  return {
    originX,
    originY,
    width: Math.max(1, Math.min(width - originX, Math.round(frame.w * width))),
    height: Math.max(1, Math.min(height - originY, Math.round(frame.h * height))),
  };
}

/** 인식에 보내는 그림 */
export type SendImage = { data: string; width: number; height: number };
