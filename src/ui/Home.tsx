import { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { ROLLCUT } from '../domain/rollcut.ts';
import type { TripCard } from '../domain/shelf.ts';
import { About, HelpButton } from './About.tsx';
import { EdgeBack } from './EdgeBack.tsx';
import { boldFace, Chip, mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { NewTripPopup, type NewTripSetup } from './NewTripPopup.tsx';
import { TripPopup } from './TripPopup.tsx';
import { fontSize, space } from './tokens.ts';

type Props = {
  current: TripCard | null;
  past: readonly TripCard[];
  /** 사진 목록을 읽기 전에는 여행을 바꾸지 않는다. */
  busy: boolean;
  notice: string;
  pinnedId: string | null;
  /** 새 여행을 만든다. 시작 창에서 적은 사전 설정이 있으면 함께 넘긴다. */
  onNew: (setup: NewTripSetup) => void;
  onOpen: (id: string) => void;
  /** 여행을 지운다. 지우지 못했으면 false */
  onDelete: (id: string) => Promise<boolean>;
  /** 지금 여행으로 등록한다. */
  onMakeCurrent: (id: string) => void;
  /** 여행을 고정하거나 푼다. */
  onPin: (id: string | null) => void;
  /** 보던 메인 페이지로 */
  onBack: () => void;
  onForward?: () => void;
  onBackup: () => void;
  backupOpen: boolean;
};

type CardProps = {
  card: TripCard;
  strong?: boolean;
  pinned: boolean;
  disabled: boolean;
  /** ▾를 눌러 고정·삭제를 펼친 상태 */
  expanded: boolean;
  onPress: () => void;
  onToggle: () => void;
  onPin: () => void;
  onDelete: () => void;
  /** 등록한 지금 여행에는 없다. */
  onMakeCurrent?: () => void;
};

function Card({ card, strong, pinned, disabled, expanded, onPress, onToggle, onPin, onDelete, onMakeCurrent }: CardProps) {
  const theme = useTheme();
  const title = card.title || '제목 없는 여행';
  const period = !card.first ? '날짜 기록 없음' : card.first === card.last ? card.first : `${card.first} ~ ${card.last.slice(5)}`;
  // 별은 글자보다 작게 그려져서 따로 크게 보인다.
  const option = (label: string, onSelect: () => void, star?: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} ${label}`}
      disabled={disabled}
      onPress={onSelect}
      style={[styles.option, { borderColor: theme.accent }]}
    >
      <View style={styles.optionRow}>
        {!!star && <Ink style={[styles.optionStar, { color: theme.accent }]}>{star}</Ink>}
        <Ink style={styles.optionText}>{label}</Ink>
      </View>
    </Pressable>
  );
  return (
    <View style={[styles.card, { backgroundColor: theme.paper, borderColor: strong ? theme.accent : theme.muted }]}>
      <View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`여행 열기 ${title}`}
          disabled={disabled}
          onPress={onPress}
          style={styles.body}
        >
          <Ink style={[styles.cardTitle, styles.beside]}>{pinned ? <Ink style={[styles.cardStar, { color: theme.accent }]}>★ </Ink> : null}{title}</Ink>
          <Ink muted style={styles.small}>{period}{card.dayCount > 1 ? ` · ${card.dayCount}일` : ''}</Ink>
          <View style={[styles.total, { borderColor: theme.muted }]}>
            <Ink muted style={styles.small}>총 지출</Ink>
            <View style={styles.amounts}>
              <Ink style={[styles.amount, { color: theme.accent }]}>{formatMoney(card.yen, 'JPY')}</Ink>
              {card.won !== 0 && <Ink muted style={styles.small}>원화 {formatMoney(card.won, 'KRW')}</Ink>}
            </View>
          </View>
        </Pressable>
        {/* 카드 누르기와 겹치지 않게 본문 밖에 둔다. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title} 메뉴`}
          accessibilityState={{ expanded }}
          onPress={onToggle}
          style={styles.toggle}
        >
          <Ink style={[styles.toggleText, { color: theme.accent }]}>{expanded ? '▲' : '▼'}</Ink>
        </Pressable>
      </View>
      {expanded && (
        <View style={styles.options}>
          {onMakeCurrent && option('지금 여행으로 등록', onMakeCurrent)}
          {option(pinned ? '고정 해제' : '이 여행 고정', onPin, pinned ? '★' : '☆')}
          {option('여행 삭제', onDelete)}
          <Ink muted style={receipt.center}>고정하면 앱을 열 때 이 여행의 영수증으로 바로 갑니다.</Ink>
        </View>
      )}
    </View>
  );
}

