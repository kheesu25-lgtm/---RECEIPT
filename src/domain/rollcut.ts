/** 대표 텍스트 캐릭터 롤컷. @는 말린 감열지, ╰──╯는 풀려 나온 종이다. */

/** 한 줄 기본 얼굴 */
export const ROLLCUT_FACE = '(@・ω・)ノ';

/** 큰 화면에 쓰는 기본형 */
export const ROLLCUT = `${ROLLCUT_FACE}\n ╰────╯`;

/** 상황별 한 줄 표정 */
export const rollcutFaces = {
  start: 'ε=ε=(@・ω・)ノ',
  found: '(@⊙ω⊙)っ▤',
  saved: '(@^ω^)ノ▤',
  // 아랍 글자 ڡ 때문에 좌우가 뒤집혀 보이지 않게 앞에 왼쪽→오른쪽 표시(U+200E)를 둔다.
  tasty: '‎(@´ڡ｀)っ',
  cut: '(@・ω・)っ✂ ┄┄',
  lowCash: '(@；ω；)っ▤',
  rest: '(@－ω－) zZ',
  end: '(@´▽｀)ノ',
} as const;
