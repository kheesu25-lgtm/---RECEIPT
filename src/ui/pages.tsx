import type { ReactNode } from 'react';

import { approxKrw } from '../domain/approx.ts';
import { formatMoney } from '../domain/countries.ts';
import {
  dailyAllowance, daySummary, isPrepaid, selectionLabel, settle, spentOf, type Selection, type Trip,
} from '../domain/trip.ts';
import { sortPlans, type Plan } from '../domain/plan.ts';
import type { WalletEvent } from '../domain/types.ts';
import { runWallet } from '../domain/wallet.ts';
import { Amount, describe, Heading, Ink, Row, Rule, styles } from './Receipt.tsx';

// 지출과 남은 돈은 엔화로 표기·합산한다. 원화는 환전 기록, '약 얼마' 참고 표시, 원화로 낸 사전 비용에만 쓴다.
const CURRENCY = 'JPY';
const yen = (value: number) => formatMoney(value, CURRENCY);
const won = (value: number) => formatMoney(value, 'KRW');

export type PageData = {
  page: string;
  events: readonly WalletEvent[];
  days: readonly string[];
  trip: Trip;
  today: string;
  separateCard: boolean;
  /** 지금까지 정산에서 고른 항목 */
  selection: Selection;
  plans: readonly Plan[];
};

/** 그 페이지에 나오는 일정. 일차 페이지는 그날, 사전비용은 일차에 들지 않는 날의 일정이다. */
export function pagePlans({ page, plans, days }: PageData): Plan[] {
  if (page === 'pre') return sortPlans(plans.filter((p) => !days.includes(p.date)));
  return page.startsWith('day:') ? sortPlans(plans.filter((p) => p.date === page.slice(4))) : [];
}

/** 페이지에 나열하는 기록. 사진은 이 기록들 사이에 끼울 수 있다. */
export function pageLists({ page, events, days, separateCard }: PageData) {
  if (page === 'pre') {
    return {
      first: events.filter(isPrepaid),
      // 출발 전에 한 환전처럼 일차에 들지 않는 기록
      second: events.filter((e) => !isPrepaid(e) && e.currency === CURRENCY && !days.includes(e.date)),
    };
  }
  if (!page.startsWith('day:')) return { first: [], second: [] };
  const date = page.slice(4);
  const list = events.filter((e) => !isPrepaid(e) && e.currency === CURRENCY && e.date === date);
  const isCard = (e: WalletEvent) => e.kind === 'spend' && e.method === 'card';
  return separateCard
    ? { first: list.filter((e) => !isCard(e)), second: list.filter(isCard) }
    : { first: list, second: [] };
}

export function pageName(page: string, days: readonly string[]): string {
  if (page === 'pre') return '사전비용';
  if (page === 'now') return '지금까지 정산';
  if (page === 'total') return '총 여행 경비';
  return `${days.indexOf(page.slice(4)) + 1}일차`;
}

type BodyProps = PageData & {
  entries: (list: readonly WalletEvent[]) => ReactNode;
  photosAt: (anchor: string) => ReactNode;
  schedule: (list: readonly Plan[]) => ReactNode;
};

