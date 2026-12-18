import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { dayText } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Barcode } from './Barcode.tsx';
import { Chip } from './Chip.tsx';
import { compactReceipt } from './compactReceipt.ts';
import { DayExpenseRows } from './DayExpenseRows.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { saveImage } from './saveImage';
import { ShareDateScreen } from './ShareDateScreen.tsx';
import { useTheme } from './theme.ts';
import { TornEdge } from './TornEdge.tsx';
import { space } from './tokens.ts';

type Props = {
  days: readonly string[];
  dayNames: Readonly<Record<string, string>>;
  events: readonly WalletEvent[];
  currency: string;
  tripTitle?: string;
  onTotal: () => void;
  onClose: () => void;
};

export function ExpenseShare({ days, dayNames, events, currency, tripTitle, onTotal, onClose }: Props) {
  const theme = useTheme();
  const [date, setDate] = useState<string>();
  const [width, setWidth] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const frame = useRef<ComponentRef<typeof View>>(null);
  const labelFor = (day: string) => dayNames[day] ? `${dayNames[day]} · ${day}` : dayText(dayNames, days, day);
  const back = useCallback(() => {
    if (saving) return;
    if (date) { setDate(undefined); setError(''); }
    else onClose();
  }, [date, saving, onClose]);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => listener.remove();
  }, [back]);

  const save = async () => {
    if (!date || saving) return;
    setSaving(true);
    setError('');
    try {
      await saveImage(frame, `receipt-cut-expenses-${date}`);
    } catch (problem) {
      const reason = problem instanceof Error && problem.message ? ` (${problem.message.slice(0, 80)})` : '';
      setError(`경비 이미지를 저장하지 못했습니다${reason}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ShareDateScreen title={date ? '일자별 소비' : '소비 공유'} onBack={back} actions={<>
      {!!error && <Ink accessibilityLiveRegion="polite" style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
      {date && <Chip label={saving ? '저장 중…' : '이미지 저장'} selected onPress={save} tall />}
    </>}>
        {date ? (
          <View ref={frame} collapsable={false} style={compactReceipt} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            <View style={[styles.paper, { backgroundColor: theme.paper }]}>
              <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
              <Ink muted style={receipt.center}>일자별 소비</Ink>
              <Ink style={receipt.center}>{labelFor(date)}</Ink>
              {!!tripTitle && <Ink muted style={receipt.center}>{tripTitle}</Ink>}
              <Rule />
              <DayExpenseRows events={events} date={date} currency={currency} spendingOnly />
              <Rule />
              <Barcode />
            </View>
            <TornEdge width={width} color={theme.paper} />
          </View>
        ) : (
          <>
            <Chip label="최종 경비" selected onPress={onTotal} tall />
            <Ink accessibilityRole="header" style={receipt.bold}>일자별 소비</Ink>
            {days.map((day) => <Chip key={day} label={labelFor(day)} selected={false} onPress={() => setDate(day)} tall />)}
          </>
        )}
    </ShareDateScreen>
  );
}

const styles = StyleSheet.create({
  paper: { padding: space.xl, gap: space.md },
});
