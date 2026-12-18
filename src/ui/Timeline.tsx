import { useSyncExternalStore, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

/** 한 번에 한 줄만 메뉴를 펼친다. 다른 곳을 누르면 닫힌다. */
let openId: string | null = null;
const listeners = new Set<() => void>();
const setOpenId = (id: string | null) => {
  if (openId === id) return;
  openId = id;
  listeners.forEach((l) => l());
};
/** 펼친 줄 메뉴를 닫는다. */
export const closeOpenRow = () => setOpenId(null);
function useOpenRow(id: string): [boolean, () => void, () => void] {
  const open = useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => openId === id,
  );
  return [open, () => setOpenId(openId === id ? null : id), () => setOpenId(null)];
}
/** 줄과 메뉴를 누를 때는 바깥을 눌러 닫는 동작이 일어나지 않게 한다. */
const stopOutsidePress = (event: { stopPropagation: () => void }) => event.stopPropagation();
const keepOpen = Platform.OS === 'web'
  ? { onPointerDown: stopOutsidePress }
  : { onTouchStart: stopOutsidePress };

import { canBill } from '../domain/billed.ts';
import { formatMoney } from '../domain/countries.ts';
import { formatRate, rateUnit } from '../domain/rate.ts';
import type { Plan } from '../domain/plan.ts';
import type { Item } from '../domain/roll.ts';
import { myShareOf } from '../domain/split.ts';
import { isPrepaid } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { BillRow } from './BillRow.tsx';
import { Chip } from './Chip.tsx';
import { describe, Ink, styles as receipt, useMoneyText } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

/** 날짜를 뺀 기록 이름 */
const titleOf = (event: WalletEvent) => describe(event).slice(event.date.length + 1);

/** 환전 줄은 이름만 두고, 이름 밑 한 줄에 낸 돈은 왼쪽, 적용 환율은 오른쪽에 둔다. */
const exchangeName = (event: WalletEvent) => (event.kind === 'exchange' ? '환전' : '재환전');
/** 입력 칸과 같은 단위로 적는다. 엔이면 `환율 ¥100 = ₩930`. */
const exchangeRate = (event: Extract<WalletEvent, { kind: 'exchange' | 'reexchange' }>) =>
  `환율 ${formatRate((event.krw * rateUnit(event.currency)) / event.amount, event.currency)}`;

const exchangePaid = (event: Extract<WalletEvent, { kind: 'exchange' | 'reexchange' }>) =>
  `${event.kind === 'exchange' ? '낸 돈' : '받은 돈'} ${formatMoney(event.krw, 'KRW')}`;

