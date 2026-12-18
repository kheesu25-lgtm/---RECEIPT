import { StyleSheet, View } from 'react-native';

import type { Selection } from '../domain/trip.ts';
import { Chip } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { space } from './tokens.ts';

/** 직접 고른 내용. days가 null이면 오늘까지의 일차를 따라간다. */
export type Pick = { days: readonly string[] | null; prepaid: boolean };

export const defaultPick: Pick = { days: null, prepaid: true };

export function chosenOf(pick: Pick, days: readonly string[], today: string): Selection {
  return { days: days.filter((d) => (pick.days ? pick.days.includes(d) : d <= today)), prepaid: pick.prepaid };
}

type Props = { days: readonly string[]; pick: Pick; selection: Selection; onChange: (pick: Pick) => void };

/** 지금까지 정산에 넣을 사전비용과 일차를 고른다. */
export function SettlePicker({ days, pick, selection, onChange }: Props) {
  const toggle = (date: string) => {
    const on = selection.days.includes(date);
    onChange({ ...pick, days: on ? selection.days.filter((d) => d !== date) : [...selection.days, date] });
  };

  return (
    <View style={styles.box}>
      <Ink style={receipt.center}>정산할 항목</Ink>
      <View style={styles.line}>
        <Chip label="사전비용" selected={pick.prepaid} onPress={() => onChange({ ...pick, prepaid: !pick.prepaid })} />
        {days.map((date, i) => (
          <Chip key={date} label={`${i + 1}일차`} selected={selection.days.includes(date)} onPress={() => toggle(date)} />
        ))}
      </View>
      <View style={styles.line}>
        <Chip label="오늘까지" selected={false} onPress={() => onChange({ ...pick, days: null })} />
        <Chip label="모두 선택" selected={false} onPress={() => onChange({ days: [...days], prepaid: true })} />
        <Chip label="모두 해제" selected={false} onPress={() => onChange({ days: [], prepaid: false })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
});
