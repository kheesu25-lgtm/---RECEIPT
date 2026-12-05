// 상호 네모 안의 글자를 읽어 빈 상호 칸에 채운다. 직접 적은 값은 바꾸지 않는다. 금액은 읽지 않는다.
import { useEffect, useRef, useState } from 'react';

import { defaultStore, outOfFrame, type Rect } from '../domain/cut.ts';
import { readText } from '../domain/ocr.ts';
import { giveConsent, hasConsent, hasKey, NO_KEY, recognize } from './ocrSpace.ts';

type Fields = { label: string; store: Rect };

export function useStoreReading(uri: string, fill: (part: (current: Fields) => Partial<Fields>) => void) {
  const [consent, setConsent] = useState<boolean>();
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState('');
  // 마지막으로 읽은 자리와 채운 값. 같은 자리는 다시 보내지 않는다.
  const done = useRef({ at: '', value: '' });
  const run = useRef(0);

  useEffect(() => {
    hasConsent().then(setConsent, () => setConsent(false));
  }, []);

  /** 보낼 것이 있으면 사진에서의 자리를 돌려준다. 그리지 않은 네모와 직접 적은 칸은 건너뛴다. */
  function pending(draft: Fields, base: Rect) {
    const region = outOfFrame(draft.store, base);
    const at = JSON.stringify(region);
    const typed = draft.label !== '' && draft.label !== done.current.value;
    return draft.store === defaultStore || typed || at === done.current.at ? undefined : { region, at };
  }

  async function read(draft: Fields, base: Rect) {
    const job = pending(draft, base);
    if (!job) return;
    if (!hasKey()) return setNotice(NO_KEY);
    const mine = ++run.current;
    setReading(true);
    setNotice('');
    try {
      const value = readText(await recognize(uri, job.region));
      if (mine !== run.current) return;
      const previous = done.current.value;
      done.current = { at: job.at, value };
      fill((current) => (current.label === '' || current.label === previous ? { label: value } : {}));
      setNotice(value ? '상호를 자동으로 입력했습니다. 조각과 맞는지 확인하세요' : '상호를 읽지 못했습니다. 직접 적어 주세요');
    } catch (error) {
      if (mine === run.current) setNotice(error instanceof Error ? error.message : '글자를 읽지 못했습니다');
    } finally {
      if (mine === run.current) setReading(false);
    }
  }

  return {
    reading,
    notice,
    /** 아직 동의하지 않았고 읽을 상호 네모가 있을 때 */
    asking: (draft: Fields, base: Rect) => consent === false && hasKey() && !!pending(draft, base),
    /** 확인 화면에 들어갈 때 부른다. 동의했으면 바로 읽는다. */
    start(draft: Fields, base: Rect) {
      if (consent || !hasKey()) void read(draft, base);
    },
    agree(draft: Fields, base: Rect) {
      setConsent(true);
      void giveConsent();
      void read(draft, base);
    },
  };
}
