import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { emoticonGroups, fontSizeFor, stripColorEmoji, type Emoticon, type Stamp, type StampTone } from '../domain/emoticon.ts';
import { MAX_STARS } from '../domain/rating.ts';
import { Chip, mono } from './Chip.tsx';
import { PlaceControls, type PlaceProps } from './Photos.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

/** 영수증에 넣은 이모티콘의 글자. 놓인 폭에 맞춰 크기가 정해진다. */
export function StampText({ stamp, baseWidth }: { stamp: Stamp; baseWidth: number }) {
  // 선택 테두리만큼 좁게 잡아 줄이 넘어가지 않게 한다.
  const size = fontSizeFor(stamp.text, Math.max(0, stamp.layout.width * baseWidth - 6));
  // 기기 글꼴이 더 넓어도 줄이 아래로 넘어가지 않게 한다. 휴대폰은 글자를 줄여 맞춘다.
  const fit = Platform.OS === 'web' ? {} : { numberOfLines: stamp.text.split('\n').length, adjustsFontSizeToFit: true };
  const theme = useTheme();
  const tone = stamp.tone === 'accent' && theme.mode === 'color' ? { color: theme.accent } : null;
  return <Ink {...fit} style={[styles.stamp, unwrapped, tone, { fontSize: size, lineHeight: Math.round(size * 1.3) }]}>{stamp.text}</Ink>;
}

const unwrapped = Platform.OS === 'web' ? ({ whiteSpace: 'pre' } as object) : null;

type PickerProps = {
  mine: readonly Emoticon[];
  favorites: readonly string[];
  recent: readonly string[];
  onPick: (text: string) => void;
  onFavorite: (text: string) => void;
  onAddMine: (emoticon: Emoticon) => void;
  onRemoveMine: (text: string) => void;
};

const RECENT = '최근';
const FAVORITE = '즐겨찾기';
const MINE = '내 것';

/** 상황별 모음, 최근·즐겨찾기, 직접 등록한 것에서 골라 붙인다. */
export function EmoticonPicker({ mine, favorites, recent, onPick, onFavorite, onAddMine, onRemoveMine }: PickerProps) {
  const theme = useTheme();
  const [group, setGroup] = useState(recent.length ? RECENT : emoticonGroups[0].name);
  const [text, setText] = useState('');
  const [shortcut, setShortcut] = useState('');
  const [error, setError] = useState('');
  const plain = (list: readonly string[]) => list.map((t) => ({ text: t, shortcut: '' }));
  const items: readonly Emoticon[] =
    group === RECENT ? plain(recent)
    : group === FAVORITE ? plain(favorites)
    : group === MINE ? mine
    : (emoticonGroups.find((g) => g.name === group)?.items ?? []);
  const inputStyle = [styles.input, { color: theme.ink, borderColor: theme.muted }];

  const register = () => {
    const cleaned = stripColorEmoji(text);
    if (cleaned.removed) {
      setText(cleaned.text);
      return setError('컬러 이모지는 넣을 수 없어 뺐습니다');
    }
    if (!cleaned.text.trim()) return setError('이모티콘을 입력하세요');
    if (/\s/.test(shortcut.trim())) return setError('단축어는 띄어쓰기 없이 적으세요');
    onAddMine({ text: cleaned.text.replace(/\s+$/, ''), shortcut: shortcut.trim() });
    setText('');
    setShortcut('');
    setError('');
  };

  return (
    <View style={styles.box}>
      <View style={styles.line}>
        {[RECENT, FAVORITE, ...emoticonGroups.map((g) => g.name), MINE].map((name) => (
          <Chip key={name} label={name} selected={name === group} onPress={() => setGroup(name)} />
        ))}
      </View>
      {group !== MINE && <Chip label="+ 내 이모티콘 직접 추가" selected={false} onPress={() => setGroup(MINE)} />}
      {items.length === 0 && <Ink muted style={receipt.center}>아직 없습니다</Ink>}
      {items.map((e) => {
        const loved = favorites.includes(e.text);
        const name = e.text.split('\n')[0].trim();
        return (
          <View key={e.text} style={styles.item}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`붙이기 ${name}`}
              onPress={() => onPick(e.text)}
              style={[styles.pick, { borderColor: theme.muted }]}
            >
              <Ink style={styles.text}>{e.text}</Ink>
              {!!e.shortcut && <Ink muted style={styles.shortcut}>단축어 {e.shortcut}</Ink>}
            </Pressable>
            <Chip label={loved ? '★' : '☆'} selected={loved} onPress={() => onFavorite(e.text)} />
            {group === MINE && <Chip label="삭제" selected={false} onPress={() => onRemoveMine(e.text)} />}
          </View>
        );
      })}
      {group === MINE && (
        <>
          <TextInput
            style={[inputStyle, styles.art]}
            value={text}
            onChangeText={setText}
            accessibilityLabel="새 이모티콘"
            placeholder="이모티콘 (여러 줄 가능)"
            placeholderTextColor={theme.muted}
            multiline
          />
          <TextInput
            style={inputStyle}
            value={shortcut}
            onChangeText={setShortcut}
            accessibilityLabel="단축어"
            placeholder="단축어 (선택, 예: 꿀잠)"
            placeholderTextColor={theme.muted}
          />
          {!!error && <Ink style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
          <Chip label="내 이모티콘 등록" selected onPress={register} />
        </>
      )}
    </View>
  );
}

