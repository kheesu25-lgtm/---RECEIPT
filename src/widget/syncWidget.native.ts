import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type { WidgetSnapshot } from './snapshot.ts';

export async function syncWidget(snapshot: WidgetSnapshot) {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
  const { default: widget } = Platform.OS === 'ios'
    ? await import('./MiniReceipt.ios.tsx')
    : await import('./MiniReceipt.android.tsx');
  widget.updateSnapshot(snapshot);
}
