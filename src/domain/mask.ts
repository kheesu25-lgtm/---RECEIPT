/** 공유할 때 글자 속 금액을 가린다. 통화 기호 뒤의 숫자, '1,190엔'·'5000원', 사용률(%)이 대상이다. */
const WITH_SYMBOL = /-?(CN¥|NT\$|HK\$|S\$|C\$|A\$|CHF |RM|Rp|[¥￥₩฿₫₱$£€])\s?\d[\d,]*(\.\d+)?/g;
const WITH_UNIT = /-?\d[\d,]*(\.\d+)?\s?(만\s?)?(엔|원|円)/g;
const PERCENT = /\d+%/g;

export const HIDDEN = '•••';

export function maskMoney(text: string): string {
  return text
    .replace(WITH_SYMBOL, (_, symbol: string) => `${symbol}${HIDDEN}`)
    .replace(WITH_UNIT, (...match) => `${HIDDEN}${match[3]}`)
    .replace(PERCENT, `${HIDDEN}%`);
}