/** 아직 아무 기록도 없을 때의 첫 화면. 감열지 가운데에 롤컷이 있다. */
function Welcome({ notice, onStart, onHelp, onBackup }: { notice: string; onStart: () => void; onHelp: () => void; onBackup: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.screen, styles.welcome, { backgroundColor: theme.screen }]}>
      <View style={[styles.paper, { backgroundColor: theme.paper }]}>
        <HelpButton onPress={onHelp} style={styles.paperHelp} />
        <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
        <Ink muted style={receipt.center}>영수증을 오려 붙이는 여행일지</Ink>
        <Rule />
        <Ink style={styles.rollcut}>{ROLLCUT}</Ink>
        <Rule />
        {!!notice && <Ink style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
        <Pressable accessibilityRole="button" onPress={onStart} style={[styles.add, { backgroundColor: theme.accent }]}>
          <Ink style={[styles.addText, { color: theme.onAccent }]}>여행 시작하기</Ink>
        </Pressable>
        <Chip label="여행 백업·복원" selected={false} onPress={onBackup} tall />
      </View>
    </View>
  );
}

/** 앱을 열면 먼저 보이는 화면. 새 여행을 만들거나 지난 여행의 영수증을 펼친다. */
export function Home({ current, past, busy, notice, pinnedId, onNew, onOpen, onPin, onBack, onForward, onDelete, onMakeCurrent, onBackup, backupOpen }: Props) {
  const theme = useTheme();
  const [help, setHelp] = useState(false);
  const closeHelp = useCallback(() => setHelp(false), []);
  // 메뉴를 펼친 여행과 삭제를 확인하는 여행. 지워지면 목록에서 사라지므로 창도 함께 닫힌다.
  const [openedId, setOpenedId] = useState<string>();
  const [doomedId, setDoomedId] = useState<string>();
  const closePopup = useCallback(() => setDoomedId(undefined), []);
  const [starting, setStarting] = useState(false);
  const closeStart = useCallback(() => setStarting(false), []);
  const startPopup = starting && <NewTripPopup onStart={(setup) => { setStarting(false); onNew(setup); }} onClose={closeStart} />;
  const doomed = [...(current ? [current] : []), ...past].find((card) => card.id === doomedId);
  const cardOf = (card: TripCard, strong?: boolean) => (
    <Card
      key={card.id}
      card={card}
      strong={strong}
      pinned={card.id === pinnedId}
      disabled={busy}
      expanded={card.id === openedId}
      onPress={() => onOpen(card.id)}
      onToggle={() => setOpenedId((id) => (id === card.id ? undefined : card.id))}
      onPin={() => {
        onPin(card.id === pinnedId ? null : card.id);
        setOpenedId(undefined);
      }}
      onDelete={() => setDoomedId(card.id)}
      onMakeCurrent={strong ? undefined : () => {
        onMakeCurrent(card.id);
        setOpenedId(undefined);
      }}
    />
  );
  if (!busy && !current && past.length === 0) {
    return (
      <EdgeBack onForward={onForward} enabled={!help && !backupOpen && !starting}>
      <View style={styles.screen}>
        <Welcome notice={notice} onStart={() => setStarting(true)} onHelp={() => setHelp(true)} onBackup={onBackup} />
        {help && <About onClose={closeHelp} />}
        {startPopup}
      </View>
      </EdgeBack>
    );
  }
  return (
    <EdgeBack onForward={onForward} enabled={!busy && !help && !openedId && !doomed && !backupOpen && !starting}>
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.head, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
        <Ink muted style={receipt.center}>영수증을 오려 붙이는 여행일지</Ink>
        {/* 제목 두 줄의 세로 가운데에 둔다. */}
        <View style={styles.headHelp} pointerEvents="box-none">
          <HelpButton onPress={() => setHelp(true)} />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {!!notice && <Ink style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => setStarting(true)}
          style={[styles.add, { backgroundColor: theme.accent }]}
        >
          <Ink style={[styles.addText, { color: theme.onAccent }]}>+ 새 여행 추가</Ink>
        </Pressable>
        <Ink style={styles.heading}>지금 여행</Ink>
        {current ? cardOf(current, true) : <Ink muted style={receipt.center}>아래 여행의 ▼에서 지금 여행으로 등록하세요.</Ink>}
        <Ink style={styles.heading}>다른 여행</Ink>
        {past.length === 0 && <Ink muted style={receipt.center}>아직 다른 여행이 없습니다</Ink>}
        {past.map((card) => cardOf(card))}
        {!busy && <Chip label="여행 백업·복원" selected={false} onPress={onBackup} tall />}
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" onPress={onBack} style={[styles.back, { borderColor: theme.accent }]}>
          <Ink style={styles.addText}>영수증으로 돌아가기</Ink>
        </Pressable>
      </View>
      {help && <About onClose={closeHelp} />}
      {startPopup}
      {doomed && <TripPopup key={doomed.id} card={doomed} onDelete={() => onDelete(doomed.id)} onClose={closePopup} />}
    </View>
    </EdgeBack>
  );
}

