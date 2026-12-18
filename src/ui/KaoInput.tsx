import { createContext, useContext, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { applyShortcut, findShortcuts, stripColorEmoji, type Emoticon } from '../domain/emoticon.ts';
import { Chip } from './Chip.tsx';
import { inputFace } from './japaneseFace.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { space } from './tokens.ts';

/** 내가 등록한 이모티콘. 단축어를 찾을 때 쓴다. */
export const MyEmoticons = createContext<readonly Emoticon[]>([]);

type Props = TextInputProps & { value: string; onChangeText: (text: string) => void; /** true면 단축어 제안 단추를 보이지 않는다. */ noHints?: boolean };

/** 글을 적는 칸. 컬러 이모지는 빼고, 단축어를 적으면 이모티콘으로 바꾸는 단추를 보여준다. */
export function KaoInput({ value, onChangeText, noHints, ...props }: Props) {
  const theme = useTheme();
  const mine = useContext(MyEmoticons);
  const found = noHints ? [] : findShortcuts(value, mine);
  const [removed, setRemoved] = useState(false);

  return (
    <View style={styles.box}>
      <TextInput
        {...props}
        style={[props.style, inputFace(value)]}
        value={value}
        onChangeText={(text) => {
          const cleaned = stripColorEmoji(text);
          setRemoved(cleaned.removed);
          onChangeText(cleaned.text);
        }}
      />
      {removed && <Ink style={[receipt.center, { color: theme.error }]}>컬러 이모지는 넣을 수 없어 뺐습니다</Ink>}
      {found.length > 0 && (
        <View style={styles.hints}>
          {found.map((e) => (
            <Chip key={e.shortcut} label={`${e.shortcut} → ${e.text.split('\n')[0].trim()}`} selected={false} onPress={() => onChangeText(applyShortcut(value, e))} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.sm },
  hints: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
