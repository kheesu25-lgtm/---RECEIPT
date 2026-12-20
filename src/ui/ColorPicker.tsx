import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { cuteGrays, cuteWheel, normalizeHex } from '../domain/color.ts';
import { Chip, mono } from './Chip.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

const dots = cuteWheel();
const DOT = 30;
const STEP = 38;
const RINGS = 2;
const SIZE = STEP * RINGS * 2 + DOT;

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
        { backgroundColor: color, borderColor: selected ? theme.ink : palette.hairline, borderWidth: selected ? 3 : 1 },
      ]}
    />
  );
}

type Props = {
  /** 지금 화면에 쓰는 포인트 색 */
  value: string;
  /** color가 null이면 자동(기본 색)으로 되돌린다. */
  onPick: (color: string | null) => void;
};

/** 포인트 색을 귀여운 색의 원형 색상표에서 고르거나 색상 코드를 직접 입력한다. */
export function ColorPicker({ value, onPick }: Props) {
  const theme = useTheme();
  const [text, setText] = useState(value);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(value);
    setInvalid(false);
  }, [value]);

  const apply = () => {
    const color = normalizeHex(text);
    setInvalid(!color);
    if (color) {
      setText(color);
      onPick(color);
    }
  };

  return (
    <View style={styles.box}>
      <Text style={[styles.text, { color: theme.muted }]}>포인트 색</Text>
      <View style={styles.wheel}>
        {dots.map((d) => (
          <View key={d.color} style={{ position: 'absolute', left: (RINGS + d.x) * STEP, top: (RINGS + d.y) * STEP }}>
            <Swatch color={d.color} selected={d.color === value} onPress={() => onPick(d.color)} />
          </View>
        ))}
      </View>
      <View style={styles.line}>
        {cuteGrays.map((color) => (
          <Swatch key={color} color={color} selected={color === value} onPress={() => onPick(color)} />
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
        <Chip label="자동" selected={false} onPress={() => onPick(null)} />
      </View>
      {invalid && <Text style={[styles.text, { color: theme.error }]}>#1864ab 같은 색상 코드를 입력하세요</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: space.sm },
  wheel: { width: SIZE, height: SIZE, alignSelf: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  input: { borderWidth: 1, paddingVertical: space.sm, paddingHorizontal: space.lg, width: 110, fontFamily: mono, fontSize: fontSize.body },
  text: { fontFamily: mono, fontSize: fontSize.body, textAlign: 'center' },
});
