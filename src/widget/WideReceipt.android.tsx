import { Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, paddingAll, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { initialWidgetSnapshot, type WidgetSnapshot } from './snapshot.ts';

function WideReceipt(props: WidgetSnapshot) {
  'widget';
  const rows = [['준비한 현금', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <Row modifiers={[fillMaxSize(), background(props.paper), paddingAll(14)]}
      horizontalArrangement="spaceBetween" verticalAlignment="center">
      <Button {...{ target: 'receiptcut.receipts' }} modifiers={[width(146), fillMaxHeight()]}
        colors={{ containerColor: props.paper, contentColor: props.ink }}>
        <Column modifiers={[fillMaxSize()]} verticalArrangement="spaceBetween">
          <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
            <Text color={props.ink} style={{ fontSize: 14, fontWeight: 'bold' }}>남은 현금</Text>
            <Text color={props.accent} maxLines={1} style={{ fontSize: 12 }}>(@・ω・)ノ</Text>
          </Row>
          <Text color={props.accent} maxLines={1}
            style={{ fontSize: props.cash.length > 9 ? 20 : props.cash.length > 7 ? 24 : 30, fontFamily: 'monospace', fontWeight: 'bold' }}>{props.cash}</Text>
          <Text color={props.ink} maxLines={1} style={{ fontSize: 9 }}>- - - - - - - - - - - - - - - - - - - -</Text>
          {rows.map(([label, value]) => (
            <Row key={label} modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
              <Text color={props.ink} style={{ fontSize: 13 }}>{label}</Text>
              <Text color={props.ink} maxLines={1} style={{ fontSize: 13, fontFamily: 'monospace', fontWeight: 'bold' }}>{value}</Text>
            </Row>
          ))}
        </Column>
      </Button>
      <Button {...{ target: 'receiptcut.capture' }} modifiers={[width(72), fillMaxHeight(), cornerRadius(10)]}
        colors={{ containerColor: props.accent, contentColor: props.onAccent }}>
        <Column horizontalAlignment="center" verticalArrangement="center" modifiers={[fillMaxSize()]}>
          <Text color={props.onAccent} style={{ fontSize: 15, fontWeight: 'bold' }}>영수증</Text>
          <Text color={props.onAccent} style={{ fontSize: 15, fontWeight: 'bold' }}>찍기</Text>
          <Text color={props.onAccent} style={{ fontSize: 20 }}>📷</Text>
        </Column>
      </Button>
    </Row>
  );
}

export default createWidget('WideReceipt', WideReceipt, initialWidgetSnapshot);
