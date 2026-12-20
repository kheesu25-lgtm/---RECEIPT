import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { countries, formatMoney, parseAmount, unitProblem, type Country } from '../domain/countries.ts';
import { parseTime, type Plan } from '../domain/plan.ts';
import { formatRate, parseRate, rateUnit, wonOf } from '../domain/rate.ts';
import { buildSplit, draftOf, type Member, type SplitDraft } from '../domain/split.ts';
import { completeDate, formatDateInput, isDate } from '../domain/trip.ts';
import type { PrepaidCategory, WalletEvent } from '../domain/types.ts';
import type { VisitPoint } from '../domain/visits.ts';
import { Chip, mono } from './Chip.tsx';
// 확장자를 빼야 웹에서 currentPoint.web.ts가 선택된다.
import { currentPoint } from './currentPoint';
import PointPicker from './PointPicker.tsx';
import { KaoInput } from './KaoInput.tsx';
import { SplitPicker } from './SplitPicker.tsx';
import { TopicChips } from './TopicChips.tsx';
import type { SpendTopic } from '../domain/topics.ts';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

export type Kind = 'spend' | 'prepaid' | 'openingCash' | 'exchange' | 'plan';

export const today = () => {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

type Props = {
  country: Country;
  defaultDate: string;
  /** 동선에 올릴 위치를 골랐으면 point로 함께 넘긴다. */
  onAdd: (event: WalletEvent, point?: VisitPoint) => void;
  /** 위치 고르기 지도가 처음 보여 줄 곳. 이 여행에서 이미 찍힌 위치. */
  mapStart?: VisitPoint;
  onAddPlan: (plan: Omit<Plan, 'id'>) => void;
  initialKind?: Kind;
  locked?: boolean;
  /** 있으면 지출을 적으면서 나눠 낼 수 있다. */
  members: readonly Member[];
  myName: string;
};

/** 영수증이 없어도 지출·사전비용(항공·숙소·티켓 등)·준비한 현금·환전·일정을 직접 적는다. */
export function EntryForm({ country, defaultDate, onAdd, onAddPlan, initialKind = 'spend', locked = false, members, myName, mapStart }: Props) {
  // null이면 나누지 않는 지출이다.
  const [sharing, setSharing] = useState<SplitDraft | null>(null);
  const [time, setTime] = useState('');
  const [kind, setKind] = useState<Kind>(initialKind);
  const [method, setMethod] = useState<'cash' | 'card'>(initialKind === 'prepaid' ? 'card' : 'cash');
  const [category, setCategory] = useState<PrepaidCategory>('flight');
  const [paidInKrw, setPaidInKrw] = useState(true);
  const [date, setDate] = useState(defaultDate);
  // 일차 페이지를 바꾸면 날짜도 그날로 바꾼다.
  useEffect(() => setDate(defaultDate), [defaultDate]);
  const [amount, setAmount] = useState('');
  const [krw, setKrw] = useState('');
  const [rate, setRate] = useState('');
  const [memo, setMemo] = useState('');
  const [topic, setTopic] = useState<SpendTopic>();
  const [taxFree, setTaxFree] = useState(false);
  const [error, setError] = useState('');
  // 입력을 고치면 이전에 저장하려다 생긴 오류 문구는 거둔다. 고쳤는데도 빨간 글씨가 남아 있지 않게 한다.
  useEffect(() => setError(''), [amount, krw, rate, date, time, memo]);
  const [point, setPoint] = useState<VisitPoint>();
  const [picking, setPicking] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState('');

  const theme = useTheme();
  const inputStyle = [styles.input, { color: theme.ink, borderColor: theme.muted }];

  // 국내 여행은 원화가 그 나라 통화라서 환전이 없다.
  const domestic = country.currency === 'KRW';
  const chosenKind = locked ? initialKind : kind;
  const activeKind: Kind = domestic && chosenKind === 'exchange' ? 'spend' : chosenKind;
  // 사전비용은 원화로 미리 결제하는 경우가 많아 결제 통화를 고를 수 있다.
  const currency = activeKind === 'prepaid' && paidInKrw ? 'KRW' : country.currency;
  const digits = countries.find((c) => c.currency === currency)?.digits;

  // 준비한 현금과 환전은 환율을 적으면 원화가 계산된다.
  const rated = !domestic && (activeKind === 'openingCash' || activeKind === 'exchange');
  const unit = formatMoney(rateUnit(country.currency), country.currency);
  const wonPreview = () => {
    const value = parseAmount(amount, country.currency);
    if (!rated || value === null || value < 0) return '';
    const paid = activeKind === 'exchange' && krw.trim() ? parseAmount(krw, 'KRW') : null;
    if (paid !== null && paid > 0) return `적용 환율 ${formatRate((paid * rateUnit(country.currency)) / value, country.currency)}`;
    const typed = parseRate(rate);
    return typed === null || (activeKind === 'exchange' && krw.trim()) ? '' : `원화 ${formatMoney(wonOf(value, typed, country.currency), 'KRW')}`;
  };
  const preview = wonPreview();
  const amountNote = activeKind === 'plan' ? null : unitProblem(amount, currency);
  const krwNote = activeKind === 'exchange' && krw.trim() ? unitProblem(krw, 'KRW') : null;

  const submitPlan = () => {
    const clock = parseTime(time);
    if (!isDate(completeDate(date))) return setError('달력에 있는 날짜를 2027-01-31 형식으로 입력하세요');
    if (clock === null) return setError('시각을 09:30 형식으로 입력하거나 비워 두세요');
    if (!memo.trim()) return setError('일정 내용을 입력하세요');
    onAddPlan({ date: completeDate(date), time: clock, title: memo.trim() });
    setTime('');
    setMemo('');
    setError('');
  };

  const submit = () => {
    if (activeKind === 'plan') return submitPlan();
    const value = parseAmount(amount, currency);
    if (value === null || ((activeKind === 'openingCash' || activeKind === 'exchange') && value < 0)) {
      setError(unitProblem(amount, currency) ?? (digits === 0 ? '금액을 정수로 입력하세요' : '금액을 소수 둘째 자리까지 입력하세요'));
      return;
    }
    if (!isDate(completeDate(date))) {
      setError('달력에 있는 날짜를 2027-01-31 형식으로 입력하세요');
      return;
    }
    const clock = activeKind === 'prepaid' ? '' : parseTime(time);
    if (clock === null) {
      setError('시각을 09:30 형식으로 입력하거나 비워 두세요');
      return;
    }
    const entry = { date: completeDate(date), currency, amount: value, ...(clock ? { time: clock } : {}) };

    const spending = activeKind === 'spend' || activeKind === 'prepaid';
    const built = spending && sharing ? buildSplit(sharing, value, currency) : {};
    if ('error' in built) {
      setError(built.error);
      return;
    }
    const shared = 'split' in built && built.split ? { split: built.split } : {};

    const typed = rated && rate.trim() ? parseRate(rate) : null;
    const badRate = '환율을 숫자로 입력하세요 (소수 넷째 자리까지)';

    if (activeKind === 'prepaid') {
      onAdd({ ...entry, kind: 'spend', method, prepaid: true, category, memo: memo.trim() || undefined, ...shared });
    } else if (activeKind === 'exchange') {
      // 낸 원화를 적었으면 수수료까지 든 그 값을 쓰고, 비웠으면 환율로 계산한다.
      if (krw.trim()) {
        const paid = parseAmount(krw, 'KRW');
        if (paid === null || paid < 0) return setError(unitProblem(krw, 'KRW') ?? '낸 원화를 정수로 입력하세요');
        onAdd({ ...entry, kind: 'exchange', krw: paid });
      } else {
        if (!rate.trim()) return setError('환율이나 낸 원화를 입력하세요');
        if (typed === null) return setError(badRate);
        const paid = wonOf(value, typed, currency);
        if (paid <= 0) return setError('계산한 원화가 0원입니다. 금액과 환율을 확인하세요');
        onAdd({ ...entry, kind: 'exchange', krw: paid, rate: typed });
      }
    } else if (activeKind === 'openingCash') {
      if (rated && rate.trim() && typed === null) return setError(badRate);
      onAdd({ ...entry, kind: 'openingCash', ...(typed ? { rate: typed } : {}) });
    } else {
      onAdd({ ...entry, kind: 'spend', method, memo: memo.trim() || undefined, ...(topic ? { topic } : {}), ...(taxFree ? { taxFree: true } : {}), ...shared }, point);
    }

    setTime('');
    setAmount('');
    setKrw('');
    setRate('');
    setMemo('');
    setTopic(undefined);
    setTaxFree(false);
    setSharing(null);
    setError('');
    setPoint(undefined);
    setPicking(false);
    setLocationNote('');
  };

  const locate = async () => {
    setLocating(true);
    setLocationNote('');
    const found = await currentPoint();
    setLocating(false);
    if (found) setPoint(found);
    else setLocationNote('지금 위치를 읽지 못했어요. 위치 권한을 확인하거나 지도에서 골라 주세요.');
  };
  const pick = async (latitude: number, longitude: number) => {
    setLocationNote('');
    setPoint({ latitude, longitude });
  };
  // 지도가 다시 만들어지지 않도록 처음 위치는 값이 같으면 그대로 둔다.
  const pickerStart = useMemo(() => mapStart, [mapStart?.latitude, mapStart?.longitude]);

  return (
    <View style={styles.form}>
      {!locked && initialKind !== 'plan' && !domestic && (
        <View style={styles.chips}>
          <Chip label="지출" selected={activeKind === 'spend'} onPress={() => setKind('spend')} />
          <Chip label="환전" selected={activeKind === 'exchange'} onPress={() => setKind('exchange')} />
        </View>
      )}
      {activeKind === 'prepaid' && (
        <>
          <View style={styles.chips}>
            <Chip label="비행기" selected={category === 'flight'} onPress={() => setCategory('flight')} />
            <Chip label="숙소" selected={category === 'lodging'} onPress={() => setCategory('lodging')} />
            <Chip label="티켓·입장권" selected={category === 'ticket'} onPress={() => setCategory('ticket')} />
            <Chip label="기타 예약" selected={category === 'other'} onPress={() => setCategory('other')} />
          </View>
          {!domestic && (
            <View style={styles.chips}>
              <Chip label="원화로 결제" selected={paidInKrw} onPress={() => setPaidInKrw(true)} />
              <Chip label={`${country.currency}로 결제`} selected={!paidInKrw} onPress={() => setPaidInKrw(false)} />
            </View>
          )}
        </>
      )}
      <TextInput style={inputStyle} value={date} onChangeText={(text) => setDate(formatDateInput(text))}
        accessibilityLabel="날짜" placeholder="날짜 (예: 20261206)" inputMode="numeric" />
      {activeKind !== 'prepaid' && (
        <TextInput
          style={inputStyle}
          value={time}
          onChangeText={setTime}
          accessibilityLabel="시각"
          placeholder="시각 (예: 09:30, 선택)"
          keyboardType="numbers-and-punctuation"
        />
      )}
      {activeKind === 'plan' ? (
        <KaoInput style={inputStyle} value={memo} onChangeText={setMemo} accessibilityLabel="일정 내용" placeholder="일정 (예: 오사카성)" noHints />
      ) : (
        <TextInput
          style={inputStyle}
          value={amount}
          onChangeText={setAmount}
          accessibilityLabel="금액"
          placeholder={`금액 (${currency})`}
          keyboardType="numbers-and-punctuation"
        />
      )}
      {!!amountNote && <Text style={[styles.error, { color: theme.error }]}>{amountNote}</Text>}
      {rated && (
        <TextInput
          style={inputStyle}
          value={rate}
          onChangeText={setRate}
          accessibilityLabel="환율"
          placeholder={`환율 (${unit}당 원${activeKind === 'openingCash' ? ', 선택' : ''})`}
          keyboardType="decimal-pad"
        />
      )}
      {activeKind === 'exchange' && (
        <TextInput
          style={inputStyle}
          value={krw}
          onChangeText={setKrw}
          accessibilityLabel="낸 원화"
          placeholder="낸 원화 (비우면 환율로 계산)"
          keyboardType="number-pad"
        />
      )}
      {!!krwNote && <Text style={[styles.error, { color: theme.error }]}>{krwNote}</Text>}
      {!!preview && <Text style={[styles.error, { color: theme.accent }]}>{preview}</Text>}
      {(activeKind === 'spend' || activeKind === 'prepaid') && (
        <>
          <KaoInput style={inputStyle} value={memo} onChangeText={setMemo} accessibilityLabel="내용" placeholder={activeKind === 'prepaid' ? '예약 내용 (예: 유니버설 스튜디오 티켓)' : '상호·내용 (선택)'} />
          <View style={styles.chips}>
            <Chip label="현금" selected={method === 'cash'} onPress={() => setMethod('cash')} />
            <Chip label="카드" selected={method === 'card'} onPress={() => setMethod('card')} />
          </View>
        </>
      )}
      {activeKind === 'spend' && <TopicChips value={topic} onChange={setTopic} />}
      {activeKind === 'spend' && <View style={styles.chips}><Chip label={taxFree ? '면세 영수증 ✓' : '면세 영수증'} selected={taxFree} onPress={() => setTaxFree((on) => !on)} /></View>}
      {activeKind === 'spend' && (
        <>
          <Text style={[styles.hint, { color: theme.ink }]}>동선 위치 (선택)</Text>
          <View style={styles.chips}>
            <Chip label={locating ? '위치 읽는 중…' : '지금 위치로 등록'} selected={false} onPress={() => { void locate(); }} />
            <Chip label={picking ? '지도 접기' : '지도에서 위치 고르기'} selected={picking} onPress={() => setPicking((open) => !open)} />
            {point && <Chip label="위치 지우기" selected={false} onPress={() => setPoint(undefined)} />}
          </View>
          {picking && (
            <>
              <PointPicker start={pickerStart} accent={theme.accent} onPick={pick} dom={{ style: styles.pickerMap, scrollEnabled: false }} />
              <Text style={[styles.hint, { color: theme.ink }]}>지도를 눌러 위치를 정해요. 지도를 볼 때만 인터넷 연결이 필요해요.</Text>
            </>
          )}
          {point && <Text style={[styles.hint, { color: theme.ink }]}>{`위치 등록됨 (${point.latitude.toFixed(4)}, ${point.longitude.toFixed(4)})`}</Text>}
          {!!locationNote && <Text style={[styles.error, { color: theme.error }]}>{locationNote}</Text>}
        </>
      )}
      {(activeKind === 'spend' || activeKind === 'prepaid') && members.length > 0 && (
        <>
          <View style={styles.chips}>
            <Chip label="친구와 나눠 내기" selected={!!sharing} onPress={() => setSharing((on) => (on ? null : draftOf(members)))} />
          </View>
          {sharing && (
            <SplitPicker members={members} me={myName} currency={currency} amount={parseAmount(amount, currency)} draft={sharing} onChange={setSharing} />
          )}
        </>
      )}
      {!!error && error !== amountNote && error !== krwNote && <Text style={[styles.error, { color: theme.error }]}>{error}</Text>}
      <Chip label={activeKind === 'plan' ? '일정 저장' : '직접 입력 저장'} selected onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  input: { borderWidth: 1, borderColor: palette.rule, padding: space.lg, fontFamily: mono, fontSize: fontSize.body, color: palette.ink },
  error: { fontFamily: mono, fontSize: fontSize.body },
  hint: { fontFamily: mono, fontSize: fontSize.body },
  pickerMap: { width: '100%', height: 300, flex: 0 },
});
