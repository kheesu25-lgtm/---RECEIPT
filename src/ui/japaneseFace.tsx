// 일본어 부분은 앱에 넣은 BIZ UDGothic으로, 나머지는 D2Coding으로 그린다.
import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

import { printable } from '../domain/glyph.ts';
import { hasJapanese, splitJapanese } from '../domain/japanese.ts';

export const JAPANESE = 'BIZUDGothic';
export const JAPANESE_BOLD = 'BIZUDGothicBold';

const faceFor = (style: StyleProp<TextStyle>) =>
  /Bold$/.test(StyleSheet.flatten(style)?.fontFamily ?? '') ? JAPANESE_BOLD : JAPANESE;

/** 글자를 글꼴에 맞게 나눈다. style은 바깥 글자의 모양이며 굵기를 맞추는 데 쓴다. */
export function print(node: ReactNode, style?: StyleProp<TextStyle>): ReactNode {
  if (Array.isArray(node)) return node.map((child) => print(child, style));
  if (typeof node !== 'string') return node;
  if (!hasJapanese(node)) return printable(node);
  return splitJapanese(node).map((part, i) =>
    part.japanese ? <Text key={i} style={{ fontFamily: faceFor(style) }}>{part.text}</Text> : printable(part.text));
}

/** 입력칸은 글자마다 글꼴을 나눌 수 없어, 일본어가 있으면 칸 전체를 일본어 글꼴로 한다. */
export const inputFace = (value: string) => (hasJapanese(value) ? { fontFamily: JAPANESE } : null);
