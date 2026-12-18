// 카드 결제 줄 아래의 원화 표시. 누르면 카드사가 청구한 원화를 적는다.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { parseAmount, unitProblem } from '../domain/countries.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Chip, mono } from './Chip.tsx';
import { describe, Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Props = {
  event: WalletEvent;
  about: string | null;
  locked?: boolean;
  onBill: (won: number | null) => void;
};

export function BillRow({ event, about, onBill, locked }: Props) {
  const theme = useTheme();
  const billed = event.kind === 'spend' ? event.billed : undefined;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const note = unitProblem(text, 'KRW');

  const toggle = () => {
    setText(billed === undefined ? '' : String(billed));
    setError('');
    setOpen((on) => !on);
  };
  const save = () => {
    const won = parseAmount(text, 'KRW');
    if (won === null || won < 0) return setError(unitProblem(text, 'KRW') ?? '청구된 원화를 정수로 적어 주세요');
    onBill(won);
    setOpen(false);
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${describe(event)} 청구 원화`} hitSlop={6} disabled={locked} onPress={toggle}>
        <Ink muted style={receipt.about}>
          {about ? `${about} · ` : ''}
          <Ink muted style={[receipt.about, styles.link]}>{billed === undefined ? '청구 원화 적기' : '고치기'}</Ink>
        </Ink>
      </Pressable>
      {open && (
        <View pointerEvents={locked ? 'none' : 'auto'} aria-hidden={locked} style={[styles.panel, { borderColor: theme.muted }]}>
          <Ink style={receipt.center}>{event.kind === 'spend' && event.split ? '카드 앱에 청구된 전체 원화' : '카드 앱에 청구된 원화'}</Ink>
          <TextInput
            style={[styles.input, { color: theme.ink, borderColor: theme.muted }]}
            value={text}
            editable={!locked}
            onChangeText={setText}
            onSubmitEditing={save}
            accessibilityLabel="청구 원화"
            placeholder="예: 18420"
            keyboardType="numbers-and-punctuation"
          />
          {!!(note ?? error) && <Ink style={[receipt.center, { color: theme.error }]}>{note ?? error}</Ink>}
          <View style={styles.chips}>
            <Chip label="청구액 저장" selected onPress={save} />
            {billed !== undefined && (
              <Chip label="청구액 지우기" selected={false} onPress={() => { onBill(null); setOpen(false); }} />
            )}
            <Chip label="닫기" selected={false} onPress={() => setOpen(false)} />
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
  panel: { borderWidth: 1, borderStyle: 'dashed', padding: space.md, gap: space.sm },
  input: { borderWidth: 1, padding: space.md, fontFamily: mono, fontSize: fontSize.strong, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
});
