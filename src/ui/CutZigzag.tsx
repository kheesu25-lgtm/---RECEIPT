import { Image, StyleSheet, View } from 'react-native';

export const CUT_TOOTH = 12;
/** 톱니 높이. 12 너비의 삼각형을 45도로 세운 사각형 한쪽 절반으로 얻는다. */
export const CUT_EDGE = CUT_TOOTH / 2;

const DIAMOND = CUT_TOOTH / Math.SQRT2;

type Props = {
  uri: string;
  /** 조각 전체 폭 */
  width: number;
  /** 톱니가 시작되는 줄의 조각 안 위치(위에서부터) */
  top: number;
  /** 원본 그림이 조각 안에서 놓인 위치와 크기 */
  imageTop: number;
  imageWidth: number;
  imageHeight: number;
};

/**
 * 잘린 조각의 아래쪽 톱니. 톱니 사이는 배경이 아니라 진짜로 비게 오려 내서, 투명 조각에서도 뚫려 보인다.
 * 톱니 하나는 45도 돌린 사각형이 가린 그림을 다시 -45도 돌려 놓은 것으로, 아래로 뾰족한 삼각형이 된다.
 */
export function CutZigzag({ uri, width, top, imageTop, imageWidth, imageHeight }: Props) {
  const count = Math.max(0, Math.ceil(width / CUT_TOOTH));
  return (
    <View pointerEvents="none" style={[styles.row, { top, width }]}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.tooth}>
          <View style={styles.diamond}>
            <View style={styles.plane}>
              <Image
                source={{ uri }}
                resizeMode="stretch"
                style={{
                  position: 'absolute',
                  width: imageWidth,
                  height: imageHeight,
                  left: -i * CUT_TOOTH,
                  top: imageTop - top + CUT_EDGE,
                }}
              />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, height: CUT_EDGE, flexDirection: 'row', overflow: 'hidden' },
  tooth: { width: CUT_TOOTH, height: CUT_EDGE, overflow: 'hidden', flexShrink: 0 },
  // 정사각형의 중심을 톱니 위쪽 가운데에 두고 45도 돌리면, 아래 절반이 아래로 뾰족한 삼각형이다.
  diamond: {
    position: 'absolute', width: DIAMOND, height: DIAMOND, left: CUT_TOOTH / 2 - DIAMOND / 2, top: -DIAMOND / 2,
    overflow: 'hidden', transform: [{ rotate: '45deg' }],
  },
  // 사각형 안에서 -45도로 되돌려, 그림이 똑바로 보이게 한다. 한 변이 톱니 너비인 평면이 사각형 중심에 놓인다.
  plane: {
    position: 'absolute', width: CUT_TOOTH, height: CUT_TOOTH, left: DIAMOND / 2 - CUT_TOOTH / 2, top: DIAMOND / 2 - CUT_TOOTH / 2,
    transform: [{ rotate: '-45deg' }],
  },
});
