import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { VisitPoint } from '../domain/visits.ts';
import { Chip } from './Chip.tsx';
// 확장자를 빼야 웹에서 currentPoint.web.ts가 선택된다.
import { currentPoint } from './currentPoint';
import PointPicker from './PointPicker.tsx';
import { Ink } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { space } from './tokens.ts';

/** 방문 한 곳의 위치를 등록·수정·삭제한다. 지금 위치를 읽거나 지도를 눌러 고른다. */
export function PointEditor({ point, start, onSave, onClose }: {
  point?: VisitPoint;
  /** 지도를 처음 열 때 보여 줄 곳. 없으면 일본 전체 */
  start?: VisitPoint;
  onSave: (point: VisitPoint | undefined) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [picking, setPicking] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState('');
  // 지도가 다시 만들어지지 않도록 처음 위치는 값이 같으면 그대로 둔다.
  const pickerStart = useMemo(() => point ?? start, [point?.latitude, point?.longitude, start?.latitude, start?.longitude]);

  const locate = async () => {
    setLocating(true);
    setNote('');
    const found = await currentPoint();
    setLocating(false);
    if (found) onSave(found);
    else setNote('지금 위치를 읽지 못했어요. 위치 권한을 확인하거나 지도에서 골라 주세요.');
  };

  return (
    <View style={[styles.box, { borderColor: theme.muted }]}>
      <View style={styles.chips}>
        <Chip label={locating ? '위치 읽는 중…' : '지금 위치로 등록'} selected={false} onPress={() => { void locate(); }} />
        <Chip label={picking ? '지도 접기' : '지도에서 위치 고르기'} selected={picking} onPress={() => setPicking((open) => !open)} />
        {point && <Chip label="위치 지우기" selected={false} onPress={() => onSave(undefined)} />}
        <Chip label="닫기" selected={false} onPress={onClose} />
      </View>
      {picking && (
        <>
          <Ink muted>지도를 눌러 위치를 고르면 바로 저장돼요.</Ink>
          <PointPicker start={pickerStart} accent={theme.accent}
            onPick={async (latitude, longitude) => { onSave({ latitude, longitude }); }}
            dom={{ style: styles.picker, scrollEnabled: false }} />
        </>
      )}
      {!!note && <Ink style={{ color: theme.error }}>{note}</Ink>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, padding: space.md, gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  picker: { width: '100%', height: 300, flex: 0 },
});