const HEAD_TOP = topPad(20);
const HEAD_BOTTOM = 14;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  welcome: { justifyContent: 'center', padding: space.xxl },
  paper: { width: '100%', maxWidth: 360, alignSelf: 'center', padding: space.xxl, gap: space.md },
  rollcut: { alignSelf: 'center', fontFamily: mono, fontSize: fontSize.display, lineHeight: 40, marginVertical: space.xxl },
  head: { borderBottomWidth: 2, paddingTop: HEAD_TOP, paddingBottom: HEAD_BOTTOM, gap: 2 },
  headHelp: { position: 'absolute', right: 16, top: HEAD_TOP, bottom: HEAD_BOTTOM, justifyContent: 'center' },
  paperHelp: { position: 'absolute', right: 10, top: 10, zIndex: 1 },
  content: { width: '100%', maxWidth: 400, alignSelf: 'center', padding: space.xl, gap: space.lg },
  add: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  addText: { ...boldFace, fontSize: fontSize.strong },
  heading: { ...boldFace, fontSize: fontSize.body, marginTop: space.md },
  card: { borderWidth: 1, padding: space.lg, gap: space.xs },
  cardTitle: { ...boldFace, fontSize: fontSize.strong },
  body: { gap: space.xs },
  // 오른쪽 위의 ▼와 겹치지 않게 비운다.
  beside: { marginRight: 40 },
  toggle: { position: 'absolute', top: -8, right: -8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontFamily: mono, fontSize: fontSize.body },
  options: { gap: space.sm, marginTop: space.sm },
  option: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  optionText: { ...boldFace, fontSize: fontSize.body },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  optionStar: { fontSize: fontSize.display, lineHeight: 30 },
  cardStar: { fontSize: fontSize.display, lineHeight: 26 },
  small: { fontFamily: mono, fontSize: fontSize.body },
  total: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space.md,
    borderTopWidth: 1, borderStyle: 'dashed', paddingTop: space.sm, marginTop: space.xs,
  },
  amounts: { alignItems: 'flex-end' },
  amount: { ...boldFace, fontSize: fontSize.strong },
  bar: { borderTopWidth: 2, paddingTop: space.sm, paddingHorizontal: space.lg, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  back: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
