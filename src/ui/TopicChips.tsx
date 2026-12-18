import { createContext, useContext, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { customTopic, isCustomTopic, MAX_TOPIC_NAME, spendTopics, topicLabel, type SpendTopic } from '../domain/topics.ts';
import { Chip, mono } from './Chip.tsx';
import { Ink } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

/** 내가 적어 둔 항목 이름. 새 이름을 적으면 add로 저장해 다음 지출에서도 고를 수 있다. */
export const MyTopics = createContext<{ names: readonly string[]; add: (name: string) => void; remove: (name: string) => void }>({
  names: [], add: () => {}, remove: () => {},
});

/**
 * 지출 항목 고르기. 고른 것을 다시 누르면 풀린다(미분류). 고르지 않아도 저장된다.
 * 기본 항목 말고 `+ 직접 적기`로 내 항목을 만들 수 있다.
 */
export function TopicChips({ value, onChange }: { value?: SpendTopic; onChange: (topic: SpendTopic | undefined) => void }) {
  const theme = useTheme();
  const mine = useContext(MyTopics);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [erasing, setErasing] = useState(false);
  // 고른 항목이 목록에 없어도(다른 여행에서 적은 것 등) 칩으로 보이게 한다.
  const names = [...mine.names];
  if (isCustomTopic(value) && !names.includes(value.slice(3))) names.push(value.slice(3));

  const add = () => {
    const topic = customTopic(text);
    if (!topic) return setError(`1~${MAX_TOPIC_NAME}글자로 적어 주세요.`);
    mine.add(topic.slice(3));
    onChange(topic);
    setText('');
    setError('');
    setWriting(false);
  };

  return (
    <View style={styles.box}>
      <Ink muted>항목 (선택)</Ink>
      <View style={styles.chips}>
        {spendTopics.map((topic) => (
          <Chip key={topic.id} label={topic.label} selected={value === topic.id}
            onPress={() => onChange(value === topic.id ? undefined : topic.id)} />
        ))}
        {names.map((name) => {
          const topic = customTopic(name)!;
          return erasing ? (
            <Chip key={topic} label={`${name} ✕`} selected={false} accessibilityLabel={`내 항목 ${name} 지우기`}
              onPress={() => { mine.remove(name); if (value === topic) onChange(undefined); }} />
          ) : (
            <Chip key={topic} label={topicLabel(topic)} selected={value === topic}
              onPress={() => onChange(value === topic ? undefined : topic)} />
          );
        })}
        {!erasing && <Chip label="+ 직접 적기" selected={writing} onPress={() => setWriting((open) => !open)} />}
      </View>
      {writing && !erasing && (
        <View style={styles.write}>
          <TextInput
            style={[styles.input, { color: theme.ink, borderColor: theme.muted }]}
            value={text}
            onChangeText={(next) => { setText(next); setError(''); }}
            accessibilityLabel="새 항목 이름"
            placeholder={`예: 맛집, 선물 (${MAX_TOPIC_NAME}글자까지)`}
            placeholderTextColor={theme.muted}
            maxLength={MAX_TOPIC_NAME + 4}
            returnKeyType="done"
            onSubmitEditing={add}
            autoFocus
          />
          {!!error && <Ink style={{ color: theme.error }}>{error}</Ink>}
          <Chip label="항목 추가" selected onPress={add} />
        </View>
      )}
      {mine.names.length > 0 && (
        <Chip label={erasing ? '지우기 끝내기' : '내 항목 지우기'} selected={false} onPress={() => { setErasing((on) => !on); setWriting(false); }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  write: { gap: space.sm },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: space.lg, fontFamily: mono, fontSize: fontSize.body },
});
