import { Pressable, StyleSheet, View } from 'react-native';

import { sortPlans, type Plan } from '../domain/plan.ts';
import { boldFace, Chip, mono } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

type Props = {
  countryName: string;
  days: readonly string[];
  plans: readonly Plan[];
  onTripDates: () => void;
  onAddPlan: (date: string) => void;
  onRemovePlan: (plan: Plan) => void;
  onPrepaid: () => void;
  onOpeningCash: () => void;
};

/** 사전 설정 화면의 본문. 위 막대에 사전 비용이 있고, 여기서는 일차별 일정을 등록한다. */
export function PreSetup({ countryName, days, plans, onTripDates, onAddPlan, onRemovePlan, onPrepaid, onOpeningCash }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.box}>
      <Ink muted style={styles.heading}>여행지</Ink>
      <Ink style={receipt.center}>{countryName}</Ink>
      <Chip label="출발일·여행 일수 설정" selected={false} onPress={onTripDates} />

      <Ink muted style={styles.heading}>일정 (일차별)</Ink>
      {days.map((date, i) => {
        const day = sortPlans(plans.filter((p) => p.date === date));
        return (
          <View key={date} style={[styles.day, { borderColor: theme.muted }]}>
            <View style={styles.dayHead}>
              <Ink style={styles.dayTitle}>{`${i + 1}일차`}</Ink>
              <Ink muted style={styles.date}>{date}</Ink>
            </View>
            {day.length === 0 && <Ink muted style={styles.empty}>아직 일정이 없습니다</Ink>}
            {day.map((plan) => (
              <View key={plan.id} style={styles.plan}>
                <Ink style={styles.time}>{plan.time || '--:--'}</Ink>
                <Ink style={styles.planTitle}>{plan.title}</Ink>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`일정 삭제 ${plan.title}`}
                  hitSlop={8}
                  onPress={() => onRemovePlan(plan)}
                >
                  <Ink muted style={styles.remove}>삭제</Ink>
                </Pressable>
              </View>
            ))}
            <Chip label={`+ ${i + 1}일차 일정 추가`} selected={false} onPress={() => onAddPlan(date)} />
          </View>
        );
      })}

      <Ink muted style={styles.heading}>사전 비용</Ink>
      <Chip label="사전 비용 기록" selected={false} onPress={onPrepaid} />
      <Ink muted style={styles.heading}>가져간 돈</Ink>
      <Chip label="가져간 돈 기록" selected={false} onPress={onOpeningCash} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  heading: { fontFamily: mono, fontSize: 11, marginTop: 4 },
  day: { borderTopWidth: 1, borderStyle: 'dashed', paddingTop: 6, gap: 6 },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  dayTitle: { ...boldFace, fontSize: 15 },
  date: { fontFamily: mono, fontSize: 11 },
  empty: { fontSize: 12 },
  plan: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  time: { fontFamily: mono, fontSize: 12, minWidth: 44 },
  planTitle: { flex: 1, minWidth: 0, fontSize: 14 },
  remove: { fontFamily: mono, fontSize: 11 },
});
