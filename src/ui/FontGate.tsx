import { useFonts } from 'expo-font';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { boldFace, mono } from './Chip.tsx';

/** 글꼴을 읽은 뒤에 앱을 그린다. 읽지 못해도 기기 글꼴로 앱은 열린다. */
export function FontGate({ children }: { children: ReactNode }) {
  const [loaded, error] = useFonts({
    [mono]: require('../../assets/fonts/D2Coding.ttf'),
    [boldFace.fontFamily]: require('../../assets/fonts/D2CodingBold.ttf'),
  });
  if (!loaded && !error) return <View style={{ flex: 1 }} />;
  return children;
}
