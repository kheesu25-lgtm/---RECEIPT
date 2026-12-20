import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { useInputScroll } from './useInputScroll.ts';
import { space, palette } from './tokens.ts';

/** 화면 아래에서 여는 메뉴. 위쪽의 영수증은 계속 보인다. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const theme = useTheme();
  const { reveal, ...inputScroll } = useInputScroll();
  return (
    <View style={[StyleSheet.absoluteFill, styles.cover]}>
      <Pressable accessibilityLabel="메뉴 바깥" style={styles.outside} onPress={onClose} />
      <View style={[styles.panel, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <ScrollView {...inputScroll} onLayout={reveal} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Ink style={[receipt.center, { color: theme.accent }]}>{title}</Ink>
          {children}
          <Chip label="닫기" selected={false} onPress={onClose} />
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { justifyContent: 'flex-end', zIndex: 200 },
  outside: { flex: 1, backgroundColor: palette.scrimSoft },
  panel: { borderTopWidth: 2, maxHeight: '90%', width: '100%', flexShrink: 1 },
  body: { padding: space.xxl, gap: space.lg, width: '100%', maxWidth: 440, alignSelf: 'center' },
});
