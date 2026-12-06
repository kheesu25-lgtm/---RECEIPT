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
  if (family === 'accessoryRectangular' || family === 'accessoryCircular') {
    return (
      <VStack spacing={1} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), widgetURL('receiptcut://capture')]}>
        {family === 'accessoryRectangular' ? (
          <>
            <Text modifiers={[font({ size: 14, weight: 'bold', design: 'monospaced' }), lineLimit(1)]}>{'남은 현금 ' + props.cash}</Text>
            <Text modifiers={[font({ size: 10 }), lineLimit(1)]}>{'총 경비 ' + props.funded}</Text>
            <Text modifiers={[font({ size: 10 }), lineLimit(1)]}>{'지출 현금 ' + (props.cashSpent ?? '—')}</Text>
            <Text modifiers={[font({ size: 10, weight: 'bold' }), lineLimit(1)]}>▶ 눌러서 영수증 찍기</Text>
          </>
        ) : (
          <>
            <Text modifiers={[font({ size: 10, weight: 'bold' }), lineLimit(1)]}>남은 현금</Text>
            <Text modifiers={[font({ size: 12, design: 'monospaced', weight: 'bold' }), lineLimit(1)]}>{props.cash}</Text>
          </>
        )}      </VStack>
    );
  }
  const rows = [['총 경비', props.funded], ['지출 현금', props.cashSpent ?? '—']];
  return (
    <VStack spacing={4} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), padding({ all: 9 }),
      containerBackground(props.paper, 'widget'), widgetURL('receiptcut://capture')]}>
      <HStack spacing={2}>
        <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle(props.ink)]}>남은 현금</Text>
        <Spacer minLength={0} />
        <Text modifiers={[font({ size: 10, design: 'monospaced' }), foregroundStyle(props.accent), lineLimit(1)]}>(@・ω・)ノ</Text>
      </HStack>
      <HStack spacing={0}>
        <Text modifiers={[font({ size: props.cash.length > 9 ? 18 : 24, design: 'monospaced', weight: 'bold' }),
          foregroundStyle(props.accent), lineLimit(1)]}>{props.cash}</Text>
        <Spacer minLength={0} />
      </HStack>
      <Text modifiers={[font({ size: 8, design: 'monospaced' }), foregroundStyle(props.ink), lineLimit(1)]}>- - - - - - - - - - - - - - - -</Text>
      {rows.map(([label, value]) => (
        <HStack key={label} spacing={2}>
          <Text modifiers={[font({ size: 11 }), foregroundStyle(props.ink)]}>{label}</Text>
          <Spacer minLength={0} />
          <Text modifiers={[font({ size: 11, design: 'monospaced', weight: 'bold' }),
            foregroundStyle(props.ink), lineLimit(1)]}>{value}</Text>
        </HStack>
      ))}
      <Spacer minLength={0} />
      <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle(props.onAccent),
        frame({ height: 30 }), frame({ maxWidth: Infinity }), background(props.accent)]}>영수증 찍기</Text>
    </VStack>
  );
}

export default createWidget('MiniReceipt', MiniReceipt, initialWidgetSnapshot);
