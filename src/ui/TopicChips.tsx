import { StyleSheet, View } from 'react-native';

import { spendTopics, type SpendTopic } from '../domain/topics.ts';
import { Chip } from './Chip.tsx';
import { Ink } from './Receipt.tsx';

/** 지출 항목 고르기. 고른 것을 다시 누르면 풀린다(미분류). 고르지 않아도 저장된다. */
export function TopicChips({ value, onChange }: { value?: SpendTopic; onChange: (topic: SpendTopic | undefined) => void }) {
  return (
    <View style={styles.box}>
      <Ink muted>항목 (선택)</Ink>
      <View style={styles.chips}>
        {spendTopics.map((topic) => (
          <Chip key={topic.id} label={topic.label} selected={value === topic.id}
            onPress={() => onChange(value === topic.id ? undefined : topic.id)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
