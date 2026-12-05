import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * 화면 맨 위 내용의 시작 높이. 휴대폰은 상태 막대(시계·다이내믹 아일랜드) 높이를 읽어 그 아래에 둔다.
 * 웹은 상태 막대가 없어 화면마다 정한 값을 쓴다.
 */
export const topPad = (web: number) =>
  Platform.OS === 'web' ? web : Math.max(Constants.statusBarHeight + 10, 52);
