import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colorWheel, contrastRatio, normalizeHex, readableInk } from '../domain/color.ts';
import { Chip, mono } from './Chip.tsx';
import { useTheme } from './theme.ts';

export type ColorTarget = 'accentColor' | 'inkColor' | 'paperColor';

const targets: { id: ColorTarget; name: string }[] = [
  { id: 'accentColor', name: '포인트 색' },
  { id: 'inkColor', name: '글씨 색' },
  { id: 'paperColor', name: '종이 색' },
];
const grays = ['#ffffff', '#cccccc', '#888888', '#444444', '#111111'];
const dots = colorWheel();
const DOT = 22;
const STEP = 26;
const SIZE = STEP * 8 + DOT;

function Swatch({ color, selected, onPress }: { color: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`색 ${color}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.dot,
        { backgroundColor: color, borderColor: selected ? theme.ink : '#00000033', borderWidth: selected ? 3 : 1 },
      ]}
    />
  );
}

type Props = {
  /** 지금 화면에 쓰는 색 */
  values: Record<ColorTarget, string>;
  /** color가 null이면 자동(기본 색)으로 되돌린다. */
  onPick: (target: ColorTarget, color: string | null) => void;
};

/** 바꿀 대상을 고른 뒤 원형 색상표에서 고르거나 색상 코드를 직접 입력한다. */
export function ColorPicker({ values, onPick }: Props) {
  const theme = useTheme();
  const [target, setTarget] = useState<ColorTarget>('accentColor');
  const value = values[target];
  const [text, setText] = useState(value);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(value);
    setInvalid(false);
  }, [target, value]);

  const apply = () => {
    const color = normalizeHex(text);
    setInvalid(!color);
    if (color) {
      setText(color);
      onPick(target, color);
    }
  };

  // 글씨와 종이 색이 비슷해도 되돌릴 수 있도록 경고는 항상 읽히는 색으로 그린다.
  const faint = contrastRatio(values.inkColor, values.paperColor) < 3;
  const safe = readableInk(values.paperColor);

  return (
    <View style={styles.box}>
      <View style={styles.line}>
        {targets.map((t) => (
          <Chip key={t.id} label={t.name} selected={t.id === target} onPress={() => setTarget(t.id)} />
        ))}
      </View>
      <View style={styles.wheel}>
        {dots.map((d) => (
          <View key={d.color} style={{ position: 'absolute', left: (4 + d.x) * STEP, top: (4 + d.y) * STEP }}>
            <Swatch color={d.color} selected={d.color === value} onPress={() => onPick(target, d.color)} />
          </View>
        ))}
      </View>
      <View style={styles.line}>
        {grays.map((color) => (
          <Swatch key={color} color={color} selected={color === value} onPress={() => onPick(target, color)} />
        ))}
      </View>
      <View style={styles.line}>
        <TextInput
          style={[styles.input, { color: theme.ink, borderColor: theme.muted }]}
          value={text}
          onChangeText={setText}
          onSubmitEditing={apply}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="색상 코드"
          placeholder="#1864ab"
        />
        <Chip label="적용" selected={false} onPress={apply} />
        <Chip label="자동" selected={false} onPress={() => onPick(target, null)} />
      </View>
      {invalid && <Text style={[styles.text, { color: theme.error }]}>#1864ab 같은 색상 코드를 입력하세요</Text>}
      {faint && (
        <Pressable accessibilityRole="button" onPress={() => onPick('inkColor', null)} style={[styles.warning, { borderColor: safe }]}>
          <Text style={[styles.text, { color: safe }]}>글씨가 잘 안 보일 수 있습니다. 눌러서 글씨 색 자동</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6 },
  wheel: { width: SIZE, height: SIZE, alignSelf: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  input: { borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10, width: 110, fontFamily: mono, fontSize: 13 },
  warning: { borderWidth: 1, padding: 8 },
  text: { fontFamily: mono, fontSize: 13, textAlign: 'center' },
});
