import { Pressable, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { sortPlans, type Plan } from '../domain/plan.ts';
import { isPrepaid } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { boldFace, Chip, mono } from './Chip.tsx';
import { describe, Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Props = {
  title?: string;
  onTitle: () => void;
  destination: string;
  region?: string;
  onRegion: () => void;
  days: readonly string[];
  plans: readonly Plan[];
  onTripDates: () => void;
  onAddPlan: (date: string) => void;
  onRemovePlan: (plan: Plan) => void;
  onPrepaid: () => void;
  onOpeningCash: () => void;
  onExchange: () => void;
  events: readonly WalletEvent[];
  onRemoveEvent: (event: WalletEvent) => void;
  onEditPlan: (plan: Plan) => void;
  onEditEvent: (event: WalletEvent) => void;
};

/** 사전 설정 화면의 본문. 위 막대에 사전 비용이 있고, 여기서는 일차별 일정을 등록한다. */
export function PreSetup({ title, onTitle, destination, region, onRegion, days, plans, onTripDates, onAddPlan, onRemovePlan, onPrepaid, onOpeningCash, onExchange, events, onRemoveEvent, onEditPlan, onEditEvent }: Props) {
  const theme = useTheme();
  const prepaid = events.filter(isPrepaid);
  // 준비한 현금은 집에서 챙긴 현금과 출발 전에 환전한 돈을 나눠 보인다.
  const opening = events.filter((e) => e.kind === 'openingCash');
  const exchanged = events.filter((e) => e.kind === 'exchange' && e.date < (days[0] ?? ''));
  // 일정처럼 한 줄에 날짜·내용·금액을 놓고 지울 수 있게 한다.
  const ledgerRow = (e: WalletEvent, i: number, plus: boolean) => {
    // 사전 비용·준비한 현금·출발 전 환전 모두 이름을 눌러 고친다.
    const editable = true;
    return (
    <View key={e.id ?? i} style={styles.plan}>
      <Ink style={styles.time}>{e.date.slice(5)}</Ink>
      {/* 영수증처럼 이름을 누르면 고친다. 준비한 현금 줄은 고치지 않는다. */}
      <Pressable
        accessibilityRole={editable ? 'button' : undefined}
        accessibilityLabel={editable ? `수정 ${plus ? (e.kind === 'exchange' ? '환전' : '준비한 현금') : describe(e)}` : undefined}
        disabled={!editable}
        onPress={() => onEditEvent(e)}
        style={styles.planTitle}
      >
        <Ink style={styles.titleText}>{!plus ? describe(e).replace(/^\S+\s/, '') : e.kind === 'exchange' ? `환전 (${formatMoney(e.krw, 'KRW')})` : '준비한 현금'}</Ink>
      </Pressable>
      <Ink style={[styles.amount, plus && { color: theme.accent }]}>{`${plus ? '+' : '−'} ${formatMoney(e.amount, e.currency)}`}</Ink>

      <Pressable accessibilityRole="button" accessibilityLabel={`삭제 ${plus ? '준비한 현금' : describe(e)}`} hitSlop={8} onPress={() => onRemoveEvent(e)}>
        <Ink muted style={styles.remove}>삭제</Ink>
      </Pressable>
    </View>
  );
  };
  return (
    <View style={styles.box}>
      <Ink muted style={styles.heading}>여행 이름</Ink>
      <Ink style={receipt.center}>{title || '아직 이름이 없습니다'}</Ink>
      <Chip label={title ? '여행 이름 바꾸기' : '여행 이름 적기'} selected={false} onPress={onTitle} />
      <Ink muted style={styles.heading}>여행지</Ink>
      <Ink style={receipt.center}>{destination}</Ink>
      <Chip label={region ? '지역명 수정' : '지역명 등록'} selected={false} onPress={onRegion} />
      <Chip label="출발일·여행 일수 설정" selected={false} onPress={onTripDates} />

      <View style={[styles.section, { borderColor: theme.muted }]}>
        <Ink muted style={styles.heading}>일정 (일차별)</Ink>
      </View>
      {days.map((date, i) => {
        const day = sortPlans(plans.filter((p) => p.date === date));
        return (
          <View key={date} style={styles.day}>
            <View style={styles.dayHead}>
              <Ink style={styles.dayTitle}>{`${i + 1}일차`}</Ink>
              <Ink muted style={styles.date}>{date}</Ink>
            </View>
            {day.length === 0 && <Ink muted style={styles.empty}>아직 일정이 없습니다</Ink>}
            {day.map((plan) => (
              <View key={plan.id} style={styles.plan}>
                <Ink style={styles.time}>{plan.time || '--:--'}</Ink>
                <Pressable accessibilityRole="button" accessibilityLabel={`일정 수정 ${plan.title}`} onPress={() => onEditPlan(plan)} style={styles.planTitle}>
                  <Ink style={styles.titleText}>{plan.title}</Ink>
                </Pressable>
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

      <View style={[styles.section, { borderColor: theme.muted }]}>
        <Ink muted style={styles.heading}>사전 비용</Ink>
        {prepaid.length === 0 && <Ink muted style={styles.empty}>아직 사전 비용이 없습니다</Ink>}
        {prepaid.map((e, i) => ledgerRow(e, i, false))}
        <Chip label="사전 비용 기록" selected={false} onPress={onPrepaid} />
      </View>
      <View style={[styles.section, { borderColor: theme.muted }]}>
        <Ink muted style={styles.heading}>준비한 현금</Ink>
        {opening.length + exchanged.length === 0 && <Ink muted style={styles.empty}>아직 준비한 현금이 없습니다</Ink>}
        {opening.map((e, i) => ledgerRow(e, i, true))}
        {exchanged.map((e, i) => ledgerRow(e, i, true))}
        <Chip label="준비한 현금 기록" selected={false} onPress={onOpeningCash} />
        <Chip label="환전 기록" selected={false} onPress={onExchange} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  heading: { ...boldFace, fontSize: fontSize.strong, marginTop: space.xs },
  section: { borderTopWidth: 1, borderStyle: 'dashed', paddingTop: space.xl, marginTop: space.xl, gap: space.md },
  day: { paddingTop: space.sm, gap: space.sm },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  dayTitle: { ...boldFace, fontSize: fontSize.body },
  date: { fontFamily: mono, fontSize: fontSize.small },
  empty: { fontSize: fontSize.body },
  plan: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  time: { fontFamily: mono, fontSize: fontSize.body, minWidth: 44 },
  planTitle: { flex: 1, minWidth: 0 },
  titleText: { fontSize: fontSize.body },
  amount: { ...boldFace, fontSize: fontSize.body },
  remove: { fontFamily: mono, fontSize: fontSize.small },
});
