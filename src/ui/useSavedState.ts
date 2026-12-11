import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { deserialize, initialState, serialize, type SavedState } from '../domain/saved.ts';

const KEY = 'travel-receipt';
const BACKUP_KEY = 'travel-receipt.backup';

/** 기록과 설정을 기기에 저장한다. 읽기에 실패하면 기존 저장 내용을 덮어쓰지 않는다. */
export function useSavedState() {
  const [state, setState] = useState<SavedState>(initialState);
  const [ready, setReady] = useState(false);
  const [writable, setWritable] = useState(false);
  const [notice, setNotice] = useState('');
  const writes = useRef(Promise.resolve());
  const persist = useCallback((next: SavedState) => {
    const write = writes.current.then(() => AsyncStorage.setItem(KEY, serialize(next)));
    writes.current = write.catch(() => {});
    return write;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const text = await AsyncStorage.getItem(KEY);
        if (text !== null) {
          const saved = deserialize(text);
          if (saved) {
            setState(saved);
          } else {
            await AsyncStorage.setItem(BACKUP_KEY, text);
            setNotice('저장된 기록을 읽지 못해 따로 보관하고 새로 시작합니다');
          }
        }
        setWritable(true);
      } catch {
        setNotice('저장소를 열지 못했습니다. 지금 입력하는 내용은 저장되지 않습니다');
      }
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!writable) return;
    persist(state).then(
      () => setNotice((current) => (current.startsWith('저장에 실패') ? '' : current)),
      () => setNotice('저장에 실패했습니다. 최근 변경이 사라질 수 있습니다'),
    );
  }, [state, writable, persist]);

  const update = useCallback((change: (current: SavedState) => Partial<SavedState>) => {
    setState((current) => ({ ...current, ...change(current) }));
  }, []);

  const saveRestore = async (next: SavedState) => {
    if (!writable) throw new Error('기기 저장소를 열지 못했습니다.');
    await persist(next);
    setState(next);
  };

  return { state, update, ready, notice, saveRestore };
}
