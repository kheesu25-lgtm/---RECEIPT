import { StyleSheet } from 'react-native';

import { boldFace } from './Chip.tsx';

/** 영수증 종이 안쪽 좌우 여백 */
export const SIDE = 32;

// 메인 화면(App.tsx)의 모양
export const styles = StyleSheet.create({
  // 높이를 차지하지 않고 아래 도구막대 바로 위에 띄운다.
  toastSpot: { height: 0, zIndex: 200 },
  undoSpot: { position: 'absolute', left: 0, right: 0, bottom: 20, alignItems: 'center', zIndex: 300 },
  undoBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, paddingLeft: 16, paddingRight: 4 },
  undoButton: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  toast: { position: 'absolute', bottom: 10, alignSelf: 'center', borderWidth: 1, paddingVertical: 8, paddingHorizontal: 16 },
  tripTitle: { ...boldFace, fontSize: 17 },
  // 접고 펴는 줄이라 글자는 작아도 누르는 높이는 남긴다.
  preToggle: { minHeight: 32, justifyContent: 'center' },
  preTitle: { fontSize: 16 },
  unseen: { opacity: 0 },
  screen: { flex: 1 },
  clipBox: { width: '100%', alignItems: 'center', zIndex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingVertical: 12, gap: 8 },
  sheet: { width: '86%', maxWidth: 400 },
  padded: { padding: 16, gap: 8 },
  // 붙인 사진이 위아래 도구 상자 위로 보이도록 앞에 둔다.
  editFrame: { width: '100%', alignItems: 'center', paddingVertical: 8, zIndex: 1 },
  head: { paddingTop: 24, paddingHorizontal: SIDE, gap: 8 },
  section: { paddingHorizontal: SIDE, paddingBottom: 8, gap: 8 },
  foot: { paddingHorizontal: SIDE, paddingBottom: 24, gap: 8 },
  bar: { borderTopWidth: 2, padding: 10, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  /** 꾸미기 메뉴의 같은 크기 네모 2×2 */
  decorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignSelf: 'stretch' },
  decorCell: { width: '48.5%', flexGrow: 1 },
});