type ToolbarProps = PlaceProps & {
  onRemove: () => void;
  onDone: () => void;
  /** 별점 조각이면 지금 점수. 있으면 점수를 바꾸는 별 줄을 보여 준다. */
  rating?: number;
  onRate?: (rating: number) => void;
  /** 별점의 색: 포인트 색 또는 흑백 */
  tone?: StampTone;
  onTone?: (tone: StampTone) => void;
};

/** 선택한 이모티콘을 편집하는 화면 아래 도구 모음 */
export function StampToolbar({ onRemove, onDone, rating, onRate, tone, onTone, ...place }: ToolbarProps) {
  const theme = useTheme();
  return (
    <View style={[styles.toolbar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
      {rating !== undefined && onRate && (
        <View style={styles.rate}>
          {Array.from({ length: MAX_STARS }, (_, index) => {
            const value = index + 1;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`별 ${value}개로 바꾸기`}
                accessibilityState={{ selected: value === rating }}
                onPress={() => onRate(value === rating ? value - 1 : value)}
                style={styles.rateStar}
              >
                <Text style={[styles.rateGlyph, { color: tone === 'accent' && theme.mode === 'color' ? theme.accent : theme.ink }]}>{value <= rating ? '★' : '☆'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {rating !== undefined && onTone && theme.mode === 'color' && (
        <View style={styles.rate}>
          <Chip label="포인트 색" selected={tone === 'accent'} onPress={() => onTone('accent')} />
          <Chip label="흑백" selected={tone !== 'accent'} onPress={() => onTone('ink')} />
        </View>
      )}
      <PlaceControls {...place} sizeStep={0.05}>
        <Chip label={rating !== undefined ? '별점 떼기' : '이모티콘 떼기'} selected={false} onPress={onRemove} />
        <Chip label="완료" selected onPress={onDone} />
      </PlaceControls>
      <Ink muted style={receipt.center}>
        {place.layout.placement === 'float' ? '끌어서 옮기세요' : '▲▼로 글 사이의 자리를 옮기세요'}
      </Ink>
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: { fontFamily: mono, textAlign: 'left', alignSelf: 'center' },
  box: { gap: space.md },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pick: { flex: 1, borderWidth: 1, padding: space.md, alignItems: 'center' },
  text: { fontFamily: mono, fontSize: fontSize.body },
  shortcut: { fontFamily: mono, fontSize: fontSize.small },
  input: { borderWidth: 1, padding: space.lg, fontFamily: mono, fontSize: fontSize.body },
  art: { minHeight: 72, textAlignVertical: 'top' },
  toolbar: { borderTopWidth: 2, padding: space.lg, gap: space.sm },
  rate: { flexDirection: 'row', justifyContent: 'center', gap: 2 },
  rateStar: { minWidth: 44, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  rateGlyph: { fontSize: fontSize.display, lineHeight: 32 },
});
