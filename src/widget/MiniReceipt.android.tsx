import { Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, fillMaxSize, fillMaxWidth, height, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { initialWidgetSnapshot, type WidgetSnapshot } from './snapshot.ts';

function MiniReceipt(props: WidgetSnapshot) {
  'widget';
  const rows = [['가져간 돈', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <Column modifiers={[fillMaxSize(), background(props.paper), paddingAll(7)]} verticalArrangement="spaceBetween">
      <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
        <Text color={props.ink} style={{ fontSize: 11, fontWeight: 'bold' }}>남은 현금</Text>
        <Text color={props.accent} style={{ fontSize: 10 }}>(@・ω・)ノ</Text>
      </Row>
      <Column modifiers={[fillMaxWidth()]}>
        <Row modifiers={[fillMaxWidth()]} horizontalArrangement="start">
          <Text color={props.accent} maxLines={1}
            style={{ fontSize: props.cash.length > 9 ? 18 : 23, fontFamily: 'monospace', fontWeight: 'bold' }}>{props.cash}</Text>
        </Row>
        <Text color={props.ink} maxLines={1} style={{ fontSize: 8 }}>- - - - - - - - - - - - - -</Text>
        {rows.map(([label, value]) => (
          <Row key={label} modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
            <Text color={props.ink} style={{ fontSize: 11 }}>{label}</Text>
            <Text color={props.ink}
              maxLines={1} style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 'bold' }}>{value}</Text>
          </Row>
        ))}
      </Column>
      <Button {...{ target: 'receiptcut.capture' }} modifiers={[fillMaxWidth(), height(32)]}
        colors={{ containerColor: props.accent, contentColor: props.onAccent }}>
        <Text color={props.onAccent} style={{ fontSize: 11, fontWeight: 'bold' }}>영수증 찍기</Text>
      </Button>
    </Column>
  );
}

export default createWidget('MiniReceipt', MiniReceipt, initialWidgetSnapshot);
