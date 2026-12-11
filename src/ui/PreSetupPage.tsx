import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Country } from '../domain/countries.ts';
import { formatMoney } from '../domain/countries.ts';
import type { Plan } from '../domain/plan.ts';
import type { PackItem } from '../domain/saved.ts';
import type { Member } from '../domain/split.ts';
import { rateUnit } from '../domain/rate.ts';
import { isPrepaid, type Trip } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { runWallet } from '../domain/wallet.ts';
import { EditRowForm, type RowEdit } from './EditRowForm.tsx';
import { EntryForm, type Kind } from './EntryForm.tsx';
import { EdgeBack } from './EdgeBack.tsx';
import { boldFace, mono } from './Chip.tsx';
import { PackingList } from './PackingList.tsx';
import { PreSetup } from './PreSetup.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { Sheet } from './Sheet.tsx';
import { TextForm } from './TextForm.tsx';import { useTheme } from './theme.ts';
import { TripDatesForm } from './TripDatesForm.tsx';

type Form = { type: 'entry'; kind: Kind; date: string } | { type: 'edit'; plan?: Plan; event?: WalletEvent } | { type: 'dates' } | { type: 'region' } | { type: 'title' };

type Period = Pick<Trip, 'startDate' | 'endDate'>;

type Props = {
  country: Country;
  title?: string;
  onSaveTitle: (title: string) => void;
  destination: string;
  region?: string;
  days: readonly string[];
  tripStart: string;
  today: string;
  events: readonly WalletEvent[];
  plans: readonly Plan[];
  members: readonly Member[];
  myName: string;
  packing: readonly PackItem[];
  onAddPacking: (text: string) => void;
  onTogglePacking: (id: string) => void;
  onRemovePacking: (id: string) => void;
  onBack: () => void;
  onSaveRegion: (region: string) => void;
  onAddEvent: (event: WalletEvent) => void;
  onAddPlan: (plan: Omit<Plan, 'id'>) => void;
  onRemovePlan: (plan: Plan) => void;
  onRemoveEvent: (event: WalletEvent) => void;
  onSaveRow: (target: { plan: Plan } | { event: WalletEvent }, edit: RowEdit) => void;
  /** 저장하지 못하면 이유를 돌려준다. */
  onSaveDates: (period: Period) => string | undefined;
};

