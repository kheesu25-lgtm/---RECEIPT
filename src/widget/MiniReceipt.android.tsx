import { Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { initialWidgetSnapshot, type WidgetSnapshot } from './snapshot.ts';

/**
 * 아이폰 홈 화면의 소형 배치. 안드로이드 홈 화면과 이 위젯을 지원하는 잠금화면 호스트에서 함께 쓴다.
 */
function MiniReceipt(props: WidgetSnapshot) {
  'widget';
  const rows = [['준비한 현금', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <Button {...{ target: 'receiptcut.capture' }} modifiers={[fillMaxSize()]}
      colors={{ containerColor: props.paper, contentColor: props.ink }}>
      <Column modifiers={[fillMaxSize(), paddingAll(9)]} verticalArrangement="spaceBetween">
        <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
          <Text color={props.ink} style={{ fontSize: 11, fontWeight: 'bold' }}>남은 현금</Text>
          <Text color={props.accent} style={{ fontSize: 10 }}>(@・ω・)ノ</Text>
        </Row>
        <Column modifiers={[fillMaxWidth()]}>
          <Row modifiers={[fillMaxWidth()]} horizontalArrangement="start">
            <Text color={props.accent} maxLines={1}
              style={{ fontSize: props.cash.length > 9 ? 18 : 24, fontFamily: 'monospace', fontWeight: 'bold' }}>{props.cash}</Text>
          </Row>
          <Text color={props.ink} maxLines={1} style={{ fontSize: 8 }}>- - - - - - - - - - - - - - - - - - - -</Text>
          {rows.map(([label, value]) => (
            <Row key={label} modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
              <Text color={props.ink} style={{ fontSize: 11 }}>{label}</Text>
              <Text color={props.ink}
                maxLines={1} style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 'bold' }}>{value}</Text>
            </Row>
          ))}
        </Column>
        <Column modifiers={[fillMaxWidth(), height(30), cornerRadius(10), background(props.accent)]}
          horizontalAlignment="center" verticalArrangement="center">
          <Text color={props.onAccent} style={{ fontSize: 12, fontWeight: 'bold' }}>영수증 찍기</Text>
        </Column>
      </Column>
    </Button>
  );
}

export default createWidget('MiniReceipt', MiniReceipt, initialWidgetSnapshot);
