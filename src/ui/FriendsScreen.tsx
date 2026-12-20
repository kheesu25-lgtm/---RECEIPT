import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { useInputScroll } from './useInputScroll.ts';
import {
  buildSplit, draftOf, isInUse, ME, myNameProblem, nameOf, nameProblem, settleInfo, settleSplits, splitNote, type Member, type SplitDraft,
} from '../domain/split.ts';
import type { Split, WalletEvent } from '../domain/types.ts';
import { boldFace, Chip, mono } from './Chip.tsx';
import { describe, Ink, Row, Rule, styles as receipt } from './Receipt.tsx';
import { SplitPicker } from './SplitPicker.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Spend = Extract<WalletEvent, { kind: 'spend' }>;

type Props = {
  members: readonly Member[];
  myName: string;
  onRename: (name: string) => void;
  events: readonly WalletEvent[];
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
  onSplit: (eventId: string, split: Split | undefined) => void;
  /** 주고받아 정산을 마쳤는지 바꾼다. 마치면 현금에 반영한다. */
  onSettle: (eventId: string, settled: boolean) => void;
  onClose: () => void;
};

/** 함께 가는 친구, 주고받을 돈, 같이 계산한 지출을 한곳에서 본다. */
export function FriendsScreen({ members, myName, onRename, events, onAdd, onRemove, onSplit, onSettle, onClose }: Props) {
  const theme = useTheme();
  const { reveal, ...inputScroll } = useInputScroll();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [mine, setMine] = useState(myName);
  const [mineError, setMineError] = useState('');
  const [open, setOpen] = useState<{ id: string; draft: SplitDraft; error: string }>();

  const spends = events.filter((e): e is Spend => e.kind === 'spend' && !!e.id).sort((a, b) => a.date.localeCompare(b.date));
  const shared = spends.filter((e) => e.split);
  const apart = spends.filter((e) => !e.split);

  const add = () => {
    const problem = nameProblem(members, name, myName);
    if (problem) return setError(problem);
    onAdd(name.trim());
    setName('');
    setError('');
  };

  const rename = () => {
    const problem = myNameProblem(members, mine);
    setMineError(problem);
    if (problem) return;
    onRename(mine.trim());
    setMine(mine.trim());
  };

  const row = (event: Spend) => {
    const editing = open && open.id === event.id ? open : undefined;
    const title = describe(event).slice(5);
    const due = settleInfo(event);
    const settleText = !due ? '' : (due.direction === 'receive' ? '받을 돈 ' : '줄 돈 ') + formatMoney(due.amount, event.currency) +
      (event.method === 'cash'
        ? (event.settled ? (due.direction === 'receive' ? ' · 받아서 현금에 더했어요' : ' · 줘서 현금에서 뺐어요') : (due.direction === 'receive' ? ' · 체크하면 받은 만큼 현금이 늘어요' : ' · 체크하면 준 만큼 현금이 줄어요'))
        : '');
    return (
      <View key={event.id} style={[styles.card, { backgroundColor: theme.paper, borderColor: editing ? theme.accent : theme.muted }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title} 나누기`}
          disabled={!members.length}
          onPress={() => setOpen(editing ? undefined : { id: event.id!, draft: draftOf(members, event), error: '' })}
        >
          <Row label={title} value={formatMoney(event.amount, event.currency)} />
          <Ink muted style={styles.small}>{splitNote(members, event, myName) ?? (members.length ? '눌러서 나누기' : '친구를 먼저 추가하세요')}</Ink>
        </Pressable>
        {!!due && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!event.settled }}
            accessibilityLabel={` 정산 완료`}
            onPress={() => onSettle(event.id!, !event.settled)}
            style={[styles.settle, { borderColor: event.settled ? theme.accent : theme.muted }]}
          >
            <Ink style={styles.settleMark}>{event.settled ? '☑' : '☐'}</Ink>
            <View style={styles.grow}>
              <Ink style={receipt.text}>{event.settled ? '정산 완료' : '정산 완료 체크'}</Ink>
              <Ink muted style={styles.small}>{settleText}</Ink>
            </View>
          </Pressable>
        )}
        {editing && (
          <>
            <Rule />
            <SplitPicker
              members={members}
              me={myName}
              currency={event.currency}
              amount={event.amount}
              draft={editing.draft}
              onChange={(draft) => setOpen({ ...editing, draft, error: '' })}
            />
            {!!editing.error && <Ink style={[receipt.center, { color: theme.error }]}>{editing.error}</Ink>}
            <View style={styles.chips}>
              {!!event.split && (
                <Chip label="나누기 취소" selected={false} onPress={() => { onSplit(event.id!, undefined); setOpen(undefined); }} />
              )}
              <Chip
                label="나누기 저장"
                selected
                onPress={() => {
                  const built = buildSplit(editing.draft, event.amount, event.currency);
                  if ('error' in built) return setOpen({ ...editing, error: built.error });
                  onSplit(event.id!, built.split);
                  setOpen(undefined);
                }}
              />
            </View>
          </>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.head, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[receipt.title, styles.title, { color: theme.accent }]}>친구와 나눠 내기</Ink>
      </View>
      <ScrollView {...inputScroll} onLayout={reveal} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          <Ink style={[receipt.center, { color: theme.accent }]}>내 이름</Ink>
          <View style={styles.line}>
            <TextInput
              style={[styles.input, styles.grow, { color: theme.ink, borderColor: theme.muted }]}
              value={mine}
              onChangeText={setMine}
              onSubmitEditing={rename}
              accessibilityLabel="내 이름"
              placeholder="나"
              placeholderTextColor={theme.muted}
              maxLength={12}
            />
            <Chip label={mine.trim() === myName ? '저장됨' : '이름 저장'} selected={mine.trim() !== myName} onPress={rename} tall />
          </View>
          {!!mineError && <Ink style={[receipt.center, { color: theme.error }]}>{mineError}</Ink>}
        </View>

        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          <Ink style={[receipt.center, { color: theme.accent }]}>함께 가는 친구</Ink>
          {members.map((m) => (
            <View key={m.id} style={styles.line}>
              <Ink style={[receipt.text, styles.grow]}>{m.name}</Ink>
              {isInUse(events, m.id)
                ? <Ink muted style={styles.small}>나눈 지출 있음</Ink>
                : <Chip label={`${m.name} 삭제`} selected={false} onPress={() => { setOpen(undefined); onRemove(m.id); }} />}
            </View>
          ))}
          <View style={styles.line}>
            <TextInput
              style={[styles.input, styles.grow, { color: theme.ink, borderColor: theme.muted }]}
              value={name}
              onChangeText={setName}
              onSubmitEditing={add}
              accessibilityLabel="친구 이름"
              placeholder="친구 이름"
              placeholderTextColor={theme.muted}
              maxLength={12}
            />
            <Chip label="추가" selected onPress={add} tall />
          </View>
          {!!error && <Ink style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
        </View>

        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          <Ink style={[receipt.center, { color: theme.accent }]}>정산</Ink>
          {shared.length === 0 && <Ink muted style={receipt.center}>아직 나눠 낸 지출이 없습니다</Ink>}
          {settleSplits(events).map((s) => (
            <View key={s.currency} style={styles.group}>
              <Row label={`같이 계산한 돈 (${s.currency})`} value={formatMoney(s.total, s.currency)} />
              <Row label={`그중 ${myName || '내'} 몫`} value={formatMoney(s.mine, s.currency)} />
              <Rule />
              {s.transfers.length === 0 && <Ink muted style={receipt.center}>주고받을 돈이 없습니다</Ink>}
              {s.transfers.map((t) => (
                <Row
                  key={`${t.from}-${t.to}`}
                  label={`${nameOf(members, t.from, myName)} → ${nameOf(members, t.to, myName)}${t.to === ME ? ' (받을 돈)' : t.from === ME ? ' (줄 돈)' : ''}`}
                  value={formatMoney(t.amount, s.currency)}
                  bold
                />
              ))}
            </View>
          ))}
        </View>

        {shared.length > 0 && (
          <>
            <Ink style={styles.heading}>같이 계산한 지출 ({shared.length}건)</Ink>
            {shared.map(row)}
          </>
        )}
        {apart.length > 0 && (
          <>
            <Ink style={styles.heading}>나누지 않은 지출 ({apart.length}건)</Ink>
            {apart.map(row)}
          </>
        )}
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.back, { borderColor: theme.accent }]}>
          <Ink style={styles.backText}>돌아가기</Ink>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { borderBottomWidth: 2, paddingTop: topPad(10), paddingBottom: space.lg },
  title: { fontSize: fontSize.strong },
  content: { width: '100%', maxWidth: 400, alignSelf: 'center', padding: space.lg, gap: space.lg },
  paper: { padding: space.xl, gap: space.md },
  group: { gap: space.sm },
  card: { borderWidth: 1, padding: space.lg, gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grow: { flex: 1 },
  settle: { flexDirection: 'row', alignItems: 'center', gap: space.lg, borderWidth: 1, borderStyle: 'dashed', padding: space.md, minHeight: 48 },
  settleMark: { fontSize: fontSize.title, lineHeight: 26 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.md },
  input: { minWidth: 0, borderWidth: 1, padding: space.md, fontFamily: mono, fontSize: fontSize.body },
  heading: { ...boldFace, fontSize: fontSize.body, marginTop: space.xs },
  small: { fontFamily: mono, fontSize: fontSize.body },
  bar: { borderTopWidth: 2, paddingTop: space.sm, paddingHorizontal: space.lg, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  back: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  backText: { ...boldFace, fontSize: fontSize.body },
});
