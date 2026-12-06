import { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import { boldFace, mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

const guide: readonly (readonly [string, string])[] = [
  ['여행 전 · 사전 설정', '여행 목록에서 새 여행을 만들거나 기존 여행을 선택하세요. 사전 설정에서 출발일과 여행 일수, 일자별 일정, 항공·숙소·티켓 비용, 가져간 현금과 출발 전 환전을 기록할 수 있어요.'],
  ['여행 중 · 우리의 영수증', '일차 탭에서 일정과 지출을 한 장에 남겨요. + 기록에서 현금·카드 지출과 환전을 입력하고, 지출 상세보기에서 최근 내역을 먼저 확인할 수 있어요. 카드 결제는 지출에 포함되고 현금 잔액은 그대로예요.'],
  ['영수증을 오리고 사진 붙이기', '영수증을 찍거나 갤러리에서 고른 뒤 상호와 합계 줄을 오려 붙여요. 상호와 금액은 조각을 보며 입력해요. 붙인 조각을 누르면 원본이 열려요. 뒷면에 관련 사진을 보관하고, 고른 사진을 본문에 붙일 수도 있어요.'],
  ['동선 보기', '일차별로 방문 장소와 시각을 순서대로 봐요. 위치를 저장한 기록은 지도에 찍혀요. 지도에는 인터넷 연결이 필요하고, 저장된 목록은 오프라인에서도 볼 수 있어요.'],
  ['여행 후 · 총 정산', '여행 전체 경비와 남은 현금을 확인해요. 사전 비용은 원화와 엔화 소계로 나뉘고, 일자별 상세에는 상호·현금/카드·금액이 표시돼요. 환전은 +, 지출은 −로 보여요.'],
  ['친구와 나눠 내기', '여행 편집에서 친구를 추가하면 지출을 나눠 기록할 수 있어요. 지출 합계에는 내 몫을 더하고, 남은 현금에는 내 지갑에서 실제로 나간 돈을 반영해요.'],
  ['꾸미기와 공유', '사진, 테이프, 형광펜, 별점, 텍스트 이모티콘으로 영수증을 꾸며요. 이미 붙인 것은 꾸미기 → 붙인 요소 편집에서 고쳐요. 공유에서는 금액을 가리거나 SNS용으로 자르고, 영수증을 사진 위에 붙여 저장할 수 있어요.'],
  ['위젯 미리보기', '나의 여행에서 앱 테마가 적용된 롤컷 위젯을 볼 수 있어요. 실제 홈 화면 위젯은 위젯이 포함된 설치용 앱에서 추가할 수 있어요.'],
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
          <Ink style={receipt.center}>영수증을 오려 붙여 만드는 일본 여행일지</Ink>
          <Ink muted style={receipt.center}>일정과 지출, 그날의 사진을 영수증 한 장에 남겨요.</Ink>
          <Rule />
          {guide.map(([title, body]) => (
            <View key={title} style={styles.item}>
              <Ink accessibilityRole="header" style={[styles.title, { color: theme.accent }]}>{title}</Ink>
              <Ink style={styles.body}>{body}</Ink>
            </View>
          ))}
          <Rule />
          <Ink muted style={receipt.center}>여행 기록과 사진은 사용 중인 기기에 저장돼요. 앱 내 백업은 아직 지원하지 않아요.</Ink>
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
