import { Box, Button, Column, Text } from '@expo/ui/jetpack-compose';
import { cornerRadius, fillMaxSize, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

function LockCamera() {
  'widget';
  return (
    <Box modifiers={[fillMaxSize()]} contentAlignment="center">
      <Button {...{ target: 'receiptcut.capture' }} modifiers={[size(52, 52), cornerRadius(26)]}
        colors={{ containerColor: '#34353b', contentColor: '#ffffff' }}>
        <Column modifiers={[fillMaxSize()]} horizontalAlignment="center" verticalArrangement="center">
          <Text color="#ffffff" maxLines={1} style={{ fontSize: 8 }}>(@・ω・)ノ</Text>
          <Text color="#ffffff" maxLines={1} style={{ fontSize: 10, fontWeight: 'bold' }}>영수증</Text>
          <Text color="#ffffff" maxLines={1} style={{ fontSize: 10, fontWeight: 'bold' }}>찍기</Text>
        </Column>
      </Button>
    </Box>
  );
}

export default createWidget('LockCamera', LockCamera, {});