export function PageBody(props: BodyProps) {
  const { page, events, days, trip, today, separateCard, selection, entries, photosAt, schedule } = props;
  const plans = pagePlans(props);
  const { first, second } = pageLists(props);
  const krwOf = (value: number) => approxKrw(events, CURRENCY, value);
  const about = (value: number) => {
    const krw = value === 0 ? null : krwOf(value);
    return krw === null ? null : `약 ${won(krw)}`;
  };
  const money = (label: string, value: number, bold?: boolean) => (
    <Amount label={label} value={yen(value)} about={about(value)} bold={bold} />
  );
  const prepaid = [...runWallet(events.filter(isPrepaid))].filter(([, w]) => w.prepaidSpent !== 0);
  const prepaidRows = (bold?: boolean) =>
    prepaid.map(([currency, w]) => (
      <Row key={currency} label={`사전비용 (${currency})`} value={formatMoney(w.prepaidSpent, currency)} bold={bold} />
    ));
  const dayTable = (list: readonly string[]) =>
    list.map((date) => {
      const { today: day } = daySummary(events, CURRENCY, date);
      return <Row key={date} label={`${days.indexOf(date) + 1}일차 ${date.slice(5)}`} value={yen(spentOf(day))} />;
    });

  if (page === 'pre') {
    const before = runWallet(second).get(CURRENCY);
    return (
      <>
        <Heading>비행기·숙소</Heading>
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
        {prepaidRows(true)}
        {!!before && money('출발 전에 준비한 엔화', before.brought)}
        {!!before && spentOf(before) !== 0 && money('출발 전 지출', spentOf(before))}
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
    return (
      <>
        {money('오늘 총지출', spentOf(day), true)}
        <Row label="그중 현금" value={yen(day.cashSpent)} />
        <Row label="그중 카드" value={yen(day.cardSpent)} />
        <Row label="누적 총지출" value={yen(spentOf(upTo))} />
        <Row label="가져간 경비" value={yen(upTo.brought)} />
        {money('남은 돈 (현금)', upTo.balance, true)}
        {upTo.brought > 0 && <Row label="현금 사용률" value={`${Math.round((upTo.cashSpent / upTo.brought) * 100)}%`} />}
        {allowance !== null && <Row label={`남은 ${daysLeft}일, 하루에`} value={yen(allowance)} />}
        {upTo.balance < 0 && <Heading>현금이 부족합니다. 환전 기록을 확인하세요</Heading>}
        {plans.length > 0 && (
          <>
            <Rule />
            <Heading>오늘의 일정</Heading>
            {schedule(plans)}
          </>
        )}
        <Rule />
        {first.length === 0 && second.length === 0 && <Ink style={styles.center}>아직 기록이 없습니다</Ink>}
        {entries(first)}
        {photosAt('records')}
        {separateCard && second.length > 0 && (
          <>
            <Rule />
            <Heading>카드 결제 ({second.length}건)</Heading>
            {entries(second)}
            {money('카드 결제 합계', day.cardSpent, true)}
          </>
        )}
        {photosAt('totals')}
      </>
    );
  }

  /** 엔화 합계와 원화 사전비용, 둘을 원화로 합친 참고 금액 */
  const sumRows = (spent: number, paid: readonly (readonly [string, number])[], yenLabel: string) => {
    const prepaidYen = paid.find(([c]) => c === CURRENCY)?.[1] ?? 0;
    const prepaidWon = paid.find(([c]) => c === 'KRW')?.[1] ?? 0;
    const converted = spent + prepaidYen === 0 ? 0 : krwOf(spent + prepaidYen);
    return (
      <>
        <Row label={yenLabel} value={yen(spent + prepaidYen)} bold />
        {prepaidWon !== 0 && <Row label="원화 사전비용" value={won(prepaidWon)} bold />}
        {converted !== null && <Row label="원화로 모두 약" value={won(converted + prepaidWon)} bold />}
        {converted === null && <Ink muted style={styles.about}>환전을 기록하면 원화 합계를 보여줍니다</Ink>}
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
            {money('일차 지출 합계', result.spent, true)}
            <Row label="그중 현금" value={yen(result.cash)} />
            <Row label="그중 카드" value={yen(result.card)} />
            <Row label="하루 평균 지출" value={yen(Math.round(result.spent / picked.length))} />
          </>
        )}
        {photosAt('records')}
        {selection.prepaid && (
          <>
            <Rule />
            <Heading>사전비용</Heading>
            {result.prepaid.length === 0 && <Ink style={styles.center}>아직 사전비용이 없습니다</Ink>}
            {events.filter(isPrepaid).map((e, i) => (
              <Row key={e.id ?? i} label={describe(e)} value={formatMoney(e.amount, e.currency)} />
            ))}
          </>
        )}
        {!!label && (
          <>
            <Rule />
            <Heading>선택한 항목 합계</Heading>
            {sumRows(result.spent, result.prepaid, '엔화')}
          </>
        )}
        <Rule />
        <Heading>지금 지갑</Heading>
        <Row label="가져간 경비" value={yen(upTo.brought)} />
        {money('남은 돈 (현금)', upTo.balance, true)}
        {allowance !== null && <Row label={`남은 ${daysLeft}일, 하루에`} value={yen(allowance)} />}
        {photosAt('totals')}
      </>
    );
  }

  const ended = trip.endDate !== '' && today > trip.endDate;
  const wallet = runWallet(events).get(CURRENCY);
  const spent = wallet ? spentOf(wallet) : 0;
  const exchanges = events.filter((e) => e.kind === 'exchange' || e.kind === 'reexchange');
  return (
    <>
      {!ended && <Ink muted style={styles.center}>여행이 끝나기 전이라 금액이 바뀔 수 있습니다</Ink>}
      <Heading>날짜별 지출</Heading>
      {dayTable(days)}
      <Rule />
      {money('여행 중 지출', spent, true)}
      <Row label="그중 현금" value={yen(wallet?.cashSpent ?? 0)} />
      <Row label="그중 카드" value={yen(wallet?.cardSpent ?? 0)} />
      {prepaidRows()}
      <Row label="가져간 경비" value={yen(wallet?.brought ?? 0)} />
      <Row label="남은 돈 (현금)" value={yen(wallet?.balance ?? 0)} />
      {photosAt('records')}
      {exchanges.length > 0 && (
        <>
          <Rule />
          <Heading>환전 기록</Heading>
          {exchanges.map((e, i) => (
            <Row
              key={e.id ?? i}
              label={`${e.date.slice(5)} ${e.kind === 'exchange' ? '환전' : '재환전'} ${won(e.krw)}`}
              value={yen(e.amount)}
            />
          ))}
        </>
      )}
      <Rule />
      <Heading>총 여행 경비</Heading>
      {sumRows(spent, prepaid.map(([c, w]) => [c, w.prepaidSpent] as const), '엔화 (사전비용 포함)')}
      {photosAt('totals')}
    </>
  );
}
