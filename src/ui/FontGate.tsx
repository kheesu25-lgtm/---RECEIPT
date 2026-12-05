import { useFonts } from 'expo-font';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { boldFace, mono } from './Chip.tsx';
import { JAPANESE, JAPANESE_BOLD } from './japaneseFace.tsx';

/** 글꼴을 읽은 뒤에 앱을 그린다. 읽지 못해도 기기 글꼴로 앱은 열린다. */
export function FontGate({ children }: { children: ReactNode }) {
  const [loaded, error] = useFonts({
    [mono]: require('../../assets/fonts/D2Coding.ttf'),
    [boldFace.fontFamily]: require('../../assets/fonts/D2CodingBold.ttf'),
    [JAPANESE]: require('../../assets/fonts/BIZUDGothic-Regular.ttf'),
    [JAPANESE_BOLD]: require('../../assets/fonts/BIZUDGothic-Bold.ttf'),
  });
  if (!loaded && !error) return <View style={{ flex: 1 }} />;
  return children;
}
