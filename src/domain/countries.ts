export type Country = {
  code: string;
  name: string;
  currency: string;
  symbol: string;
  /** 통화의 소수 자릿수 */
  digits: 0 | 2;
};

export const countries: readonly Country[] = [
  // 주 대상이 일본 여행자라 일본을 맨 앞에 둔다.
  { code: 'JP', name: '일본', currency: 'JPY', symbol: '¥', digits: 0 },
  { code: 'KR', name: '한국', currency: 'KRW', symbol: '₩', digits: 0 },
  { code: 'CN', name: '중국', currency: 'CNY', symbol: 'CN¥', digits: 2 },
  { code: 'TW', name: '대만', currency: 'TWD', symbol: 'NT$', digits: 2 },
  { code: 'HK', name: '홍콩', currency: 'HKD', symbol: 'HK$', digits: 2 },
  { code: 'TH', name: '태국', currency: 'THB', symbol: '฿', digits: 2 },
  { code: 'VN', name: '베트남', currency: 'VND', symbol: '₫', digits: 0 },
  { code: 'PH', name: '필리핀', currency: 'PHP', symbol: '₱', digits: 2 },
  { code: 'SG', name: '싱가포르', currency: 'SGD', symbol: 'S$', digits: 2 },
  { code: 'MY', name: '말레이시아', currency: 'MYR', symbol: 'RM', digits: 2 },
  { code: 'ID', name: '인도네시아', currency: 'IDR', symbol: 'Rp', digits: 2 },
  { code: 'US', name: '미국', currency: 'USD', symbol: '$', digits: 2 },
  { code: 'CA', name: '캐나다', currency: 'CAD', symbol: 'C$', digits: 2 },
  { code: 'AU', name: '호주', currency: 'AUD', symbol: 'A$', digits: 2 },
  { code: 'GB', name: '영국', currency: 'GBP', symbol: '£', digits: 2 },
  { code: 'FR', name: '프랑스', currency: 'EUR', symbol: '€', digits: 2 },
  { code: 'DE', name: '독일', currency: 'EUR', symbol: '€', digits: 2 },
  { code: 'IT', name: '이탈리아', currency: 'EUR', symbol: '€', digits: 2 },
  { code: 'ES', name: '스페인', currency: 'EUR', symbol: '€', digits: 2 },
  { code: 'CH', name: '스위스', currency: 'CHF', symbol: 'CHF ', digits: 2 },
];

function currencyInfo(currency: string): Country {
  const found = countries.find((c) => c.currency === currency);
  if (!found) throw new RangeError(`지원하지 않는 통화입니다: ${currency}`);
  return found;
}

export function formatMoney(amount: number, currency: string): string {
  const { symbol, digits } = currencyInfo(currency);
  const [whole, fraction] = Math.abs(amount).toFixed(digits).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return `${amount < 0 ? '-' : ''}${symbol}${grouped}${fraction ? `.${fraction}` : ''}`;
}

/** 숫자 입력에서 쉼표·공백·통화 기호(₩ ¥ $ € £)와 끝의 `원`·`엔`을 걷어 낸다. 전각 글자도 바꾼다. */
export function cleanNumberText(text: string): string {
  return text.normalize('NFKC').trim().replace(/[,\s₩¥$€£]/g, '').replace(/(원|엔|円|KRW|JPY)$/i, '');
}

/** 칸의 통화와 다른 나라 돈 표시(`원` `₩` / `엔` `円` `¥`)가 글자에 섞여 있으면 안내 문구를, 아니면 null. */
export function unitProblem(text: string, currency: string): string | null {
  const t = text.normalize('NFKC');
  const korean = /원|₩|KRW/i.test(t);
  const japanese = /엔|円|JPY/i.test(t);
  const yenSign = /¥/.test(t);
  const wrong = (currency !== 'KRW' && korean) || (currency !== 'JPY' && japanese) || (yenSign && currency !== 'JPY' && currency !== 'CNY');
  if (!wrong) return null;
  const name = currency === 'KRW' ? '원' : currency === 'JPY' ? '엔' : currency;
  return `이 칸은 ${name} 금액을 적는 곳이에요`;
}

/** 입력한 글자를 통화의 자릿수에 맞는 금액으로 바꾼다. 맞지 않거나 0이면 null. 음수는 환불이다. 칸과 다른 통화 표시가 있어도 null. */
export function parseAmount(text: string, currency: string): number | null {
  const { digits } = currencyInfo(currency);
  if (unitProblem(text, currency)) return null;
  const cleaned = cleanNumberText(text);
  const pattern = digits === 0 ? /^-?\d+$/ : /^-?\d+(\.\d{1,2})?$/;
  if (!pattern.test(cleaned)) return null;
  const amount = Number(cleaned);
  return amount !== 0 && Math.abs(amount) <= 1e12 ? amount : null;
}
