import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import type { Plan } from '../domain/plan.ts';
import type { Item, Spend } from '../domain/roll.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Chip } from './Chip.tsx';
import { describe, Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

/** 날짜를 뺀 기록 이름 */
const titleOf = (event: WalletEvent) => describe(event).slice(event.date.length + 1);

export type TimelineActions = {
  readOnly: boolean;
  /** '약 ○원' */
  about: (event: WalletEvent) => string | null;
  /** 기록 줄 아래에 붙는 영수증 조각과 사진 */
  extras: (event: WalletEvent, showCut: boolean) => ReactNode;
  /** 일정에 연결할 수 있는 그날의 지출 */
  freeSpends: (date: string) => readonly Spend[];
  onRemoveEvent: (event: WalletEvent) => void;
  onToggleDone: (plan: Plan) => void;
  onRecord: (plan: Plan) => void;
  onCapture: (plan: Plan) => void;
  onLink: (eventId: string, planId: string | undefined) => void;
  onRemovePlan: (plan: Plan) => void;
};

/** 시각 · 이름 · 금액 한 줄 */
function Line({ time, name, tag, value, onPress, label, onRemove, removeLabel, readOnly }: {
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
}) {
  return (
    <View style={styles.line}>
      {time !== undefined && <Ink style={[receipt.text, styles.time]}>{time || '・'}</Ink>}
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={label}
        disabled={readOnly || !onPress}
        onPress={onPress}
        style={styles.name}
      >
        <Ink style={receipt.text}>{name}</Ink>
        {!!tag && <Ink muted style={styles.tag}>{tag}</Ink>}
      </Pressable>
      {!!value && <Ink style={receipt.text}>{value}</Ink>}
      {/* 미리보기에서도 자리는 남겨 편집 화면과 줄바꿈이 같게 한다. */}
      <Pressable
        accessibilityRole={onRemove ? 'button' : undefined}
        accessibilityLabel={removeLabel}
        hitSlop={8}
        disabled={readOnly || !onRemove}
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

export function EventRow({ event, actions, dated }: { event: WalletEvent; actions: TimelineActions; dated?: boolean }) {
  return (
    <>
      <Line
        time={dated ? event.time : (event.time ?? '')}
        // 사전비용 구역에는 여러 날의 기록이 모여 날짜를 함께 적는다.
        name={dated ? describe(event) : titleOf(event)}
        value={formatMoney(event.amount, event.currency)}
        onRemove={() => actions.onRemoveEvent(event)}
        removeLabel={`${describe(event)} 삭제`}
        readOnly={actions.readOnly}
      />
      <About text={actions.about(event)} />
      {actions.extras(event, true)}
    </>
  );
}

/** 일정 한 줄. 누르면 완료·기록·연결 도구가 열린다. */
export function PlanRow({ plan, linked, actions, linkable, date }: {
  plan: Plan;
  linked: readonly Spend[];
  actions: TimelineActions;
  /** 일차 구역의 일정만 지출을 연결할 수 있다. */
  linkable: boolean;
  /** 사전비용 구역에는 여러 날의 일정이 모여 날짜를 함께 적는다. */
  date?: string;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  const one = linked.length === 1 ? linked[0] : undefined;
  const sum = linked.reduce((total, e) => total + e.amount, 0);
  const free = linkable && open ? actions.freeSpends(plan.date) : [];
  const method = (e: Spend) => `${e.memo || '지출'} [${e.method === 'card' ? '카드' : '현금'}]`;

  return (
    <>
      <Line
        time={plan.time}
        name={date ? `${date} ${plan.title}` : plan.title}
        tag={plan.done ? '완료' : '예정'}
        value={linked.length ? formatMoney(sum, linked[0].currency) : undefined}
        onPress={() => setOpen((on) => !on)}
        label={`일정 ${plan.title}`}
        readOnly={actions.readOnly}
      />
      {one && (
        <>
          <Ink muted style={[styles.tag, styles.sub]}>└ {method(one)}</Ink>
          <About text={actions.about(one)} />
          {actions.extras(one, true)}
        </>
      )}
      {linked.length > 1 && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${plan.title} 결제 ${linked.length}건`}
            disabled={actions.readOnly}
            onPress={() => setUnfolded((on) => !on)}
          >
            <Ink muted style={[styles.tag, styles.sub]}>{unfolded ? '▾' : '▸'} 결제 {linked.length}건</Ink>
          </Pressable>
          {linked.map((e) => (
            <Fragment key={e.id}>
              {unfolded && (
                <Line
                  time={e.time ?? ''}
                  name={`└ ${method(e)}`}
                  value={formatMoney(e.amount, e.currency)}
                  onRemove={() => actions.onRemoveEvent(e)}
                  removeLabel={`${describe(e)} 삭제`}
                  readOnly={actions.readOnly}
                />
              )}
              {actions.extras(e, unfolded)}
            </Fragment>
          ))}
        </>
      )}
      {open && !actions.readOnly && (
        <View style={[styles.panel, { borderColor: theme.muted }]}>
          <View style={styles.chips}>
            <Chip label={plan.done ? '예정으로 바꾸기' : '완료로 표시'} selected={false} onPress={() => actions.onToggleDone(plan)} />
            {linkable && (
              <Chip
                label="여기서 기록하기"
                selected
                onPress={() => {
                  setOpen(false);
                  actions.onRecord(plan);
                }}
              />
            )}
            {linkable && <Chip label="영수증 찍어 기록" selected={false} onPress={() => actions.onCapture(plan)} />}
          </View>
          {free.length > 0 && (
            <>
              <Ink muted style={receipt.center}>기존 지출 연결</Ink>
              <View style={styles.chips}>
                {free.map((e) => (
                  <Chip
                    key={e.id}
                    label={`${e.memo || '지출'} ${formatMoney(e.amount, e.currency)}`}
                    selected={false}
                    onPress={() => e.id && actions.onLink(e.id, plan.id)}
                  />
                ))}
              </View>
            </>
          )}
          <View style={styles.chips}>
            {linked.map((e) => (
              <Chip key={e.id} label={`${e.memo || '지출'} 연결 해제`} selected={false} onPress={() => e.id && actions.onLink(e.id, undefined)} />
            ))}
            {one && <Chip label="연결한 지출 삭제" selected={false} onPress={() => actions.onRemoveEvent(one)} />}
            <Chip label="일정 삭제" selected={false} onPress={() => actions.onRemovePlan(plan)} />
          </View>
        </View>
      )}
    </>
  );
}

/** 하루의 일정과 기록. 사진을 줄 사이에 끼울 수 있게 감싸지 않고 늘어놓는다. */
export function timelineRows(items: readonly Item[], actions: TimelineActions): ReactNode {
  return items.map((item) =>
    item.kind === 'plan' ? (
      <PlanRow key={item.plan.id} plan={item.plan} linked={item.linked} actions={actions} linkable />
    ) : (
      <EventRow key={item.event.id} event={item.event} actions={actions} />
    ),
  );
}

const styles = StyleSheet.create({
  // × 자리는 종이 여백으로 빼서 금액의 오른쪽 끝을 합계 줄과 맞춘다.
  line: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginRight: -18 },
  time: { width: 44 },
  name: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
  tag: { fontSize: 11, fontFamily: receipt.text.fontFamily },
  sub: { marginLeft: 52 },
  remove: { width: 10 },
  invisible: { opacity: 0 },
  panel: { borderWidth: 1, borderStyle: 'dashed', padding: 8, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
});
