import { StyleSheet } from 'react-native';

import { boldFace } from './Chip.tsx';
import { fontSize, space } from './tokens.ts';

/** 영수증 종이 안쪽 좌우 여백 */
export const SIDE = 32;

// 메인 화면(App.tsx)의 모양
export const styles = StyleSheet.create({
  // 높이를 차지하지 않고 아래 도구막대 바로 위에 띄운다.
  toastSpot: { height: 0, zIndex: 200 },
  undoSpot: { position: 'absolute', left: 0, right: 0, bottom: 20, alignItems: 'center', zIndex: 300 },
  undoBox: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, paddingLeft: space.xl, paddingRight: space.xs },
  undoButton: { minHeight: 44, paddingHorizontal: space.lg, justifyContent: 'center' },
  toast: { position: 'absolute', bottom: 10, alignSelf: 'center', borderWidth: 1, paddingVertical: space.md, paddingHorizontal: space.xl },
  tripTitle: { ...boldFace, fontSize: fontSize.strong },
  // 접고 펴는 줄이라 글자는 작아도 누르는 높이는 남긴다.
  preToggle: { minHeight: 32, justifyContent: 'center' },
  preTitle: { fontSize: fontSize.strong },
  unseen: { opacity: 0 },
  screen: { flex: 1 },
  clipBox: { width: '100%', alignItems: 'center', zIndex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingVertical: space.lg, gap: space.md },
  sheet: { width: '86%', maxWidth: 400 },
  padded: { padding: space.xl, gap: space.md },
  // 붙인 사진이 위아래 도구 상자 위로 보이도록 앞에 둔다.
  editFrame: { width: '100%', alignItems: 'center', paddingVertical: space.md, zIndex: 1 },
  head: { paddingTop: space.xxl, paddingHorizontal: SIDE, gap: space.md },
  section: { paddingHorizontal: SIDE, paddingBottom: space.md, gap: space.md },
  foot: { paddingHorizontal: SIDE, paddingBottom: space.xxl, gap: space.md },
  bar: { borderTopWidth: 2, padding: space.lg, gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  /** 꾸미기 메뉴의 같은 크기 네모 2×2 */
  decorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, alignSelf: 'stretch' },
  decorCell: { width: '48.5%', flexGrow: 1 },
});
