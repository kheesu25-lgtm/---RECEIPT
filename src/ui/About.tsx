import { useEffect } from 'react';
import { BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';

import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import { boldFace, mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

/** 앱 실제 화면에서 잘라 형광펜으로 짚은 그림. w·h는 그림 픽셀 크기(비율용). */
type Shot = { source: ImageSourcePropType; w: number; h: number; label: string; /** 화면에 보일 가로 길이 */ width: number };

type Guide = {
  title: string;
  /** **로 감싼 글자는 형광펜으로 짚는다. */
  body: string;
  shot: Shot;
};
const shot = (source: ImageSourcePropType, w: number, h: number, label: string, width: number): Shot => ({ source, w, h, label, width });

const guide: readonly Guide[] = [
  {
    title: '여행 전 · 사전 설정',
    body: '새 여행을 만들고 **사전 설정**에서 출발일과 여행 일수, 일자별 일정, 항공·숙소·티켓 비용, 준비한 현금과 출발 전 환전을 기록해요. 지역명이나 여행 기간은 화면 위에서 수정하고, 일정·사전 비용·준비한 현금 목록에서는 이름을 눌러 **수정**하고(날짜도 바꿀 수 있어요), 줄 옆 **삭제**로 지울 수 있어요. **준비물**은 항목을 눌러 체크하고, 이름을 바꾸려면 오른쪽 ×로 지운 뒤 다시 추가해요.',
    shot: shot(require('../../assets/guide/pre.png'), 1062, 1056, '사전 설정 화면', 300),
  },
  {
    title: '여행 중 · 우리의 영수증',
    body: '일차 탭에서 일정과 지출을 한 장에 남겨요. **+ 기록**으로 지출과 환전을 입력하고, 일차 탭 위쪽 **지출 상세보기**에서 그날 내역을 봐요. **전체** 탭은 사전비용부터 TRIP TOTAL까지 한 장으로 이어 보여줘요. 환전 줄에는 낸 돈과 환율(엔은 ¥100 = ₩930처럼)이 이름 밑에 같이 나와요. 영수증 본문에서 일정이나 지출·환전 줄을 누르고 **수정**을 고르면 시각, 이름, 금액, 현금·카드, 항목, 면세 표시를 바꿀 수 있어요. 방문 위치는 **동선 보기**에서 고쳐요. 지운 내역은 화면 아래 **되돌리기**로 5초 안에 복원할 수 있어요. 카드 결제는 지출에 들어가고 현금 잔액은 그대로예요.',
    shot: shot(require('../../assets/guide/during.png'), 640, 188, '남은 현금과 지출 상세보기', 332),
  },
  {
    title: '영수증 오리고 사진 붙이기',
    body: '**+ 기록**의 **영수증 찍기**나 **영수증 사진에서 가져오기**로 영수증을 가져온 뒤 **상호와 합계 줄**을 오려 붙여요. 사진 여러 장으로 된 긴 영수증은 **긴 영수증**으로 가져오면 하나로 이어 붙여요. 점선 안의 조각이나 **영수증 갤러리**에서 사진을 누르면 원본이 열려요. **영수증 편집**으로 조각을 다시 오리거나 상호·금액을 고칠 수 있어요. 뒷면에 붙인 관련 사진은 사진을 눌러 본문에 붙이거나 빼고, 보관한 사진을 삭제할 수도 있어요.',
    shot: shot(require('../../assets/guide/cut.png'), 640, 350, '오려 붙인 상호와 합계 줄', 300),
  },
  {
    title: '동선 보기',
    body: '일차별로 방문 장소와 시각을 순서대로 봐요. **위치를 저장한 기록**은 지도에 찍혀요. 지도는 인터넷이 필요하고, 목록은 오프라인에서도 봐요.',
    shot: shot(require('../../assets/guide/visits.png'), 1038, 1270, '동선 보기 화면', 220),
  },
  {
    title: '여행 후 · 총 정산',
    body: '**여행 전체 경비와 남은 현금**을 확인해요. 사전 비용은 원화와 엔화 소계로 나뉘고, 일자별 내역에서 환전은 +, 지출은 −로 보여요.',
    shot: shot(require('../../assets/guide/total.png'), 1062, 771, '총 정산 화면', 300),
  },
  {
    title: '여행 후 · 정리와 내보내기',
    body: '총 정산 화면 아래에서 여행을 정리해요. 지출에는 **항목**을 골라 두거나 **+ 직접 적기**로 내 항목을 만들 수 있고, 총 정산의 **항목별 지출**에 항목마다 현금·카드 금액이 나와요. 지출을 고칠 때 **면세 영수증**을 눌러 두면 **면세 영수증** 목록과 합계로 모여요. **추억 품목**(라멘 3그릇처럼, 경비에는 더하지 않아요)과 별점·**한 줄 총평**도 적을 수 있어요. **총 경비 명세서**는 **PDF·Excel·CSV**로 내려받아요. PDF는 글자를 선택하고 검색할 수 있어요. Excel에는 일자별 상세, 면세 영수증, 추억·총평 시트가 따로 들어가요. 여행 목록의 **여행 백업·복원**에서는 백업할 여행을 골라 기록과 사진을 파일 하나로 저장하고 다시 불러올 수 있어요.',
    shot: shot(require('../../assets/guide/export.png'), 1062, 845, '정리와 내보내기', 300),
  },
  {
    title: '친구와 나눠 내기',
    body: '**여행 편집**에서 **친구 추가 · 나눠 내기**를 열어요. 여기서 친구를 추가하고 지출을 나눠 기록해요. **이름 저장**으로 내 이름을 고칠 수 있고, 이름은 이 여행에만 적용돼요. 나눠 낸 지출에 포함되지 않은 친구는 목록에서 삭제할 수 있어요. 지출 합계에는 내 몫을 더해요. 남은 현금에는 내 지갑에서 실제로 나간 돈을 반영해요.',
    shot: shot(require('../../assets/guide/friends.png'), 1170, 639, '여행 편집 메뉴', 300),
  },
  {
    title: '꾸미기와 공유',
    body: '**꾸미기**에서 사진, 테이프, 형광펜, 별점, 텍스트 이모티콘으로 영수증을 꾸며요. 이미 붙인 요소는 **붙인 요소 편집**을 연 뒤 요소를 눌러 위치나 모양을 바꾸거나 지울 수 있어요. **공유**에서는 금액을 가리고 저장하거나, 갤러리 사진 위에 영수증을 붙일 수 있어요.',
    shot: shot(require('../../assets/guide/decor.png'), 1170, 895, '꾸미기 메뉴', 300),
  },
  {
    title: '위젯 미리보기',
    body: '나의 여행에서 앱 테마가 적용된 **롤컷 위젯**을 볼 수 있어요. 실제 홈 화면·잠금화면 위젯은 위젯이 포함된 설치용 앱에서 추가해요.',
    shot: shot(require('../../assets/guide/widget.png'), 492, 490, '롤컷 소형 위젯', 200),
  },
];
const HIGHLIGHT = '#FFE066';

/** `**글자**`는 형광펜 바탕을 깐다. */
function Body({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <Text style={[styles.body, { color: theme.ink }]}>
      {/* 한 문장을 한 줄에서 시작하게 문장마다 줄을 바꾼다. */}
      {text.replace(/\.\s+/g, '.\n').split('**').map((part, i) => (
        i % 2 === 1
          ? <Text key={i} style={[styles.mark, { backgroundColor: HIGHLIGHT }]}>{part}</Text>
          : part
      ))}
    </Text>
  );
}

/** 앱 화면에서 잘라 형광펜으로 짚은 그림. 그림 파일의 크기와 상관없이 정한 가로 길이에 비율을 맞춘다. */
function Shot({ shot }: { shot: Shot }) {
  const theme = useTheme();
  return (
    <View style={[styles.shot, { borderColor: theme.muted, maxWidth: shot.width, aspectRatio: shot.w / shot.h }]}>
      <Image accessibilityLabel={shot.label} source={shot.source} resizeMode="contain" style={styles.shotImage} />
    </View>
  );
}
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
          {guide.map(({ title, body, shot }, i) => (
            <View key={title} style={styles.item}>
              <Rule />
              <View style={styles.head}>
                <View style={[styles.num, { backgroundColor: theme.accent }]}>
                  <Text style={[styles.numText, { color: theme.onAccent }]}>{i + 1}</Text>
                </View>
                <Ink accessibilityRole="header" style={[styles.title, { color: theme.accent }]}>{title}</Ink>
              </View>
              <Shot shot={shot} />
              <Body text={body} />
            </View>
          ))}
          <Rule />
          <Ink muted style={receipt.center}>여행 기록과 사진은 사용 중인 기기에 저장돼요.</Ink>
          <Body text="여행 목록의 **여행 백업·복원**에서 전체 여행과 원본 사진을 ZIP 파일로 저장해요. 다른 기기나 브라우저에서는 **백업에서 복원**을 눌러 기존 여행 목록에 추가할 수 있어요." />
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
  paper: { padding: 16, gap: 10 },
  item: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numText: { ...boldFace, fontSize: 13 },
  title: { ...boldFace, flex: 1, fontSize: 18 },
  // 소제목과 구분되게 본문은 작고 가볍게, 줄 사이를 넓힌다.
  // 웹은 낱말 중간에서 끊지 않는다. 휴대폰은 기본 줄바꿈을 따른다.
  body: { fontFamily: mono, fontSize: 13, lineHeight: 22, ...(Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as object) : null) },
  mark: { ...boldFace, fontFamily: mono, color: '#111' },
  shot: { width: '100%', alignSelf: 'center', borderWidth: 1 },
  shotImage: { width: '100%', height: '100%' },
  bar: { borderTopWidth: 2, paddingTop: 6, paddingHorizontal: 12, paddingBottom: 18 },
  close: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  closeText: { ...boldFace, fontSize: 16 },
});
