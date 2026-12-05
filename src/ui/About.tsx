import { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import { boldFace, mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

const guide: readonly (readonly [string, string])[] = [
  ['가져간 돈·환전', '+ 기록 → 지출·사전비용·가져간 돈·환전 입력. 환율을 적으면 원화가 계산되고, 남은 현금이 위에 늘 보입니다.'],
  ['지출 남기기', '직접 적거나, 영수증을 찍어 필요한 부분을 오려 붙입니다. 항공·숙소는 사전비용에 모입니다.'],
  ['일차와 일정', '위의 일차 탭 옆 +로 날을 늘리고, 갈 곳을 일정으로 적어 둡니다.'],
  ['꾸미기', '마스킹 테이프, 형광펜, 사진, 텍스트 이모티콘으로 영수증을 꾸밉니다.'],
  ['친구와 나눠 내기', '여행 편집 → 친구 추가. 지출에는 내 몫만 더하고, 주고받을 돈을 정산해 줍니다.'],
  ['영수증 사진', '오려 붙인 영수증을 누르면 전체 사진이 열립니다. 찍은 뒤 저장만 하거나 불러와 두고, 아래 갤러리에서 나중에 편집합니다.'],
  ['상호 자동 입력', '상호 줄에 네모를 그리면 일본어·영어 상호를 읽어 채웁니다. 처음에 동의하면 네모 부분만 OCR.space로 보냅니다. 금액은 직접 입력합니다.'],
  ['공유', '긴 영수증을 PNG 이미지로 저장합니다. 금액은 숨길 수 있습니다.'],
];

/** 앱 설명을 여는 동그란 ? 단추 */
export function HelpButton({ onPress, style }: { onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="앱 설명"
      hitSlop={8}
      onPress={onPress}
      style={[styles.help, { borderColor: theme.accent }, style]}
    >
      <Ink style={[styles.helpText, { color: theme.accent }]}>?</Ink>
    </Pressable>
  );
}

/** 화면 전체를 덮는 앱 설명창 */
export function About({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: theme.screen }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
          <Ink style={receipt.center}>{'영수증을 오려 붙여 만드는\n일본 여행일지입니다.'}</Ink>
          <Ink muted style={receipt.center}>{'현금을 얼마나 썼는지 바로 보고,\n여행을 긴 영수증 한 장으로 남깁니다.'}</Ink>
          <Rule />
          {guide.map(([title, body], i) => (
            <View key={title} style={styles.item}>
              <Ink style={[styles.title, { color: theme.accent }]}>{`${i + 1}. ${title}`}</Ink>
              <Ink style={styles.body}>{body}</Ink>
            </View>
          ))}
          <Rule />
          <Ink muted style={receipt.center}>{'기록은 이 기기에만 저장됩니다.\n백업 기능은 아직 없습니다.'}</Ink>
          <Ink muted style={receipt.center}>{'글꼴 D2Coding © NAVER Corporation\nBIZ UDGothic © The BIZ UDGothic Project Authors\nSIL Open Font License 1.1'}</Ink>
          <Ink style={receipt.center}>{ROLLCUT_FACE}</Ink>
        </View>
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.close, { borderColor: theme.accent }]}>
          <Ink style={styles.closeText}>설명 닫기</Ink>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  help: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  helpText: { ...boldFace, fontSize: 16 },
  cover: { zIndex: 20 },
  content: { width: '100%', maxWidth: 400, alignSelf: 'center', padding: 16, paddingTop: topPad(40) },
  paper: { padding: 18, gap: 10 },
  item: { gap: 2 },
  title: { ...boldFace, fontSize: 14 },
  body: { fontFamily: mono, fontSize: 13, lineHeight: 19 },
  bar: { borderTopWidth: 2, paddingTop: 6, paddingHorizontal: 12, paddingBottom: 18 },
  close: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  closeText: { ...boldFace, fontSize: 16 },
});
