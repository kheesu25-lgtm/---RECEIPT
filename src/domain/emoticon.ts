import { isLayout, type PhotoLayout } from './layout.ts';
import { ROLLCUT, rollcutFaces } from './rollcut.ts';

/** 특수문자로 만든 이모티콘. shortcut은 글에 적으면 바꿀 수 있는 단축어이고 없으면 빈 글자다. */
export type Emoticon = { text: string; shortcut: string };

/** 영수증에 넣은 이모티콘. 배치는 사진과 같아서 글 사이에 넣거나 영수증 위에 붙인다. */
/** tone: 별점처럼 색을 고르는 조각의 색. accent는 포인트 색, ink는 흑백(글씨색). 없으면 글씨색이다. */
export type StampTone = 'accent' | 'ink';
export type Stamp = { text: string; layout: PhotoLayout; tone?: StampTone };

const one = (text: string, shortcut = ''): Emoticon => ({ text, shortcut });

/** 기본 모음. 직접 만들었거나 널리 쓰는 짧은 모양만 담는다. */
export const emoticonGroups: readonly { name: string; items: readonly Emoticon[] }[] = [
  { name: '롤컷', items: [ROLLCUT, ...Object.values(rollcutFaces)].map((text) => one(text)) },
  { name: '인사', items: [one('(・ω・)ノ', '안녕'), one('ヾ(・ω・)'), one('(´▽｀)ノ'), one('m(_ _)m')] },
  { name: '맛있음', items: [one('(๑´ڡ`๑)', '냠'), one('( ˘ω˘ )っ旦'), one('(´～｀)モグモグ'), one('ウマー(゜∀゜)')] },
  { name: '이동', items: [one('ε=ε=┌(・ω・)┘', '출발'), one('((((っ・ω・)っ'), one('─=≡Σ((( つ・ω・)つ'), one('(¦3[___]')] },
  { name: '지출 걱정', items: [one('(；ω；)', '텅장'), one('(´・ω・`)'), one('Σ(ﾟДﾟ)'), one('orz')] },
  { name: '여행 완료', items: [one('ヽ(^o^)ノ', '완주'), one('(ﾉ´ヮ`)ﾉ*:・ﾟ✧'), one('＼(^▽^)／'), one('( ´ ▽ ` )b')] },
  {
    name: '텍대',
    items: [
      one('　 ∧＿∧\n　( ・ω・)　いってきます!!\n　/　 つ旦\n　しーＪ'),
      one(' ／l、\n（ﾟ､ ｡ ７\n　l、 ~ヽ\n　じしf_,)ノ'),
      one('┏━━━━━━┓\n┃ またくるね ┃\n┗━━━━━━┛'),
    ],
  },
];

const builtIn = emoticonGroups.flatMap((g) => g.items);

/** 내가 등록한 단축어가 기본 단축어보다 먼저다. */
function shortcutsOf(mine: readonly Emoticon[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const e of [...mine, ...builtIn]) if (e.shortcut && !map.has(e.shortcut)) map.set(e.shortcut, e.text);
  return map;
}

/** 글에 낱말로 적힌 단축어를 찾는다. 다른 낱말의 일부는 찾지 않는다. */
export function findShortcuts(text: string, mine: readonly Emoticon[]): Emoticon[] {
  const map = shortcutsOf(mine);
  return [...new Set(text.split(/\s+/))].flatMap((word) => {
    const found = map.get(word);
    return found ? [{ shortcut: word, text: found }] : [];
  });
}

export function applyShortcut(text: string, { shortcut, text: emoticon }: Emoticon): string {
  return text.split(/(\s+)/).map((part) => (part === shortcut ? emoticon : part)).join('');
}

const COLOR_EMOJI =
  /(?:[0-9#*]️?⃣|\p{Emoji_Presentation}|\p{Extended_Pictographic}️)(?:️|[\u{1F3FB}-\u{1F3FF}]|‍\p{Extended_Pictographic}️?)*/gu;

/** 컬러 이모지는 영수증에 쓰지 않는다. 특수문자 이모티콘은 그대로 둔다. */
export function stripColorEmoji(text: string): { text: string; removed: boolean } {
  const cleaned = text.replace(COLOR_EMOJI, '');
  return { text: cleaned, removed: cleaned !== text };
}

export const MAX_RECENT = 8;

export const addRecent = (recent: readonly string[], text: string) =>
  [text, ...recent.filter((t) => t !== text)].slice(0, MAX_RECENT);

/** 영문처럼 좁게 그려지는 글자: 영문·숫자, ¥와 •, 반각 가나 */
const NARROW = /[ -~¥•｡-ﾟ]/;

/**
 * 글자가 차지하는 폭. 고정폭 글꼴에서도 한글·가나뿐 아니라 그리스 문자, 선, 기호(ω ┄ ✂)까지 넓게 그려진다.
 * 좁게 잡으면 한 줄 이모티콘이 아래로 넘어가므로, 좁다고 아는 글자 말고는 모두 넓게 본다.
 */
function widthOf(line: string): number {
  return [...line].reduce((sum, ch) => sum + (ch === '‎' ? 0 : NARROW.test(ch) ? 1 : 1.7), 0);
}

/** 붙인 폭에 가장 긴 줄이 들어가는 글자 크기 */
export function fontSizeFor(text: string, boxWidth: number): number {
  const longest = Math.max(1, ...text.split('\n').map(widthOf));
  return Math.max(6, Math.min(64, Math.floor((boxWidth / (longest * 0.66)) * 10) / 10));
}

/** 새 이모티콘은 사진처럼 내용 안에 넣는다. 기록 바로 아래에서 시작해 글 사이로 옮기거나 영수증 위에 붙인다. */
export function newStamp(page: string, text: string): Stamp {
  const width = text.includes('\n') ? 0.7 : 0.5;
  return { text, layout: { placement: 'inline', page, anchor: 'records', width, rotation: 0, x: 0, y: 0 } };
}

export function isEmoticon(value: unknown): value is Emoticon {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return typeof e.text === 'string' && !!e.text && typeof e.shortcut === 'string';
}

export function isStamp(value: unknown): value is Stamp {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  return typeof s.text === 'string' && !!s.text && isLayout(s.layout) && s.layout.width > 0 &&
    (s.tone === undefined || s.tone === 'accent' || s.tone === 'ink');
}
