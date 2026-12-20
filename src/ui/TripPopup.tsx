import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import type { TripCard } from '../domain/shelf.ts';
import { boldFace } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

type Props = {
  card: TripCard;
  /** 지우지 못했으면 false */
  onDelete: () => Promise<boolean>;
  onClose: () => void;
};

/** 여행을 지우기 전에 한 번 더 확인하는 창 */
export function TripPopup({ card, onDelete, onClose }: Props) {
  const theme = useTheme();
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const title = card.title || '제목 없는 여행';

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!deleting) onClose();
      return true;
    });
    return () => back.remove();
  }, [deleting, onClose]);

  const remove = async () => {
    setDeleting(true);
    setFailed(false);
    if (await onDelete()) return onClose();
    setDeleting(false);
    setFailed(true);
  };

  const button = (label: string, onPress: () => void, color?: string) => (
    <Pressable
      accessibilityRole="button"
      disabled={deleting}
      onPress={onPress}
      style={[styles.button, { borderColor: color ?? theme.accent }, !!color && { backgroundColor: color }]}
    >
      <Ink style={[styles.buttonText, !!color && { color: theme.onAccent }]}>{label}</Ink>
    </Pressable>
  );

  return (
    <View style={[StyleSheet.absoluteFill, styles.cover]}>
      <Pressable accessibilityLabel="창 닫기" disabled={deleting} onPress={onClose} style={[StyleSheet.absoluteFill, styles.dim]} />
      <View accessibilityViewIsModal style={[styles.paper, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[styles.title, { color: theme.accent }]}>여행을 삭제할까요?</Ink>
        <Ink style={receipt.center}>{`'${title}'의 기록·일정·사진이 모두 지워집니다.`}</Ink>
        <Ink style={[receipt.center, { color: theme.error }]}>삭제하면 되돌릴 수 없습니다.</Ink>
        {failed && <Ink style={[receipt.center, { color: theme.error }]}>삭제하지 못했습니다. 다시 눌러 주세요</Ink>}
        {button(deleting ? '삭제 중…' : '삭제하기', remove, theme.error)}
        {button('취소', onClose)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { zIndex: 20, justifyContent: 'center', padding: space.xxl },
  dim: { backgroundColor: palette.scrim },
  paper: { width: '100%', maxWidth: 320, alignSelf: 'center', borderWidth: 1, padding: space.xl, gap: space.md },
  title: { ...boldFace, fontSize: fontSize.strong, textAlign: 'center' },
  button: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  buttonText: { ...boldFace, fontSize: fontSize.body },
});