/** 여행 전 단계의 새 화면. 여행지·일정·사전 비용·가져간 돈만 모아 놓았다. */
export function PreSetupPage({
  country, title, onSaveTitle, destination, region, days, tripStart, today, events, plans, members, myName, packing, onAddPacking, onTogglePacking, onRemovePacking, onBack, onSaveRegion,
  onAddEvent, onAddPlan, onRemovePlan, onRemoveEvent, onSaveRow, onSaveDates,
}: Props) {
  const theme = useTheme();
  const [form, setForm] = useState<Form>();
  const prepaid = events.filter(isPrepaid);
  const totals = [...runWallet(prepaid)].filter(([, w]) => w.prepaidSpent !== 0);
  const prepaidText = totals.length === 0 ? formatMoney(0, country.currency) : totals.map(([c, w]) => formatMoney(w.prepaidSpent, c)).join(' · ');
  const brought = runWallet(events.filter((e) => e.kind === 'openingCash' || (e.kind === 'exchange' && e.date < (days[0] ?? '')))).get(country.currency)?.brought ?? 0;
  const start = tripStart || today;
  // 출발 전 환전은 출발일 전에 한 것으로 넣는다. 오늘이 출발 전이면 오늘, 아니면 출발 전날.
  const beforeStart = (() => {
    if (today < start) return today;
    const d = new Date(`${start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  })();

  return (
    <EdgeBack enabled={!form} onBack={onBack}>
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}><Ink>‹ 나의 여행</Ink></Pressable>
        <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>사전 설정</Ink>
        <View style={styles.summary}>
          <View>
            <Ink muted style={styles.caption}>사전 비용</Ink>
            <Ink style={[styles.big, { color: theme.accent }]}>{prepaidText}</Ink>
          </View>
          <View style={styles.right}>
            <Ink muted style={styles.caption}>가져간 돈</Ink>
            <Ink style={styles.brought}>{`+ ${formatMoney(brought, country.currency)}`}</Ink>
          </View>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          <PreSetup
            title={title}
            onTitle={() => setForm({ type: 'title' })}
            destination={destination}
            region={region}
            onRegion={() => setForm({ type: 'region' })}
            days={days}
            plans={plans}
            onTripDates={() => setForm({ type: 'dates' })}
            onAddPlan={(date) => setForm({ type: 'entry', kind: 'plan', date })}
            onRemovePlan={onRemovePlan}
            events={events}
            onRemoveEvent={onRemoveEvent}
            onEditPlan={(plan) => setForm({ type: 'edit', plan })}
            onEditEvent={(event) => setForm({ type: 'edit', event })}
            onPrepaid={() => setForm({ type: 'entry', kind: 'prepaid', date: start })}
            onOpeningCash={() => setForm({ type: 'entry', kind: 'openingCash', date: start })}
            onExchange={() => setForm({ type: 'entry', kind: 'exchange', date: beforeStart })}
          />
          <PackingList items={packing} onAdd={onAddPacking} onToggle={onTogglePacking} onRemove={onRemovePacking} />
        </View>
      </ScrollView>
      {form?.type === 'title' && (
        <Sheet title="여행 이름" onClose={() => setForm(undefined)}>
          <TextForm value={title ?? ''} label="여행 이름" placeholder="자유롭게 적기 (예: 벚꽃 필 때 오사카 4박 5일)" multiline={false}
            hint="비워 두면 이름 없이 보입니다"
            onSave={(text) => { onSaveTitle(text); setForm(undefined); }} />
        </Sheet>
      )}
      {form?.type === 'region' && (
        <Sheet title="여행 지역명" onClose={() => setForm(undefined)}>
          <TextForm value={region ?? ''} label="지역명" placeholder="예: 오사카 · 교토" multiline={false}
            hint={`비워 두면 ${country.name}만 표시돼요.`}
            onSave={(text) => { onSaveRegion(text); setForm(undefined); }} />
        </Sheet>
      )}
      {form?.type === 'entry' && (
        <Sheet
          title={form.kind === 'plan' ? '일정 추가' : form.kind === 'prepaid' ? '사전 비용 기록' : form.kind === 'exchange' ? '환전 기록' : '가져간 현금 기록'}
          onClose={() => setForm(undefined)}
        >
          <EntryForm
            country={country}
            defaultDate={form.date}
            initialKind={form.kind}
            locked
            members={members}
            myName={myName}
            onAdd={(event) => { onAddEvent(event); setForm(undefined); }}
            onAddPlan={(plan) => { onAddPlan(plan); setForm(undefined); }}
          />
        </Sheet>
      )}
      {form?.type === 'edit' && (
        <Sheet title={form.plan ? '일정 수정' : form.event?.kind === 'openingCash' ? '가져간 현금 수정' : form.event?.kind === 'exchange' ? '환전 수정' : '사전 비용 수정'} onClose={() => setForm(undefined)}>
          <EditRowForm
            time={form.plan?.time ?? form.event?.time ?? ''}
            date={form.event ? { value: form.event.date } : undefined}
            name={form.plan ? { value: form.plan.title, label: '일정 내용', required: true } : form.event?.kind === 'spend' ? { value: form.event.memo ?? '', label: '상호·이름', required: false } : undefined}
            amount={form.event ? { value: form.event.amount, currency: form.event.currency } : undefined}
            rate={form.event?.kind === 'openingCash' && form.event.currency !== 'KRW' ? { value: form.event.rate ? String(form.event.rate) : '', currency: form.event.currency, optional: true } : form.event?.kind === 'exchange' ? { value: String(Number((form.event.rate ?? (form.event.krw * rateUnit(form.event.currency)) / form.event.amount).toFixed(2))), currency: form.event.currency } : undefined}
            onSave={(edit) => { onSaveRow(form.plan ? { plan: form.plan } : { event: form.event! }, edit); setForm(undefined); }}
          />
        </Sheet>
      )}
      {form?.type === 'dates' && (
        <Sheet title="출발일·여행 일수" onClose={() => setForm(undefined)}>
          <TripDatesForm start={tripStart || days[0]} count={days.length} onSave={(period) => {
            const problem = onSaveDates(period);
            if (!problem) setForm(undefined);
            return problem;
          }} />
        </Sheet>
      )}
    </View>
    </EdgeBack>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(8), paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 2, gap: 4 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8, width: '100%', maxWidth: 440, alignSelf: 'center' },
  right: { alignItems: 'flex-end' },
  caption: { fontFamily: mono, fontSize: 11 },
  big: { ...boldFace, fontSize: 28, lineHeight: 34 },
  brought: { ...boldFace, fontSize: 16 },
  content: { padding: 20 },
  paper: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 16 },
});
