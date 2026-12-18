import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { space } from './tokens.ts';

export function ShareDateScreen({ title, children, onBack, actions }: {
  title: string;
  children: ReactNode;
  onBack: () => void;
  actions?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink accessibilityRole="header" style={receipt.title}>{title}</Ink>
      </View>
      <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        {actions}
        <Chip label="돌아가기" selected={false} onPress={onBack} tall />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(14), paddingBottom: space.lg, borderBottomWidth: 2 },
  content: { width: '100%', maxWidth: 420, alignSelf: 'center', padding: space.xl, gap: space.lg },
  bar: { borderTopWidth: 2, padding: space.lg, gap: space.sm },
});
