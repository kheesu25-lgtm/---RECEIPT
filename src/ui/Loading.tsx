import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { fontSize, space, palette } from './tokens.ts';

// 글꼴과 저장한 내용을 읽기 전에도 보여야 해서, 앱 글꼴·테마 없이 기기 글꼴과 기본 색으로 그린다.
const face = Platform.select({ ios: 'Courier', default: 'monospace' });

type Props = { screen?: string; /** 예전 호출과 맞추려고 받지만 쓰지 않는다. */ paper?: string; ink?: string };

/** 앱이 열리는 동안 보이는 화면. 바탕 위에 이름과 롤컷 얼굴, 움직이는 불러오는 중 글자를 띄운다. */
export function Loading({ screen = palette.screen, ink = palette.ink }: Props) {
  // 점이 하나씩 늘어나게 한다. 안 보이는 점도 자리는 차지해 글자가 흔들리지 않는다.
  const [dots, setDots] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => setDots((n) => (n % 3) + 1), 450);
    return () => clearInterval(timer);
  }, []);

  return (
    <View style={[styles.screen, { backgroundColor: screen }]} accessibilityRole="progressbar" accessibilityLabel="불러오는 중">
      {/* 이름은 얼굴 묶음의 오른쪽 끝에, 불러오는 중 글자는 왼쪽 끝에 맞춘다. */}
      <View style={styles.group}>
        <Text style={[styles.title, { color: ink }]}>RECEIPT CUT</Text>
        {/* 얼굴은 글꼴 대신 그림으로 둬서 글꼴을 읽기 전에도 어느 기기에서나 같은 모양이다. 색은 글자색을 따른다. */}
        <Image source={require('../../assets/rollcut.png')} style={[styles.face, { tintColor: ink }]} accessible={false} />
      </View>
      <Text style={[styles.note, { color: ink }]}>
        불러오는 중
        <Text>{'.'.repeat(dots)}</Text>
        <Text style={styles.hidden}>{'.'.repeat(3 - dots)}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.huge, gap: space.xl },
  group: { alignItems: 'flex-end', gap: space.xl },
  title: { fontFamily: face, fontSize: fontSize.title, fontWeight: 'bold', letterSpacing: 1 },
  face: { width: 168, height: 84 },
  note: { fontFamily: face, fontSize: fontSize.body, opacity: 0.6, position: 'absolute', bottom: 72, alignSelf: 'center' },
  hidden: { opacity: 0 },
});