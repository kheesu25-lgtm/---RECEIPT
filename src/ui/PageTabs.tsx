import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { pageName } from './pages.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

type Props = {
  page: string;
  days: readonly string[];
  onOpen: (page: string) => void;
  /** null이면 더 추가할 수 없다. */
  onAddDay: (() => void) | null;
};

function Tab({ label, name, selected, onPress }: { label: string; name?: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={name ?? label}
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      style={[styles.tab, { borderBottomColor: selected ? theme.accent : 'transparent' }]}
    >
      <Ink muted={!selected} style={[receipt.text, selected && styles.selected]}>{label}</Ink>
    </Pressable>
  );
}

/** 위 줄은 사전비용과 일차 탭, 아래 줄은 정산 탭이다. 일차는 +로 늘린다. */
export function PageTabs({ page, days, onOpen, onAddDay }: Props) {
  const theme = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const tab = (id: string) => (
    <Tab key={id} label={pageName(id, days)} selected={id === page} onPress={() => onOpen(id)} />
  );
  const lastSelected = page === `day:${days[days.length - 1]}`;

  // 새로 만든 일차가 화면 밖에 있으면 끝까지 넘긴다.
  const showLast = () => {
    if (lastSelected) scroll.current?.scrollToEnd({ animated: false });
  };
  useEffect(showLast, [days.length, lastSelected]);

  return (
    <View accessibilityRole="tablist">
      <ScrollView
        ref={scroll}
        horizontal
        style={[styles.line, { borderBottomColor: theme.muted }]}
        // 휴대폰에서는 화면에 그려진 뒤에야 끝 위치를 알 수 있다.
        onContentSizeChange={showLast}
      >
        {tab('pre')}
        {days.map((d) => tab(`day:${d}`))}
        {onAddDay && <Tab label="+" name="일차 추가" selected={false} onPress={onAddDay} />}
      </ScrollView>
      <View style={[styles.summary, styles.line, { borderBottomColor: theme.muted }]}>
        {tab('now')}
        {tab('total')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderBottomWidth: 1, flexGrow: 0 },
  summary: { flexDirection: 'row' },
  tab: { paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 3, minWidth: 40, alignItems: 'center' },
  selected: { fontWeight: '700' },
});
