import { useEffect } from 'react';
import { BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';

import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import { boldFace, mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { fontSize, space, radius, palette } from './tokens.ts';

/** 앱 실제 화면(흑백 테마)에서 잘라 노란 상자로 짚은 그림. w·h는 그림 픽셀 크기(비율용). */
type Shot = { source: ImageSourcePropType; w: number; h: number; label: string; /** 화면에 보일 가로 길이 */ width: number };

type Guide = {
  title: string;
  /** **로 감싼 글자는 형광펜으로 짚는다. 문장마다 줄을 바꾸고, 빈 줄(\n\n)은 문단을 나눈다. */
  body: string;
  /** 한눈에 알 수 있는 화면은 그림을 붙이지 않는다. */
  shot?: Shot;
};
const shot = (source: ImageSourcePropType, w: number, h: number, label: string, width: number): Shot => ({ source, w, h, label, width });

/** 헷갈리는 부분만, 쓰는 순서대로 적는다. */
const guide: readonly Guide[] = [
  {
    title: '여행 만들기와 사전 설정',
    body: '**+ 새 여행 추가**를 누르면 뜨는 창에서 제목, 출발일, 일수를 적어요.\n적은 값으로 일차 탭이 만들어져요.\n\n날짜를 바꾸고 싶으면 **사전 설정**의 **출발일·여행 일수 설정**을 눌러요.\n일정, 사전 비용, 준비한 현금, 환전도 이 화면에서 적어요.\n목록의 이름을 누르면 고칠 수 있고, 줄 옆 **삭제**로 지워요.',
    shot: shot(require('../../assets/guide/pre.png'), 1448, 1376, '사전 설정 화면', 300),
  },
  {
    title: '영수증 가져오기',
    body: '영수증 화면 아래 **+ 기록**을 눌러요.\n종이 영수증은 **영수증 찍기**나 **영수증 사진에서 가져오기**로 불러와요.\n\n사진이 없으면 **지출·환전 입력**에 직접 적어요.\n일정과 **가챠 · 크레인 뽑기**도 같은 곳에서 더해요.',
    shot: shot(require('../../assets/guide/record.png'), 1560, 1140, '기록 메뉴', 300),
  },
  {
    title: '상호와 합계 오리기',
    body: '가져온 사진에서 **상호 줄**과 **합계 줄**을 오려요.\n남기고 싶은 메뉴나 물건이 있으면 **품목 줄**로 따로 오려요.\n품목은 최대 5개까지 오리고, 이름을 적어 둘 수 있어요.\n\n오린 조각은 지출 줄 아래에 점선 상자로 붙어요.\n\n조각을 누르면 원본 사진이 열려요.\n잘못 오렸으면 **영수증 편집**에서 다시 오려요.\n사진 여러 장짜리 긴 영수증은 **긴 영수증**으로 가져오면 하나로 이어 붙어요.\n\n일단 앞부분만 찍어 두어도 돼요.\n나중에 원본 사진을 열어 **이어서 찍기**로 뒷부분을 더하고, **영수증 합치기**로 길게 이어 붙여요.',
    shot: shot(require('../../assets/guide/cut.png'), 1448, 477, '오려 붙인 상호와 합계', 300),
  },
  {
    title: '남은 현금 읽는 법',
    body: '큰 숫자는 준비한 현금에서 쓴 현금을 뺀 **남은 현금**이에요.\n카드로 낸 돈은 지출에는 들어가지만 남은 현금은 줄이지 않아요.\n\n일차 탭의 **지출 상세보기**를 열면 그날 내역과 누적 합계가 나와요.\n줄을 지우면 화면 아래 **되돌리기**가 5초 동안 떠요.',
    shot: shot(require('../../assets/guide/during.png'), 1560, 332, '남은 현금과 지출 상세보기', 332),
  },
  {
    title: '친구와 나눠 낼 때',
    body: '먼저 **여행 편집**의 **친구 추가 · 나눠 내기**에서 친구를 등록해요.\n그다음 지출을 적을 때 낸 사람과 나눌 사람을 골라요.\n\n지출 합계에는 **내 몫**만 더해요.\n내 지갑에서 친구 몫까지 냈다면 **친구 몫 대신 낸 현금**에 따로 보여요.\n**지금까지 정산**에서는 고른 날과 사전 비용만 골라 합계를 봐요.',
    shot: shot(require('../../assets/guide/detail.png'), 1560, 1212, '친구 몫 대신 낸 현금과 지금까지 정산', 332),
  },
  {
    title: '동선과 위치',
    body: '**영수증 찍기**로 찍으면 찍은 곳의 위치가 함께 저장돼요.\n위치를 허용하지 않으면 사진만 저장돼요.\n\n저장된 위치는 일차별로 시각 순서대로 동선에 나와요.\n**1일차 지도 열기**로 한 번에 보고, 지도를 볼 때만 인터넷이 필요해요.\n\n사진 없이 직접 적은 지출에는 위치가 없어요.\n**위치 등록**을 누르면 동선에 올라가요.',
    shot: shot(require('../../assets/guide/visits.png'), 1544, 1862, '동선 보기', 300),
  },
  {
    title: '항목과 면세 챙기기',
    body: '지출을 적거나 고칠 때 **항목**(식비, 교통, 쇼핑 등)을 골라 두면 총 정산의 **항목별 지출**에 모여요.\n목록에 없으면 **+ 직접 적기**로 내 항목을 만들어요.\n\n**면세**를 켠 지출은 총 정산 아래 면세 영수증 목록에 따로 모여요.\n출국 전에 빠뜨린 게 없는지 확인해요.',
    shot: shot(require('../../assets/guide/total.png'), 1464, 1488, '항목별 지출', 300),
  },
  {
    title: '내보내기와 백업',
    body: '총 정산 맨 아래에서 **PDF · Excel · CSV**로 명세서를 받아요.\n지출은 그 나라 돈으로, 원화는 환전 줄에만 적혀요.\n\n여행 목록의 **여행 백업·복원**은 기록과 사진을 파일 하나로 묶어요.\n기기를 바꾸거나 앱을 지우기 전에 꼭 저장해요.',
    shot: shot(require('../../assets/guide/export.png'), 1464, 576, '명세서 내보내기', 300),
  },
  {
    title: '공유할 범위 고르기',
    body: '영수증 화면 오른쪽 위 **공유**를 누르면 무엇을 내보낼지 골라요.\n**선택한 하루**와 **전체 여행**은 영수증 그림 그대로 내보내요.\n**꾸민 일정 영수증 저장**은 일정과 오려 둔 영수증 줄을 시각 순서대로 담고, 붙인 **꾸민 요소**도 함께 담아 저장해요.\n**소비**와 **일정**은 각각 지출만, 일정만 담아요.\n\n금액을 보이고 싶지 않으면 **금액 숨기기**를 켜고 내보내요.',
    shot: shot(require('../../assets/guide/share.png'), 1560, 1140, '공유 메뉴', 300),
  },
  {
    title: '꾸미기와 포인트 색',
    body: '**꾸미기**에서 사진, 텍스트 이모티콘, 별점, 마스킹 테이프를 붙이고 형광펜 칠하기로 줄을 짚어요.\n이미 붙인 건 **붙인 요소 편집**을 열고 눌러서 옮기거나 지워요.\n\n**테마·표시 설정**에서는 포인트 색을 고르고, 사진에 포인트 색을 입힐 수 있어요.\n흑백·컬러·망점 표시도 여기서 바꿔요.',
    shot: shot(require('../../assets/guide/decor.png'), 1560, 1132, '꾸미기 메뉴', 300),
  },
  {
    title: '홈 화면 위젯',
    body: '나의 여행의 **위젯 미리보기**에서 모양을 먼저 봐요.\n실제 위젯은 위젯이 들어 있는 설치용 앱에서 홈 화면에 추가해요.\n가로형(4×2) 위젯에는 영수증 찍기 단추가 오른쪽에 있어요.',
    shot: shot(require('../../assets/guide/widget.png'), 1544, 1748, '위젯 미리보기', 260),
  },
];
const HIGHLIGHT = palette.highlight;

/** `**글자**`는 형광펜 바탕을 깐다. */
function Body({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <Text style={[styles.body, { color: theme.ink }]}>
      {/* 한 문장을 한 줄에서 시작하게 문장마다 줄을 바꾼다. */}
      {text.replace(/\.[ ]+/g, '.\n').split('**').map((part, i) => (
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
              {shot ? <Shot shot={shot} /> : null}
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
  help: { width: 32, height: 32, borderRadius: radius.lg, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  helpText: { ...boldFace, fontSize: fontSize.strong },
  cover: { zIndex: 20 },
  content: { width: '100%', maxWidth: 400, alignSelf: 'center', padding: space.xl, paddingTop: topPad(40) },
  paper: { padding: space.xl, gap: space.lg },
  item: { gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  num: { width: 24, height: 24, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  numText: { ...boldFace, fontSize: fontSize.body },
  title: { ...boldFace, flex: 1, fontSize: fontSize.strong },
  // 소제목과 구분되게 본문은 작고 가볍게, 줄 사이를 넓힌다.
  // 웹은 낱말 중간에서 끊지 않는다. 휴대폰은 기본 줄바꿈을 따른다.
  body: { fontFamily: mono, fontSize: fontSize.body, lineHeight: 22, ...(Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as object) : null) },
  mark: { ...boldFace, fontFamily: mono, color: palette.ink },
  shot: { width: '100%', alignSelf: 'center', borderWidth: 1 },
  shotImage: { width: '100%', height: '100%' },
  bar: { borderTopWidth: 2, paddingTop: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xl },
  close: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  closeText: { ...boldFace, fontSize: fontSize.strong },
});
