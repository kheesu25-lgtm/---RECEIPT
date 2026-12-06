import { Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, fillMaxSize, fillMaxWidth, height, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { initialWidgetSnapshot, type WidgetSnapshot } from './snapshot.ts';

/**
 * 안드로이드 위젯은 레이아웃 하나로 홈 화면(2×2)과 잠금화면(큰 칸)에 쓴다. 크기별로 갈라지지 않고
 * 위젯이 커지면 위·가운데·아래 세 덩어리 사이가 벌어진다. 위젯 안에서 크기를 읽는 방법이 없어서 글자 크기는 고정이다.
 */
function MiniReceipt(props: WidgetSnapshot) {
  'widget';
  const rows = [['가져간 돈', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <Column modifiers={[fillMaxSize(), background(props.paper), paddingAll(10)]} verticalArrangement="spaceBetween">
      <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
        <Text color={props.ink} style={{ fontSize: 12, fontWeight: 'bold' }}>남은 현금</Text>
        <Text color={props.accent} style={{ fontSize: 11 }}>(@・ω・)ノ</Text>
      </Row>
      <Column modifiers={[fillMaxWidth()]}>
        <Row modifiers={[fillMaxWidth()]} horizontalArrangement="start">
          <Text color={props.accent} maxLines={1}
            style={{ fontSize: props.cash.length > 9 ? 20 : 26, fontFamily: 'monospace', fontWeight: 'bold' }}>{props.cash}</Text>
        </Row>
        <Text color={props.ink} maxLines={1} style={{ fontSize: 8 }}>- - - - - - - - - - - - - - - - - - - -</Text>
        {rows.map(([label, value]) => (
          <Row key={label} modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
            <Text color={props.ink} style={{ fontSize: 12 }}>{label}</Text>
            <Text color={props.ink}
              maxLines={1} style={{ fontSize: 12, fontFamily: 'monospace', fontWeight: 'bold' }}>{value}</Text>
          </Row>
        ))}
      </Column>
      <Button {...{ target: 'receiptcut.capture' }} modifiers={[fillMaxWidth(), height(36)]}
        colors={{ containerColor: props.accent, contentColor: props.onAccent }}>
        <Text color={props.onAccent} style={{ fontSize: 12, fontWeight: 'bold' }}>영수증 찍기</Text>
      </Button>
    </Column>
  );
}

export default createWidget('MiniReceipt', MiniReceipt, initialWidgetSnapshot);
