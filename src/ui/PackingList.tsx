import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MAX_PACKING, MAX_PACK_TEXT, type PackItem } from '../domain/saved.ts';
import { boldFace, Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { Ink } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Props = {
  items: readonly PackItem[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
};

/** 여행 전에 챙길 것을 적고, 챙기면 체크하는 목록 */
export function PackingList({ items, onAdd, onToggle, onRemove }: Props) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const done = items.filter((item) => item.done).length;
  const full = items.length >= MAX_PACKING;
  const add = () => {
    const next = text.trim();
    if (!next || full) return;
    onAdd(next.slice(0, MAX_PACK_TEXT));
    setText('');
  };

  return (
    <View style={[styles.box, { borderColor: theme.muted }]}>
      <View style={styles.head}>
        <Ink muted accessibilityRole="header" style={styles.heading}>준비물</Ink>
        <Ink muted style={styles.count}>{items.length ? `${done}/${items.length} 챙김` : '아직 없어요'}</Ink>
      </View>
      {items.map((item) => (
        <View key={item.id} style={[styles.row, { borderColor: theme.muted }]}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.done }}
            accessibilityLabel={item.text}
            onPress={() => onToggle(item.id)}
            style={styles.check}
          >
            <Ink style={styles.mark}>{item.done ? '☑' : '☐'}</Ink>
            <Ink style={[styles.text, item.done && { textDecorationLine: 'line-through', color: theme.muted }]}>{item.text}</Ink>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${item.text} 지우기`} onPress={() => onRemove(item.id)} style={styles.remove}>
            <Ink muted style={styles.removeText}>✕</Ink>
          </Pressable>
        </View>
      ))}
      <View style={styles.add}>
        <View style={styles.field}>
        <KaoInput
          style={[styles.input, { color: theme.ink, borderColor: theme.muted }]}
          value={text}
          onChangeText={setText}
          accessibilityLabel="준비물 이름"
          placeholder={full ? '더 적을 수 없어요' : '예: 여권, 충전기'}
          placeholderTextColor={theme.muted}
          editable={!full}
          maxLength={MAX_PACK_TEXT}
          returnKeyType="done"
          onSubmitEditing={add}
        />
        </View>
        <Chip label="추가" selected onPress={add} tall />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 사전 설정의 다른 구역과 같은 구분선·제목 크기·간격
  box: { borderTopWidth: 1, borderStyle: 'dashed', paddingTop: space.xl, marginTop: space.xl, gap: space.md },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  heading: { ...boldFace, fontSize: fontSize.strong, marginTop: space.xs },
  count: { fontFamily: mono, fontSize: fontSize.body },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderStyle: 'dashed' },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: 44 },
  mark: { fontSize: fontSize.title, lineHeight: 24 },
  text: { flex: 1 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: fontSize.strong },
  add: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  // 입력칸이 남는 폭을 모두 차지해 추가 단추가 오른쪽 끝에 놓인다.
  field: { flex: 1, minWidth: 0 },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: space.lg, fontFamily: mono, fontSize: fontSize.body },
});