export type TimelineActions = {
  readOnly: boolean;
  locked?: boolean;
  /** '약 ○원' */
  about: (event: WalletEvent) => string | null;
  /** 나눠 낸 지출이면 누가 내고 누구와 나눴는지 */
  splitNote: (event: WalletEvent) => string | null;
  receiptCut: (event: WalletEvent) => ReactNode;
  eventPhotos: (event: WalletEvent) => ReactNode;
  onRemoveEvent: (event: WalletEvent) => void;
  /** 카드 결제의 청구 원화를 적거나(won) 지운다(null). */
  onBill: (event: WalletEvent, won: number | null) => void;
  onToggleDone: (plan: Plan) => void;
  onRemovePlan: (plan: Plan) => void;
  /** 일정의 이름·시각을 고친다. */
  onEditPlan: (plan: Plan) => void;
  /** 기록의 이름·금액·시각을 고친다. */
  onEditEvent: (event: WalletEvent) => void;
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
    <View style={styles.line} {...keepOpen}>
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

const TIME_WIDTH = 44;
const COLUMN_GAP = 8;

export function EventRow({ event, actions, dated, timed }: {
  event: WalletEvent;
  actions: TimelineActions;
  dated?: boolean;
  /** 함께 보이는 줄 가운데 시각을 적은 것이 있으면 모두 시각 칸을 둬 이름을 맞춘다. */
  timed?: boolean;
}) {
  const theme = useTheme();
  const [open, toggle, close] = useOpenRow(`event:${event.id ?? describe(event)}`);
  // 사전 비용은 시각을 적지 않는다.
  const canTime = !isPrepaid(event);
  const receiptCut = actions.receiptCut(event);
  const about = receiptCut ? null : actions.about(event);
  const gacha = event.kind === 'spend' ? event.gacha : undefined;
  const rateLine = event.kind === 'exchange' || event.kind === 'reexchange';

  return (
    <>
      <View style={styles.record}>
        <Line
          // 시각을 아무도 적지 않았으면 칸을 없애 이름을 종이 왼쪽에 붙인다.
          time={timed ? (event.time ?? '') : undefined}
          // 사전비용 구역에는 여러 날의 기록이 모여 날짜를 함께 적는다.
          name={rateLine ? (dated ? `${event.date} ${exchangeName(event)}` : exchangeName(event)) : dated ? describe(event) : titleOf(event)}
          value={formatMoney(myShareOf(event), event.currency)}
          tag={event.kind === 'spend' && event.taxFree ? '면세' : undefined}
          // 이름을 누르면 이름·금액·시각을 고칠 수 있다.
          onPress={canTime ? toggle : undefined}
          label={`${describe(event)} 수정`}
          onRemove={() => actions.onRemoveEvent(event)}
          removeLabel={`${describe(event)} 삭제`}
          readOnly={actions.readOnly}
          locked={actions.locked}
        />
        {receiptCut}
      </View>
      {canTime && open && !actions.readOnly && (
        <View pointerEvents={actions.locked ? 'none' : 'auto'} aria-hidden={actions.locked} style={[styles.panel, { borderColor: theme.muted }]} {...keepOpen}>
          <View style={styles.chips}>
            <Chip
              label="수정"
              selected={false}
              onPress={() => { close(); actions.onEditEvent(event); }}
            />
          </View>
        </View>
      )}
      {gacha && (
        <View style={[styles.gachaLine, timed && styles.afterTime]}>
          <Ink muted style={[receipt.about, styles.gachaDetail]}>
            {/* 이름 줄보다 한 칸 들여 쓴다. 고정폭 글꼴이라 빈칸 하나가 정확히 한 칸이다. */}
            {` ${formatMoney(gacha.unitPrice, event.currency)} × ${gacha.count}회${gacha.result ? ` · ${gacha.result}` : ''}`}
          </Ink>
          <About text={about} />
        </View>
      )}
      {canBill(event) && !actions.readOnly
        ? <BillRow event={event} about={gacha ? null : about} locked={actions.locked} onBill={(won) => actions.onBill(event, won)} />
        : !gacha && (rateLine
          // 환전·준비한 현금의 적용 환율은 이름 바로 밑에 왼쪽으로 붙인다.
          ? <View style={[styles.gachaLine, timed && styles.afterTime]}><View style={styles.paidBox}>
            {/* 날짜가 이름 앞에 붙는 구역에서는 이름과 같은 글자로 날짜 폭만큼 투명하게 비워 `환전` 글자 시작선에 맞춘다. */}
            {dated && <Ink style={[receipt.text, styles.invisible]}>{`${event.date}\u00A0`}</Ink>}
            <Ink muted style={receipt.about}>{exchangePaid(event)}</Ink>
          </View>{!!about && <Ink muted style={[receipt.about, styles.rateText]}>{exchangeRate(event)}</Ink>}</View>
          : <About text={about} />)}
      <Shared text={actions.splitNote(event)} />
      {actions.eventPhotos(event)}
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
  const [open, toggle, close] = useOpenRow(`plan:${plan.id}`);

  return (
    <>
      <Line
        time={timed || plan.time ? (plan.time ?? '') : undefined}
        name={date ? `${date} ${plan.title}` : plan.title}
        tag={plan.done ? '완료' : '예정'}
        onPress={toggle}
        label={`일정 ${plan.title}`}
        readOnly={actions.readOnly}
        locked={actions.locked}
      />
      {open && !actions.readOnly && (
        <View pointerEvents={actions.locked ? 'none' : 'auto'} aria-hidden={actions.locked} style={[styles.panel, { borderColor: theme.muted }]} {...keepOpen}>
          {/* 세 단추를 한 줄에 둔다. 글자는 짧게, 화면 읽기에는 원래 이름을 읽어 준다. */}
          <View style={[styles.chips, styles.oneLine]}>
            <Chip label={plan.done ? '예정으로' : '완료'} accessibilityLabel={plan.done ? '예정으로 바꾸기' : '완료로 표시'} selected={false} onPress={() => actions.onToggleDone(plan)} />
            <Chip label="수정" selected={false} onPress={() => { close(); actions.onEditPlan(plan); }} />
            <Chip label="삭제" accessibilityLabel="일정 삭제" selected={false} onPress={() => actions.onRemovePlan(plan)} />
          </View>
        </View>
      )}
    </>
  );
}

/**
 * 종이 왼쪽 여백에서 일정끼리 점을 찍고 점선으로 잇는다. 첫 일정부터 마지막 일정까지 선이 지나간다.
 * 점은 속이 빈 동그라미이고, 완료한 일정은 속을 채운다.
 */
export function ScheduleGutter({ dot, done, above, below, gap = 12 }: {
  dot: boolean; done: boolean; above: boolean; below: boolean; gap?: number;
}) {
  const theme = useTheme();
  // 점과 선의 가운데가 같은 화면 픽셀에 오도록 점은 짝수, 선은 짝수 두께로 한다.
  const DOT = 10;
  const CENTER = 9;
  const LINE = 2;
  return (
    <View pointerEvents="none" style={styles.gutter}>
      {(above || below) && (
        // 점선으로 그린 상자의 가운데만 잘라 보여 주고, 기록 사이 틈도 이어 준다.
        <View
          style={{
            position: 'absolute', overflow: 'hidden', left: (DOT - LINE) / 2, width: LINE,
            top: above ? -gap : CENTER + DOT / 2,
            ...(below ? { bottom: -gap } : { height: CENTER - DOT / 2 + gap }),
          }}
        >
          <View style={{ position: 'absolute', top: -4, bottom: -4, left: 0, width: 6, borderWidth: LINE, borderStyle: 'dashed', borderColor: theme.accent }} />
        </View>
      )}
      {dot && (
        <View
          style={{
            position: 'absolute', top: CENTER - DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2,
            borderWidth: 2, borderColor: theme.accent, backgroundColor: done ? theme.accent : theme.paper,
          }}
        />
      )}
    </View>
  );
}
/** 하루의 일정과 기록. 줄마다 왼쪽 여백에 일정 점과 선을 그리려고 한 줄씩 감싼다. */
export function StoreNameRow({ event, timed, piece }: { event: WalletEvent; timed: boolean; piece?: ReactNode }) {
  const money = useMoneyText();
  // 이름을 안 적었어도 오려 둔 상호 조각이 있으면 보인다.
  const name = event.kind === 'spend' ? event.memo?.trim() || (piece ? '영수증' : '') : '';
  return name && event.kind === 'spend'
    ? (
      <View style={styles.storeRow}>
        {/* 금액은 내 몫 기준이고, 공유에서 금액 숨기기를 켜면 가려진다. */}
        <Line name={name} tag={event.taxFree ? '면세' : undefined} time={timed ? event.time ?? '' : undefined} value={String(money(formatMoney(myShareOf(event), event.currency)))} readOnly />
        {piece}
      </View>
    )
    : null;
}

export function timelineRows(items: readonly Item[], actions: TimelineActions, renderEvent?: (event: WalletEvent, timed: boolean) => ReactNode): ReactNode {
  const timed = items.some((item) => !!(item.kind === 'plan' ? item.plan.time : item.event.time));
  const planAt = items.map((item, i) => (item.kind === 'plan' ? i : -1)).filter((i) => i >= 0);
  const first = planAt[0] ?? -1;
  const last = planAt[planAt.length - 1] ?? -1;
  return items.map((item, i) => {
    const plan = item.kind === 'plan';
    // 일정이 둘 이상일 때만 이어 그린다. 하나뿐이면 점만 찍는다.
    const linked = planAt.length > 1;
    const above = linked && i > first && i <= last;
    const below = linked && i >= first && i < last;
    const gutter = <ScheduleGutter dot={plan} done={plan && !!item.plan.done} above={above} below={below} />;
    const rowStyle = [styles.row, i > 0 && styles.betweenRows];
    return plan ? (
      <View key={item.plan.id} style={rowStyle}>
        {gutter}
        <PlanRow plan={item.plan} actions={actions} timed={timed} />
      </View>
    ) : (
      <View key={item.event.id} style={rowStyle}>
        {gutter}
        {renderEvent ? renderEvent(item.event, timed) : <EventRow event={item.event} actions={actions} timed={timed} />}
      </View>
    );
  });
}
const styles = StyleSheet.create({
  storeRow: { flex: 1, minWidth: 0, gap: 2 },
  row: { gap: space.md },
  // 상위 구역의 간격(8)에 더해 기록 사이만 12로 띄운다.
  betweenRows: { marginTop: space.xs },
  record: { gap: space.xs },
  gutter: { position: 'absolute', left: -18, top: 0, bottom: 0, width: 10 },
  // × 자리는 종이 여백으로 빼서 금액의 오른쪽 끝을 합계 줄과 맞춘다.
  line: { flexDirection: 'row', gap: COLUMN_GAP, alignItems: 'flex-start', marginRight: -18 },
  time: { width: TIME_WIDTH },
  gachaLine: { flexDirection: 'row', alignItems: 'flex-start', gap: COLUMN_GAP },
  paidBox: { flexShrink: 0, flexDirection: 'row', alignItems: 'baseline' },
  rateText: { flex: 1, minWidth: 0, textAlign: 'right' },
  gachaDetail: { flex: 1, minWidth: 0, textAlign: 'left' },
  afterTime: { marginLeft: TIME_WIDTH + COLUMN_GAP },
  name: { flex: 1, minWidth: 0 },
  tag: { fontSize: fontSize.small, fontFamily: receipt.text.fontFamily },
  shared: { marginLeft: space.md },
  remove: { width: 10 },
  invisible: { opacity: 0 },
  panel: { borderWidth: 1, borderStyle: 'dashed', padding: space.md, gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  oneLine: { flexWrap: 'nowrap' },
});
