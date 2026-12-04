import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from './theme.ts';

export const mono = Platform.select({ ios: 'Courier', default: 'monospace' });

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { borderColor: theme.accent }, selected && { backgroundColor: theme.accent }]}
    >
      <Text style={[styles.text, { color: selected ? theme.onAccent : theme.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  text: { fontFamily: mono, fontSize: 13 },
});
