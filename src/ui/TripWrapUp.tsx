import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { MAX_STARS, starsText } from '../domain/rating.ts';
import { MAX_MEMORIES, MAX_MEMORY_TEXT, type Memory } from '../domain/saved.ts';
import { myShareOf } from '../domain/split.ts';
import { MAX_REVIEW } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { Ink, Row, Rule, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

type Spend = Extract<WalletEvent, { kind: 'spend' }>;

type Props = {
  currency: string;
  /** 면세 표시를 한 지출. 날짜순. */
  taxFree: readonly Spend[];
  memories: readonly Memory[];
  review: string;
  rating: number;
  onAddMemory: (text: string) => void;
  onRemoveMemory: (id: string) => void;
  onSaveReview: (review: string, rating: number) => void;
  onExport: (format: 'pdf' | 'xlsx' | 'csv') => void;
  /** 내보내는 중이거나 끝난 뒤 알릴 말 */
  note: string;
};

/** 총 정산 아래의 정리·내보내기 구역: 면세 영수증, 추억 품목, 한 줄 총평, 명세서 내보내기 */
export function TripWrapUp({ currency, taxFree, memories, review, rating, onAddMemory, onRemoveMemory, onSaveReview, onExport, note }: Props) {
  const theme = useTheme();
  const [memory, setMemory] = useState('');
  const [draft, setDraft] = useState(review);
  const [stars, setStars] = useState(rating);
  const input = [styles.input, { color: theme.ink, borderColor: theme.muted }];
  const title = (label: string) => <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>{label}</Ink>;
  const paper = [styles.paper, { backgroundColor: theme.paper }];

  const taxSum = taxFree.reduce((sum, e) => sum + Math.round(myShareOf(e) * 1000), 0) / 1000;
  const addMemory = () => {
    const text = memory.trim();
    if (!text || memories.length >= MAX_MEMORIES) return;
    onAddMemory(text.slice(0, MAX_MEMORY_TEXT));
    setMemory('');
  };
  const changed = draft.trim() !== review || stars !== rating;

  return (
    <>
      <View style={paper}>
        {title('면세 영수증')}
        <Ink muted style={receipt.center}>지출을 고칠 때 '면세'를 켜면 여기에 모여요. 출국 전에 확인하세요.</Ink>
        <Rule />
        {taxFree.length === 0 ? (
          <Ink muted style={receipt.center}>면세로 표시한 지출이 아직 없어요</Ink>
        ) : (
          <>
            {taxFree.map((e) => (
              <Row key={e.id} label={`${e.date.slice(5)} ${e.memo?.trim() || '지출'}`} value={formatMoney(myShareOf(e), currency)} />
            ))}
            <Rule />
            <Row label={`면세 ${taxFree.length}건`} value={formatMoney(taxSum, currency)} bold />
          </>
        )}
      </View>

      <View style={paper}>
        {title('추억 품목')}
        <Ink muted style={receipt.center}>라멘 3그릇, 걸은 길 18km처럼 적어요. 경비에는 더하지 않아요.</Ink>
        <Rule />
        {memories.map((m) => (
          <View key={m.id} style={styles.line}>
            <Ink style={styles.lineText}>{m.text}</Ink>
            <Pressable accessibilityRole="button" accessibilityLabel={`${m.text} 지우기`} onPress={() => onRemoveMemory(m.id)} style={styles.remove}>
              <Ink muted>✕</Ink>
            </Pressable>
          </View>
        ))}
        <View style={styles.add}>
          <View style={styles.field}>
            <KaoInput style={input} value={memory} onChangeText={setMemory} accessibilityLabel="추억 품목" maxLength={MAX_MEMORY_TEXT}
              placeholder={memories.length >= MAX_MEMORIES ? '더 적을 수 없어요' : '예: 라멘 3그릇'} placeholderTextColor={theme.muted}
              editable={memories.length < MAX_MEMORIES} returnKeyType="done" onSubmitEditing={addMemory} />
          </View>
          <Chip label="추가" selected onPress={addMemory} tall />
        </View>
      </View>

      <View style={paper}>
        {title('여행 한 줄 총평')}
        <Rule />
        <View style={styles.stars}>
          {Array.from({ length: MAX_STARS }, (_, i) => (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={`만족도 별 ${i + 1}개`} accessibilityState={{ selected: i + 1 === stars }}
              onPress={() => setStars(i + 1 === stars ? i : i + 1)} hitSlop={4} style={styles.star}>
              <Ink style={[styles.starText, { color: i < stars ? theme.accent : theme.muted }]}>{i < stars ? '★' : '☆'}</Ink>
            </Pressable>
          ))}
        </View>
        <Ink muted style={receipt.center}>{stars ? `만족도 ${starsText(stars)}` : '만족도를 별로 골라 보세요'}</Ink>
        <KaoInput style={input} value={draft} onChangeText={setDraft} accessibilityLabel="한 줄 총평" maxLength={MAX_REVIEW}
          placeholder="예: 다음엔 교토까지 가고 싶다" placeholderTextColor={theme.muted} returnKeyType="done" />
        <Chip label={changed ? '총평 저장' : '저장됨'} selected={changed} onPress={() => onSaveReview(draft.trim(), stars)} />
      </View>

      <View style={paper}>
        {title('총 경비 명세서 내보내기')}
        <Ink muted style={receipt.center}>지출·환전·사전비용을 한 표로 모아요. 지출은 그 나라 통화, 원화는 환전 줄에만 적혀요.</Ink>
        <Rule />
        <View style={styles.chips}>
          <Chip label="PDF" selected={false} onPress={() => onExport('pdf')} />
          <Chip label="Excel" selected={false} onPress={() => onExport('xlsx')} />
          <Chip label="CSV" selected={false} onPress={() => onExport('csv')} />
        </View>
        {!!note && <Ink muted style={receipt.center}>{note}</Ink>}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  paper: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: space.xl, gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderStyle: 'dashed', borderColor: palette.rule },
  lineText: { flex: 1 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  add: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  field: { flex: 1, minWidth: 0 },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: space.lg, fontFamily: mono, fontSize: fontSize.body },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: space.xs },
  star: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  starText: { fontSize: fontSize.display, lineHeight: 34 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, justifyContent: 'center' },
});
