import { Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { cornerRadius, fillMaxSize, fillMaxWidth, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { initialWidgetSnapshot, type WidgetSnapshot } from './snapshot.ts';

function LockBalance(props: WidgetSnapshot) {
  'widget';
  const rows = [['준비한 현금', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <Button {...{ target: 'receiptcut.receipts' }} modifiers={[fillMaxSize(), cornerRadius(14)]}
      colors={{ containerColor: '#34353b', contentColor: '#ffffff' }}>
      <Column modifiers={[fillMaxSize(), paddingAll(8)]} verticalArrangement="center">
        <Text color="#ffffff" maxLines={1} style={{ fontSize: 9, fontWeight: 'bold' }}>남은 현금</Text>
        <Text color="#ffffff" maxLines={1} style={{ fontSize: props.cash.length > 8 ? 16 : 20, fontWeight: 'bold' }}>{props.cash}</Text>
        {rows.map(([label, value]) => (
          <Row key={label} modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
            <Text color="#ffffff" maxLines={1} style={{ fontSize: 9 }}>{label}</Text>
            <Text color="#ffffff" maxLines={1} style={{ fontSize: 9, fontWeight: 'bold' }}>{value}</Text>
          </Row>
        ))}
      </Column>
    </Button>
  );
}

export default createWidget('LockBalance', LockBalance, initialWidgetSnapshot);
