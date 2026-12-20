import { createContext, useContext } from 'react';

import { readableInk } from '../domain/color.ts';
import type { Mode, PhotoTint } from '../domain/saved.ts';
import { palette } from './tokens.ts';

const SCREEN = palette.screen;
const PAPER = palette.paper;
const ACCENT = palette.ink;

export type Theme = {
  /** 컬러·흑백·하프톤. 컬러일 때만 포인트 색을 고를 수 있는 곳에서 쓴다. */
  mode: Mode;
  screen: string;
  paper: string;
  ink: string;
  muted: string;
  accent: string;
  /** 포인트 색 위에 얹는 글자색 */
  onAccent: string;
  error: string;
  /** 사진에 포인트 색을 입히는 정도. 컬러 모드에서만 0이 아니다. */
  photoTint: PhotoTint;
};

type Choice = {
  mode: Mode;
  photoTint?: PhotoTint;
  accentColor: string | null;
  paperColor: string | null;
  inkColor: string | null;
};

/** 하프톤은 화면 색은 흑백과 같고, 사진을 점 패턴으로 바꾼다. 직접 지정한 색은 컬러에서만 쓴다. */
export function makeTheme({ mode, photoTint = 0, accentColor, paperColor, inkColor }: Choice): Theme {
  if (mode !== 'color') {
    return {
      mode, screen: '#d4d4d4', paper: '#fafafa', ink: '#111111', muted: '#666666',
      accent: '#111111', onAccent: '#ffffff', error: '#111111', photoTint: 0,
    };
  }
  const paper = paperColor ?? PAPER;
  const accent = accentColor ?? ACCENT;
  const dark = readableInk(paper) === '#ffffff';
  return {
    mode,
    screen: SCREEN,
    paper,
    accent,
    ink: inkColor ?? (dark ? '#ffffff' : '#111111'),
    muted: inkColor ?? (dark ? '#dddddd' : '#555555'),
    onAccent: readableInk(accent),
    error: dark ? '#ffffff' : '#b00020',
    photoTint,
  };
}

export const ThemeContext = createContext<Theme>(
  makeTheme({ mode: 'color', accentColor: null, paperColor: null, inkColor: null }),
);
export const useTheme = () => useContext(ThemeContext);
