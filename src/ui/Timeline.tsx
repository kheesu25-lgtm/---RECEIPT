import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { canBill } from '../domain/billed.ts';
import { formatMoney } from '../domain/countries.ts';
import type { Plan } from '../domain/plan.ts';
import type { Item } from '../domain/roll.ts';
import { myShareOf } from '../domain/split.ts';
import type { WalletEvent } from '../domain/types.ts';
import { BillRow } from './BillRow.tsx';
import { Chip } from './Chip.tsx';
import { describe, Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

/** 날짜를 뺀 기록 이름 */
const titleOf = (event: WalletEvent) => describe(event).slice(event.date.length + 1);

export type TimelineActions = {
  readOnly: boolean;
  locked?: boolean;
  /** '약 ○원' */
  about: (event: WalletEvent) => string | null;
  /** 나눠 낸 지출이면 누가 내고 누구와 나눴는지 */
  splitNote: (event: WalletEvent) => string | null;
  /** 기록 줄 아래에 붙는 영수증 조각과 사진 */
  extras: (event: WalletEvent, showCut: boolean) => ReactNode;
  onRemoveEvent: (event: WalletEvent) => void;
  /** 카드 결제의 청구 원화를 적거나(won) 지운다(null). */
  onBill: (event: WalletEvent, won: number | null) => void;
  onToggleDone: (plan: Plan) => void;
  onRemovePlan: (plan: Plan) => void;
};

/** 시각 · 이름 · 금액 한 줄 */
function Line({ time, name, tag, value, onPress, label, onRemove, removeLabel, readOnly, locked }: {
  /** 없으면 시각 칸을 두지 않는다. */
  time?: string;
  name: string;
  tag?: string;
  value?: string;
  onPress?: () => void;
  label?: string;
  onRemove?: () => void;
  removeLabel?: string;
  readOnly: boolean;
  locked?: boolean;
}) {
  return (
    <View style={styles.line}>
      {time !== undefined && <Ink style={[receipt.text, styles.time]}>{time || '・'}</Ink>}
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={label}
        disabled={readOnly || locked || !onPress}
        onPress={onPress}
        style={styles.name}
      >
        <Ink style={receipt.text}>
          {name}{!!tag && <Ink muted style={styles.tag}>{' '}{tag}</Ink>}
        </Ink>
      </Pressable>
      {!!value && <Ink style={[receipt.text, receipt.value]}>{value}</Ink>}
      {/* 미리보기에서도 자리는 남겨 편집 화면과 줄바꿈이 같게 한다. */}
      <Pressable
        accessibilityRole={onRemove ? 'button' : undefined}
        accessibilityLabel={removeLabel}
        hitSlop={8}
        disabled={readOnly || locked || !onRemove}
        onPress={onRemove}
        style={[styles.remove, (readOnly || !onRemove) && styles.invisible]}
      >
        <Ink style={receipt.text}>×</Ink>
      </Pressable>
    </View>
  );
}

function About({ text }: { text: string | null }) {
  return text ? <Ink muted style={receipt.about}>{text}</Ink> : null;
}

function Shared({ text }: { text: string | null }) {
  return text ? <Ink muted style={[styles.tag, styles.shared]}>└ {text}</Ink> : null;
}

export function EventRow({ event, actions, dated, timed }: {
  event: WalletEvent;
  actions: TimelineActions;
  dated?: boolean;
  /** 함께 보이는 줄 가운데 시각을 적은 것이 있으면 모두 시각 칸을 둬 이름을 맞춘다. */
  timed?: boolean;
}) {
  return (
    <>
      <Line
        // 시각을 아무도 적지 않았으면 칸을 없애 이름을 종이 왼쪽에 붙인다.
        time={timed ? (event.time ?? '') : undefined}
        // 사전비용 구역에는 여러 날의 기록이 모여 날짜를 함께 적는다.
        name={dated ? describe(event) : titleOf(event)}
        value={formatMoney(myShareOf(event), event.currency)}
        onRemove={() => actions.onRemoveEvent(event)}
        removeLabel={`${describe(event)} 삭제`}
        readOnly={actions.readOnly}
        locked={actions.locked}
      />
      {canBill(event) && !actions.readOnly
        ? <BillRow event={event} about={actions.about(event)} locked={actions.locked} onBill={(won) => actions.onBill(event, won)} />
        : <About text={actions.about(event)} />}
      <Shared text={actions.splitNote(event)} />
      {event.kind === 'spend' && event.gacha && (
        <About text={`${formatMoney(event.gacha.unitPrice, event.currency)} × ${event.gacha.count}회${event.gacha.result ? ` · ${event.gacha.result}` : ''}`} />
      )}
      {actions.extras(event, true)}
    </>
  );
}

/** 일정 한 줄. 누르면 완료 표시와 삭제가 열린다. */
export function PlanRow({ plan, actions, date, timed }: {
  plan: Plan;
  actions: TimelineActions;
  timed?: boolean;
  /** 사전비용 구역에는 여러 날의 일정이 모여 날짜를 함께 적는다. */
  date?: string;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Line
        time={timed || plan.time ? (plan.time ?? '') : undefined}
        name={date ? `${date} ${plan.title}` : plan.title}
        tag={plan.done ? '완료' : '예정'}
        onPress={() => setOpen((on) => !on)}
        label={`일정 ${plan.title}`}
        readOnly={actions.readOnly}
        locked={actions.locked}
      />
      {open && !actions.readOnly && (
        <View pointerEvents={actions.locked ? 'none' : 'auto'} aria-hidden={actions.locked} style={[styles.panel, { borderColor: theme.muted }]}>
          <View style={styles.chips}>
            <Chip label={plan.done ? '예정으로 바꾸기' : '완료로 표시'} selected={false} onPress={() => actions.onToggleDone(plan)} />
            <Chip label="일정 삭제" selected={false} onPress={() => actions.onRemovePlan(plan)} />
          </View>
        </View>
      )}
    </>
  );
}

/** 하루의 일정과 기록. 사진을 줄 사이에 끼울 수 있게 감싸지 않고 늘어놓는다. */
export function timelineRows(items: readonly Item[], actions: TimelineActions): ReactNode {
  const timed = items.some((item) => !!(item.kind === 'plan' ? item.plan.time : item.event.time));
  return items.map((item) =>
    item.kind === 'plan' ? (
      <PlanRow key={item.plan.id} plan={item.plan} actions={actions} timed={timed} />
    ) : (
      <EventRow key={item.event.id} event={item.event} actions={actions} timed={timed} />
    ),
  );
}

const styles = StyleSheet.create({
  // × 자리는 종이 여백으로 빼서 금액의 오른쪽 끝을 합계 줄과 맞춘다.
  line: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginRight: -18 },
  time: { width: 44 },
  name: { flex: 1, minWidth: 0 },
  tag: { fontSize: 11, fontFamily: receipt.text.fontFamily },
  shared: { marginLeft: 8 },
  remove: { width: 10 },
  invisible: { opacity: 0 },
  panel: { borderWidth: 1, borderStyle: 'dashed', padding: 8, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
});
