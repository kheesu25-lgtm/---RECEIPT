import { StyleSheet, TextInput, View } from 'react-native';

import { formatMoney, parseAmount } from '../domain/countries.ts';
import { buildSplit, ME, nameOf, sharesOf, type Member, type SplitDraft } from '../domain/split.ts';
import { Chip, mono } from './Chip.tsx';
import { Ink, Row, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Props = {
  members: readonly Member[];
  /** 직접 정한 내 이름 */
  me: string;
  currency: string;
  /** 지금 적은 금액. 아직 알 수 없으면 null */
  amount: number | null;
  draft: SplitDraft;
  onChange: (draft: SplitDraft) => void;
};

/** 누가 냈고 누구와 나눠 썼는지 고른다. 똑같이 나누거나 각자의 금액을 적는다. */
export function SplitPicker({ members, me, currency, amount, draft, onChange }: Props) {
  const theme = useTheme();
  const everyone = [ME, ...members.map((m) => m.id)];
  const toggle = (id: string) =>
    onChange({ ...draft, among: draft.among.includes(id) ? draft.among.filter((x) => x !== id) : everyone.filter((x) => x === id || draft.among.includes(x)) });

  // 똑같이 나눌 때는 각자의 몫을 미리 보여준다.
  const built = !draft.fixed && amount !== null ? buildSplit(draft, amount, currency) : null;
  const shares = built && 'split' in built && built.split
    ? sharesOf({ kind: 'spend', date: '', method: 'cash', currency, amount: amount!, split: built.split })
    : null;

  return (
    <View style={styles.box}>
      <Ink muted style={receipt.center}>누가 냈나요</Ink>
      <View style={styles.chips}>
        {everyone.map((id) => (
          <Chip key={id} label={`${nameOf(members, id, me)} 결제`} selected={draft.payer === id} onPress={() => onChange({ ...draft, payer: id })} />
        ))}
      </View>
      <Ink muted style={receipt.center}>누구와 나눠 썼나요</Ink>
      <View style={styles.chips}>
        {everyone.map((id) => (
          <Chip key={id} label={`${draft.among.includes(id) ? '✓ ' : ''}${nameOf(members, id, me)}`} selected={draft.among.includes(id)} onPress={() => toggle(id)} />
        ))}
      </View>
      <View style={styles.chips}>
        <Chip label="똑같이" selected={!draft.fixed} onPress={() => onChange({ ...draft, fixed: null })} />
        <Chip label="금액 직접" selected={!!draft.fixed} onPress={() => onChange({ ...draft, fixed: draft.fixed ?? {} })} />
      </View>
      {draft.fixed
        ? draft.among.map((id) => (
            <View key={id} style={styles.line}>
              <Ink style={[receipt.text, styles.name]}>{nameOf(members, id, me)}</Ink>
              <TextInput
                style={[styles.input, { color: theme.ink, borderColor: theme.muted }]}
                value={draft.fixed![id] ?? ''}
                onChangeText={(text) => onChange({ ...draft, fixed: { ...draft.fixed, [id]: text } })}
                accessibilityLabel={`${nameOf(members, id, me)} 몫`}
                placeholder="금액"
                placeholderTextColor={theme.muted}
                keyboardType="numbers-and-punctuation"
              />
            </View>
          ))
        : shares && Object.entries(shares).map(([id, value]) => <Row key={id} label={`${nameOf(members, id, me)} 몫`} value={formatMoney(value, currency)} />)}
      {!!draft.fixed && amount !== null && (
        <Row
          label="적은 합계 / 지출"
          value={`${formatMoney(draft.among.reduce((sum, id) => sum + (parseAmount(draft.fixed![id] ?? '', currency) ?? 0), 0), currency)} / ${formatMoney(amount, currency)}`}
        />
      )}
      <Ink muted style={receipt.center}>
        {draft.payer === ME ? '지출에는 내 몫만 더합니다' : '지출에는 내 몫만 더하고 내 현금은 줄지 않습니다'}
      </Ink>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
  input: { width: 130, borderWidth: 1, padding: space.md, fontFamily: mono, fontSize: fontSize.body, textAlign: 'right' },
});
