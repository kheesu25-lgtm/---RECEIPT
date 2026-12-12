import type { ReactNode } from 'react';

import { totalNote, wonOf } from '../domain/billed.ts';
import { formatMoney } from '../domain/countries.ts';
import {
  cashOutOf, dailyAllowance, daySummary, isPrepaid, selectionLabel, settle, shortDay, spentOf, type Selection, type Trip,
} from '../domain/trip.ts';
import { sortPlans, type Plan } from '../domain/plan.ts';
import { dayItems, exportItems, type Item } from '../domain/roll.ts';
import type { WalletEvent, WalletState } from '../domain/types.ts';
import { broughtKrw, broughtSplit, rateNote } from '../domain/rate.ts';
import { myShareOf } from '../domain/split.ts';
import { runWallet } from '../domain/wallet.ts';
import { Amount, describe, Heading, Ink, Row, Rule, styles, UsageBar } from './Receipt.tsx';

// 지출과 남은 돈은 엔화로 표기·합산한다. 원화는 환전 기록, '약 얼마' 참고 표시, 원화로 낸 사전 비용에만 쓴다.
const CURRENCY = 'JPY';
const yen = (value: number) => formatMoney(value, CURRENCY);
const won = (value: number) => formatMoney(value, 'KRW');

export type PageData = {
  page: string;
  events: readonly WalletEvent[];
  days: readonly string[];
  trip: Trip;
  /** 날짜별로 직접 적은 일자 표기 */
  dayNames: Readonly<Record<string, string>>;
  today: string;
  separateCard: boolean;
  /** 지금까지 정산에서 고른 항목 */
  selection: Selection;
  plans: readonly Plan[];
  /** 아직 예정인 일정도 보일지. 내보낼 때만 끌 수 있다. */
  withPending: boolean;
};

/** 그 구역에 나오는 일정. 일차는 그날, 사전비용은 일차에 들지 않는 날의 일정이다. */
export function pagePlans({ page, plans, days }: PageData): Plan[] {
  if (page === 'pre') return sortPlans(plans.filter((p) => !days.includes(p.date)));
  return page.startsWith('day:') ? sortPlans(plans.filter((p) => p.date === page.slice(4))) : [];
}

const isCard = (e: WalletEvent) => e.kind === 'spend' && e.method === 'card';

/** 하루 영수증에 시각 순서로 나오는 줄과, 따로 보는 카드 결제 */
export function dayRows({ page, events, plans, separateCard, withPending }: PageData) {
  if (!page.startsWith('day:')) return { items: [] as Item[], cards: [] as WalletEvent[] };
  const dailyEvents = events.filter((event) => event.kind !== 'openingCash');
  const all = exportItems(dayItems(dailyEvents, plans, page.slice(4), CURRENCY), withPending);
  const apart = (item: Item) => separateCard && item.kind === 'event' && isCard(item.event);
  return {
    items: all.filter((item) => !apart(item)),
    cards: all.flatMap((item) => (item.kind === 'event' && apart(item) ? [item.event] : [])),
  };
}

/** 페이지에 나열하는 기록. 사진은 이 기록들 사이에 끼울 수 있다. */
export function pageLists(data: PageData): { first: WalletEvent[]; second: WalletEvent[] } {
  const { page, events, days } = data;
  if (page === 'pre') {
    return {
      first: events.filter(isPrepaid),
      // 출발 전에 한 환전처럼 일차에 들지 않는 기록. 준비한 현금은 날짜가 여행 첫날이어도 여기에 보인다.
      second: events.filter((e) => !isPrepaid(e) && e.currency === CURRENCY && (!days.includes(e.date) || e.kind === 'openingCash')),
    };
  }
  const { items, cards } = dayRows(data);
  return { first: items.flatMap((item) => (item.kind === 'event' ? [item.event] : [])), second: cards };
}

type BodyProps = PageData & {
  settlement?: boolean;
  entries: (list: readonly WalletEvent[]) => ReactNode;
  photosAt: (anchor: string) => ReactNode;
  schedule: (list: readonly Plan[]) => ReactNode;
  timeline: (items: readonly Item[]) => ReactNode;
};

