import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { BARCODE_TEXT_LIMIT, DEFAULT_BARCODE_TEXT, isBarcodeText } from '../domain/barcode.ts';
import { TextBarcode } from './Barcode.tsx';
import { Chip } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { useInputScroll } from './useInputScroll.ts';
import { fontSize, space } from './tokens.ts';

export function TripBarcodeEditor({ value, onSave, onBack }: {
  value?: string;
  onSave: (value: string) => void;
  onBack: () => void;
}) {
  const theme = useTheme();
  const [input, setInput] = useState(value ?? '');
  const [width, setWidth] = useState(0);
  const { reveal, ...inputScroll } = useInputScroll();
  const text = input.trim();
  const invalid = !!text && !isBarcodeText(text);
  const save = () => { if (!invalid) onSave(text); };

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink accessibilityRole="header" style={receipt.title}>바코드 생성하기</Ink>
      </View>
      <ScrollView {...inputScroll} onLayout={reveal} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Ink style={receipt.text}>{`바코드 문구 · 영문·숫자 등 ${BARCODE_TEXT_LIMIT}자 이내`}</Ink>
        <TextInput accessibilityLabel="바코드 문구" autoCapitalize="none" autoCorrect={false}
          maxLength={BARCODE_TEXT_LIMIT} placeholder="예: OSAKA2026" placeholderTextColor={theme.muted}
          value={input} onChangeText={setInput} onSubmitEditing={save}
          style={[styles.input, { color: theme.ink, backgroundColor: theme.paper, borderColor: theme.muted }]} />
        <Ink muted style={receipt.center}>{`이 여행의 영수증과 공유 이미지에 적용돼요.\n비우고 저장하면 ${DEFAULT_BARCODE_TEXT}으로 돌아가요.`}</Ink>
        {invalid && <Ink accessibilityLiveRegion="polite" style={{ color: theme.error }}>영문 숫자 기본 기호만 입력해 주세요</Ink>}
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          <TextBarcode text={text || DEFAULT_BARCODE_TEXT} availableWidth={width} />
        </View>
        {!invalid && <Chip label="저장" selected onPress={save} tall />}
        <Chip label="돌아가기" selected={false} onPress={onBack} tall />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(14), paddingBottom: space.lg, borderBottomWidth: 2 },
  content: { width: '100%', maxWidth: 460, alignSelf: 'center', padding: space.xl, gap: space.lg },
  input: { borderWidth: 1, minHeight: 44, paddingHorizontal: space.lg, fontSize: fontSize.strong },
});
