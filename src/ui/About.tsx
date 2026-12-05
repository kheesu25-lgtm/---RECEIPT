import { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import { boldFace, mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

const guide: readonly (readonly [string, string])[] = [
  ['여행 만들기', '+ 새 여행 추가로 시작합니다. 여행의 ▼에서 지금 여행 등록, 고정, 삭제를 합니다. 고정한 여행은 앱을 열면 바로 보입니다.'],
  ['가져간 돈·환전', '+ 기록 → 지출·사전비용·가져간 돈·환전 입력. 환율을 적으면 원화가 계산되고, 남은 현금이 위에 늘 보입니다.'],
  ['지출 남기기', '날짜와 금액, 현금·카드를 직접 적습니다. 카드는 청구된 원화를 나중에 적을 수 있습니다. 항공·숙소·티켓은 사전비용에 모입니다.'],
  ['영수증 오려 붙이기', '영수증 찍기 → 영수증 범위 잡기 → 상호 줄과 합계 줄에 네모 그리기. 상호와 금액은 조각을 보며 직접 적습니다. 붙인 영수증을 누르면 전체 사진이 열립니다.'],
  ['영수증 갤러리', '찍은 뒤 저장만 하거나 휴대폰 사진을 불러와 두고, 아래 갤러리에서 나중에 편집합니다. 찍은 날짜와 시각이 보입니다.'],
  ['일차와 일정', '위의 일차 탭 옆 +로 날을 늘립니다. 여행 제목과 일자는 자유롭게 적고, 갈 곳은 일정으로 남깁니다.'],
  ['꾸미기', '마스킹 테이프, 형광펜, 사진과 투명 스티커, 텍스트 이모티콘으로 꾸밉니다. 자주 쓰는 이모티콘은 단축어로 등록합니다.'],
  ['영수증 테마', '꾸미기에서 컬러·흑백·하프톤을 고릅니다. 컬러는 포인트·글씨·종이 색을 바꿀 수 있고, 카드 결제를 따로 볼 수도 있습니다.'],
  ['친구와 나눠 내기', '여행 편집 → 친구 추가. 지출에는 내 몫만 더하고, 주고받을 돈을 정산해 줍니다.'],
  ['공유', '하루, 전체 여행, 최종 경비를 긴 영수증 PNG로 저장합니다. 스티커로 붙여넣기에서 갤러리 사진 위에 영수증을 올릴 수 있습니다. 금액은 숨길 수 있습니다.'],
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
          <Ink style={receipt.center}>영수증을 오려 붙여 만드는 일본 여행일지입니다.</Ink>
          <Ink muted style={receipt.center}>현금을 얼마나 썼는지 바로 보고, 여행을 긴 영수증 한 장으로 남깁니다.</Ink>
          <Rule />
          {guide.map(([title, body], i) => (
            <View key={title} style={styles.item}>
              <Ink style={[styles.title, { color: theme.accent }]}>{`${i + 1}. ${title}`}</Ink>
              <Ink style={styles.body}>{body}</Ink>
            </View>
          ))}
          <Rule />
          <Ink muted style={receipt.center}>{'지금은 일본 여행(엔화)용입니다. 기록과 사진은 이 기기에만 저장되고 밖으로 보내지 않습니다. 백업 기능은 아직 없습니다.'}</Ink>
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