export function PageBody(props: BodyProps) {
  const { page, events, days, dayNames, today, selection, entries, photosAt, schedule, timeline } = props;
  const plans = pagePlans(props).filter((p) => props.withPending || p.done);
  const { first, second } = pageLists(props);
  /** spends는 금액에 든 지출이다. 청구 원화를 적은 카드 결제는 그 금액으로 더한다. 현금 잔액에는 주지 않는다. */
  const out = (value: number) => (value === 0 ? yen(0) : `− ${yen(value)}`);
  const money = (label: string, value: number, bold?: boolean, spends?: readonly WalletEvent[], minus?: boolean) => (
    <Amount label={label} value={minus ? out(value) : yen(value)} about={totalNote(events, CURRENCY, value, spends)} bold={bold} />
  );
  const spendsOn = (list: readonly string[]) => events.filter((e) => !isPrepaid(e) && e.kind === 'spend' && list.includes(e.date));
  const allSpends = events.filter((e) => e.kind === 'spend');
  /** 그날까지 준비한 현금. 원화나 환율을 모두 적었으면 원화 합계를 함께 보인다. */
  const brought = (value: number, until?: string) => {
    const krw = broughtKrw(until ? events.filter((e) => e.date <= until) : events, CURRENCY);
    // 여행 중에 더 환전한 돈이 있으면 출발 전에 준비한 돈과 나눠 보인다.
    const { before, during } = broughtSplit(events, CURRENCY, days[0] ?? '', until);
    return (
      <>
        {during > 0 && <Row small label="출발 전 준비한 현금" value={yen(before)} />}
        {during > 0 && <Row small label="여행 중 환전" value={yen(during)} />}
        <Amount label="준비한 현금 합계" value={yen(value)} about={krw === null ? null : `원화 ${won(krw)}`} />
      </>
    );
  };
  /** 친구와 현금이 오간 만큼. 남은 돈이 지출 합계와 어긋나는 까닭을 보인다. */
  const friendCash = (w?: WalletState) => (
    <>
      {!!w?.lentCash && <Row label="친구 몫 대신 낸 현금" value={yen(w.lentCash)} />}
      {!!w?.borrowedCash && <Row label="친구가 내 준 현금" value={yen(w.borrowedCash)} />}
    </>
  );
  const prepaid = [...runWallet(events.filter(isPrepaid))].filter(([, w]) => w.prepaidSpent !== 0);
  const prepaidRows = (bold?: boolean) =>
    prepaid.map(([currency, w]) => (
      <Row key={currency} label={`사전비용 (${currency})`} value={formatMoney(w.prepaidSpent, currency)} bold={bold} />
    ));
  const dayTable = (list: readonly string[]) =>
    list.map((date) => {
      const { today: day } = daySummary(events, CURRENCY, date);
      return <Row key={date} label={shortDay(dayNames, days, date)} value={yen(spentOf(day))} />;
    });

  if (page === 'pre') {
    const before = runWallet(second).get(CURRENCY);
    return (
      <>
        <Heading>항공·숙소·티켓</Heading>
        {first.length === 0 && <Ink style={styles.center}>아직 사전비용이 없습니다</Ink>}
        {entries(first)}
        {photosAt('records')}
        {second.length > 0 && (
          <>
            <Rule />
            <Heading>출발 전 환전·지출</Heading>
            {entries(second)}
          </>
        )}
        <Rule />
        {props.settlement ? (
          <>
            <Row label="원화 소계" value={won(prepaid.find(([code]) => code === 'KRW')?.[1].prepaidSpent ?? 0)} bold />
            <Row label="엔화 소계" value={yen(prepaid.find(([code]) => code === CURRENCY)?.[1].prepaidSpent ?? 0)} bold />
          </>
        ) : prepaidRows(true)}
        {!!before && (() => {
          // 환전·준비한 현금에 원화를 적었으면 그 합계를 그대로 보인다(어림값을 쓰면 낸 돈과 어긋난다).
          const krw = broughtKrw(second, CURRENCY);
          return krw === null
            ? money('출발 전에 준비한 엔화', before.brought)
            : <Amount label="출발 전에 준비한 엔화" value={yen(before.brought)} about={`원화 ${won(krw)}`} />;
        })()}
        {!!before && spentOf(before) !== 0 && money('출발 전 지출', spentOf(before), false, second)}
        {plans.length > 0 && (
          <>
            <Rule />
            <Heading>출발 전 일정</Heading>
            {schedule(plans)}
          </>
        )}
        {photosAt('totals')}
      </>
    );
  }

  if (page.startsWith('day:')) {
    const date = page.slice(4);
    const { today: day, upTo } = daySummary(events, CURRENCY, date);
    const daysLeft = days.filter((d) => d > date).length;
    const allowance = dailyAllowance(upTo.balance, daysLeft);
    const { items, cards } = dayRows(props);
    return (
      <>
        {items.length === 0 && cards.length === 0 && <Ink style={styles.center}>아직 기록이 없습니다</Ink>}
        {timeline(items)}
        {photosAt('records')}
        {cards.length > 0 && (
          <>
            <Rule />
            <Heading>카드 결제 ({cards.length}건)</Heading>
            {entries(cards)}
          </>
        )}
        <Rule />
        <Row label="현금" value={out(day.cashSpent)} />
        <Row label="카드" value={out(day.cardSpent)} />
        <Rule />
        {money('하루 소계', spentOf(day), true, spendsOn([date]), true)}
        <Row label="누적 지출" value={out(spentOf(upTo))} />
        {/* 지출과 보유 현금 줄은 구분선으로 띄운다. */}
        <Rule />
        {brought(upTo.brought, date)}
        {friendCash(upTo)}
        <Row label="지출 현금" value={out(cashOutOf(upTo))} />
        {money('남은 현금', upTo.balance, true)}
        {upTo.brought > 0 && (
          <>
            <Row label="현금 사용률" value={`${Math.round((cashOutOf(upTo) / upTo.brought) * 100)}%`} />
            <UsageBar ratio={cashOutOf(upTo) / upTo.brought} />
          </>
        )}
        {allowance !== null && <Row label={`남은 ${daysLeft}일, 하루에`} value={yen(allowance)} />}
        {upTo.balance < 0 && <Heading>현금이 부족합니다. 환전 기록을 확인하세요.</Heading>}
        {photosAt('totals')}
      </>
    );
  }

  /** 엔화 합계와 원화 사전비용, 둘을 원화로 합친 참고 금액 */
  const sumRows = (spent: number, paid: readonly (readonly [string, number])[], yenLabel: string, spends: readonly WalletEvent[]) => {
    const prepaidYen = paid.find(([c]) => c === CURRENCY)?.[1] ?? 0;
    const prepaidWon = paid.find(([c]) => c === 'KRW')?.[1] ?? 0;
    const total = spent + prepaidYen;
    const converted = total === 0 ? { won: 0, exact: true } : wonOf(events, CURRENCY, total, spends);
    if (props.settlement) {
      if (converted !== null) {
        return <Row label={converted.exchangeBased ? '원화 합계 (환전 기준)' : converted.exact ? '원화 합계' : '원화 환산 합계'}
          value={`${converted.exact || converted.exchangeBased ? '' : '약 '}${won(converted.won + prepaidWon)}`} bold />;
      }
      return <Row label="합계" value={prepaidWon === 0 ? yen(total) : `${yen(total)} + ${won(prepaidWon)}`} bold />;
    }
    return (
      <>
        <Row label={yenLabel} value={yen(spent + prepaidYen)} bold />
        {prepaidWon !== 0 && <Row label="원화 사전비용" value={won(prepaidWon)} bold />}
        {converted !== null && <Row label={converted.exchangeBased ? '원화로 모두 (환전 기준)' : converted.exact ? '원화로 모두' : '원화로 모두 약'}
          value={won(converted.won + prepaidWon)} bold />}
        {converted === null && <Ink muted style={styles.center}>{'환전이나 환율을 기록하면\n원화 합계를 보여줍니다.'}</Ink>}
      </>
    );
  };

  if (page === 'now') {
    const picked = days.filter((d) => selection.days.includes(d));
    const result = settle(events, CURRENCY, selection);
    // 남은 현금은 고른 항목과 상관없이 실제로 지금 가진 돈이다.
    const asOf = [today, ...picked].sort().at(-1)!;
    const { upTo } = daySummary(events, CURRENCY, asOf);
    // 오늘 쓸 돈까지 나눠야 하므로 오늘을 남은 날에 넣는다.
    const daysLeft = days.filter((d) => d >= asOf).length;
    const allowance = dailyAllowance(upTo.balance, daysLeft);
    const label = selectionLabel(days, selection);
    return (
      <>
        <Ink style={styles.center}>{label || '정산할 항목을 고르세요'}</Ink>
        {picked.length > 0 && (
          <>
            <Rule />
            <Heading>날짜별 지출</Heading>
            {dayTable(picked)}
            {money('일차 지출 합계', result.spent, true, spendsOn(picked), true)}
            <Row label="그중 현금" value={out(result.cash)} />
            <Row label="그중 카드" value={out(result.card)} />
            <Row label="하루 평균 지출" value={yen(Math.round(result.spent / picked.length))} />
          </>
        )}
        {photosAt('records')}
        {selection.prepaid && (
          <>
            <Rule />
            <Heading>사전비용</Heading>
            {result.prepaid.length === 0 && <Ink style={styles.center}>아직 사전비용이 없습니다</Ink>}
            {events.filter((e) => isPrepaid(e) && myShareOf(e) !== 0).map((e, i) => (
              <Row key={e.id ?? i} label={describe(e)} value={formatMoney(myShareOf(e), e.currency)} />
            ))}
          </>
        )}
        {!!label && (
          <>
            <Rule />
            <Heading>선택한 항목 합계</Heading>
            {sumRows(result.spent, result.prepaid, '엔화', [...spendsOn(picked), ...(selection.prepaid ? events.filter(isPrepaid) : [])])}
          </>
        )}
        <Rule />
        <Heading>지금 지갑</Heading>
        {brought(upTo.brought, asOf)}
        {friendCash(upTo)}
        <Row label="지출 현금" value={out(cashOutOf(upTo))} />
        {money('남은 현금', upTo.balance, true)}
        {allowance !== null && <Row label={`남은 ${daysLeft}일, 하루에`} value={yen(allowance)} />}
        {photosAt('totals')}
      </>
    );
  }

  const wallet = runWallet(events).get(CURRENCY);
  const spent = wallet ? spentOf(wallet) : 0;
  const exchanges = events.filter((e) => e.kind === 'exchange' || e.kind === 'reexchange');
  const totalRows = (
    <>
      <Heading>총 여행 경비</Heading>
      {sumRows(spent, prepaid.map(([c, w]) => [c, w.prepaidSpent] as const), '엔화 (사전비용 포함)', allSpends)}
      {/* 공유 영수증은 맨 아래 총 여행 경비가 마지막 요약이라 남은 현금도 여기에 적는다. 총 정산 화면은 아래 줄에 이미 있다. */}
      {!props.settlement && <Row label="남은 현금" value={yen(wallet?.balance ?? 0)} bold />}
    </>
  );
  return (
    <>
      {props.settlement ? totalRows : (
        <>
          <Heading>날짜별 지출</Heading>
          {dayTable(days)}
        </>
      )}
      <Rule />
      {money('여행 중 지출', spent, true, allSpends.filter((e) => !isPrepaid(e)), true)}
      <Row label="그중 현금" value={out(wallet?.cashSpent ?? 0)} />
      <Row label="그중 카드" value={out(wallet?.cardSpent ?? 0)} />
      {!props.settlement && prepaidRows()}
      <Rule />
      {brought(wallet?.brought ?? 0)}
      {friendCash(wallet)}
      <Row label="지출 현금" value={out(wallet ? cashOutOf(wallet) : 0)} />
      <Row label="남은 현금" value={yen(wallet?.balance ?? 0)} />
      {photosAt('records')}
      {exchanges.length > 0 && (
        <>
          <Rule />
          <Heading>환전 기록</Heading>
          {exchanges.map((e, i) => (
            <Amount
              key={e.id ?? i}
              label={`${e.date.slice(5)} ${e.kind === 'exchange' ? '환전' : '재환전'} ${won(e.krw)}`}
              value={yen(e.amount)}
              about={rateNote(e)}
            />
          ))}
        </>
      )}
      {!props.settlement && <><Rule />{totalRows}</>}
      {photosAt('totals')}
    </>
  );
}
