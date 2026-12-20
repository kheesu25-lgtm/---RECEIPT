import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { palette } from './tokens.ts';

/** 앱 화면 크기. PC 브라우저에서도 휴대폰과 같은 크기로 본다. */
export const APP_WIDTH = 390;
export const APP_HEIGHT = 844;
const COMPACT_WEB_WIDTH = 600;

/** 휴대폰에서는 화면 전체를 쓰고, 넓은 웹 창에서는 가운데에 앱 크기로 고정한다. */
export function AppFrame({ children }: { children: ReactNode }) {
  const viewport = useWindowDimensions();
  if (Platform.OS === 'ios') return <KeyboardAvoidingView behavior="padding" style={styles.fill}>{children}</KeyboardAvoidingView>;
  const touchScreen = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  if (Platform.OS !== 'web' || touchScreen || viewport.width <= COMPACT_WEB_WIDTH) return <View style={styles.fill}>{children}</View>;
  return (
    <View style={styles.desk}>
      <View style={[styles.device, { height: Math.min(APP_HEIGHT, viewport.height) }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  desk: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.desk },
  device: { width: APP_WIDTH, overflow: 'hidden' },
});
