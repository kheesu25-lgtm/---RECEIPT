import { Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, paddingAll, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { initialWidgetSnapshot, type WidgetSnapshot } from './snapshot.ts';

function WideReceipt(props: WidgetSnapshot) {
  'widget';
  const rows = [['준비한 현금', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <Row modifiers={[fillMaxSize(), background(props.paper), paddingAll(10)]}
      horizontalArrangement="spaceBetween" verticalAlignment="center">
      <Button {...{ target: 'receiptcut.receipts' }} modifiers={[width(152), fillMaxHeight()]}
        colors={{ containerColor: props.paper, contentColor: props.ink }}>
        <Column modifiers={[fillMaxSize()]} verticalArrangement="spaceBetween">
          <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
            <Text color={props.ink} style={{ fontSize: 12, fontWeight: 'bold' }}>남은 현금</Text>
            <Text color={props.accent} maxLines={1} style={{ fontSize: 10 }}>(@・ω・)ノ</Text>
          </Row>
          <Text color={props.accent} maxLines={1}
            style={{ fontSize: props.cash.length > 9 ? 21 : 28, fontFamily: 'monospace', fontWeight: 'bold' }}>{props.cash}</Text>
          <Text color={props.ink} maxLines={1} style={{ fontSize: 8 }}>- - - - - - - - - - - - - - - - - - - -</Text>
          {rows.map(([label, value]) => (
            <Row key={label} modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
              <Text color={props.ink} style={{ fontSize: 11 }}>{label}</Text>
              <Text color={props.ink} maxLines={1} style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 'bold' }}>{value}</Text>
            </Row>
          ))}
        </Column>
      </Button>
      <Button {...{ target: 'receiptcut.capture' }} modifiers={[width(76), fillMaxHeight(), cornerRadius(10)]}
        colors={{ containerColor: props.accent, contentColor: props.onAccent }}>
        <Column horizontalAlignment="center" verticalArrangement="center" modifiers={[fillMaxSize()]}>
          <Text color={props.onAccent} style={{ fontSize: 13, fontWeight: 'bold' }}>영수증</Text>
          <Text color={props.onAccent} style={{ fontSize: 13, fontWeight: 'bold' }}>찍기</Text>
          <Text color={props.onAccent} style={{ fontSize: 18 }}>📷</Text>
        </Column>
      </Button>
    </Row>
  );
}

export default createWidget('WideReceipt', WideReceipt, initialWidgetSnapshot);
