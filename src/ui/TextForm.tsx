import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Props = {
  /** 지금 적어 둔 글. 없으면 빈 글자 */
  value: string;
  label: string;
  placeholder: string;
  /** 비워 두면 어떻게 보이는지 */
  hint: string;
  multiline?: boolean;
  onSave: (text: string) => void;
};

/** 여행 제목과 일자처럼 정해진 형식 없이 적는 글 */
export function TextForm({ value, label, placeholder, hint, multiline = true, onSave }: Props) {
  const theme = useTheme();
  const [text, setText] = useState(value);

  return (
    <View style={styles.box}>
      <KaoInput
        style={[styles.input, !multiline && styles.singleLine, { color: theme.ink, borderColor: theme.muted }]}
        value={text}
        onChangeText={setText}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        multiline={multiline}
        autoFocus
      />
      <Ink muted style={receipt.center}>{hint}</Ink>
      <Chip label="저장" selected onPress={() => onSave(text.trim())} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  input: { minHeight: 64, borderWidth: 1, padding: space.md, fontFamily: mono, fontSize: fontSize.body, textAlignVertical: 'top' },
  singleLine: { minHeight: 44, textAlignVertical: 'center' },
});
