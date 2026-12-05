import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from './Chip.tsx';
import { HideMoney, Ink, styles as receipt } from './Receipt.tsx';
// 확장자를 빼야 웹에서 saveImage.web.ts가 선택된다.
import { saveImage } from './saveImage';
import type { StickerChoice } from './stickerChoices.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

const WIDTH = 300;

type Props = {
  choices: readonly StickerChoice[];
  hideMoney: boolean;
  onHideMoney: () => void;
  onClose: () => void;
};

/** 영수증 하나를 종이 바깥이 투명한 PNG로 저장한다. 사진에 붙이는 것은 사용자가 원하는 앱에서 한다. */
export function StickerScreen({ choices, hideMoney, onHideMoney, onClose }: Props) {
  const theme = useTheme();
  const [source, setSource] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const frame = useRef<ComponentRef<typeof View>>(null);
  const chosen = choices.find((c) => c.source === source) ?? choices[0];

  const save = async () => {
    setSaving(true);
    setSaveError('');
    try {
      await saveImage(frame, 'receipt-cut-sticker');
    } catch {
      setSaveError('이미지를 저장하지 못했습니다');
    }
    setSaving(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Ink style={receipt.center}>스티커용으로 저장</Ink>
        {!chosen && <Ink muted style={receipt.center}>{'지출을 기록하거나 영수증을 오리면\n스티커로 만들 수 있어요'}</Ink>}
        <View style={styles.chips}>
          {choices.map((c) => (
            <Chip key={c.source} label={c.name} selected={c === chosen} onPress={() => setSource(c.source)} />
          ))}
        </View>
        {chosen && (
          // 배경색을 두지 않아 종이 둘레가 투명하게 저장된다.
          <View key={chosen.source} ref={frame} collapsable={false} style={styles.frame}>
            <HideMoney.Provider value={hideMoney}>{chosen.render()}</HideMoney.Provider>
          </View>
        )}
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink muted style={receipt.center}>{'종이 바깥은 투명한 PNG입니다.\n사진에 붙이기는 원하는 앱에서 하세요'}</Ink>
        {hideMoney && <Ink muted style={receipt.center}>{'상호 조각에 함께 오려진 금액은\n가려지지 않으니 확인하세요'}</Ink>}
        {!!saveError && <Ink style={[receipt.center, { color: theme.error }]}>{saveError}</Ink>}
        <View style={styles.chips}>
          <Chip label="금액 숨기기" selected={hideMoney} onPress={onHideMoney} />
          {chosen && <Chip label={saving ? '저장 중…' : '스티커 이미지 저장'} selected onPress={() => !saving && save()} />}
          <Chip label="돌아가기" selected={false} onPress={onClose} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingTop: topPad(40), paddingBottom: 40, gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  frame: { width: WIDTH, padding: 12 },
  bar: { borderTopWidth: 2, padding: 10, gap: 6 },
});
