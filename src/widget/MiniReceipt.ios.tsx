import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, frame, lineLimit, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import { initialWidgetSnapshot, type WidgetSnapshot } from './snapshot.ts';

function MiniReceipt(props: WidgetSnapshot, env?: { widgetFamily?: string }) {
  'widget';
  const family = env?.widgetFamily;
  if (family === 'accessoryInline') {
    return <Text modifiers={[widgetURL('receiptcut://capture')]}>{'남은 현금 ' + props.cash}</Text>;
  }
  if (family === 'accessoryRectangular') {
    const rows = [['가져간 돈', props.funded], ['지출 현금', props.cashSpent ?? '—']];
    return (
      <VStack spacing={1} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), padding({ horizontal: 15, vertical: 10 }), widgetURL('receiptcut://capture')]}>
        <HStack spacing={0}>
          <Text modifiers={[font({ size: 9, weight: 'bold', design: 'rounded' }), lineLimit(1)]}>남은 현금</Text>
          <Spacer minLength={0} />
        </HStack>
        <HStack spacing={0}>
          <Text modifiers={[font({ size: props.cash.length > 8 ? 16 : 20, design: 'rounded', weight: 'bold' }), lineLimit(1)]}>{props.cash}</Text>
          <Spacer minLength={0} />
        </HStack>
        {rows.map(([label, value]) => (
          <HStack key={label} spacing={2}>
            <Text modifiers={[font({ size: 9, design: 'rounded' }), lineLimit(1)]}>{label}</Text>
            <Spacer minLength={0} />
            <Text modifiers={[font({ size: 9, design: 'rounded', weight: 'bold' }), lineLimit(1)]}>{value}</Text>
          </HStack>
        ))}
      </VStack>
    );
  }
  if (family === 'accessoryCircular') {
    return (
      <VStack spacing={1} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), padding({ all: 10 }), widgetURL('receiptcut://capture')]}>
        <Text modifiers={[font({ size: 9, design: 'rounded' }), lineLimit(1)]}>(@・ω・)ノ</Text>
        <Text modifiers={[font({ size: 12, weight: 'bold', design: 'rounded' }), lineLimit(1)]}>영수증</Text>
        <Text modifiers={[font({ size: 12, weight: 'bold', design: 'rounded' }), lineLimit(1)]}>찍기</Text>
      </VStack>
    );
  }
  const rows = [['가져간 돈', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <VStack spacing={4} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), padding({ all: 9 }),
      containerBackground(props.paper, 'widget'), widgetURL('receiptcut://capture')]}>
      <HStack spacing={2}>
        <Text modifiers={[font({ size: 11, weight: 'bold', design: 'rounded' }), foregroundStyle(props.ink)]}>남은 현금</Text>
        <Spacer minLength={0} />
        <Text modifiers={[font({ size: 10, design: 'rounded' }), foregroundStyle(props.accent), lineLimit(1)]}>(@・ω・)ノ</Text>
      </HStack>
      <HStack spacing={0}>
        <Text modifiers={[font({ size: props.cash.length > 9 ? 18 : 24, design: 'rounded', weight: 'bold' }),
          foregroundStyle(props.accent), lineLimit(1)]}>{props.cash}</Text>
        <Spacer minLength={0} />
      </HStack>
      <Text modifiers={[font({ size: 8, design: 'rounded' }), foregroundStyle(props.ink), lineLimit(1)]}>- - - - - - - - - - - - - - - -</Text>
      {rows.map(([label, value]) => (
        <HStack key={label} spacing={2}>
          <Text modifiers={[font({ size: 11, design: 'rounded' }), foregroundStyle(props.ink)]}>{label}</Text>
          <Spacer minLength={0} />
          <Text modifiers={[font({ size: 11, design: 'rounded', weight: 'bold' }),
            foregroundStyle(props.ink), lineLimit(1)]}>{value}</Text>
        </HStack>
      ))}
      <Spacer minLength={0} />
      <Text modifiers={[font({ size: 12, weight: 'bold', design: 'rounded' }), foregroundStyle(props.onAccent),
        frame({ height: 30 }), frame({ maxWidth: Infinity }), background(props.accent)]}>영수증 찍기</Text>
    </VStack>
  );
}

export default createWidget('MiniReceipt', MiniReceipt, initialWidgetSnapshot);