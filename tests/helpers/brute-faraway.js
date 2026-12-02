// 별까지 몇 년을 풀이 프로그램과 다른 방법으로 셈한다(테스트에서만 쓴다).
// 거리와 빠르기는 여기서 따로 "40조", "1억 5000만"처럼 읽는 글로 적고, 글을 숫자 글자로 풀어 쓴다.
// 곱하기는 숫자 글자의 세로 곱셈(작은 수를 곱한다), 나누기는 숫자 글자를 하나씩 내리며 빼는 세로 나눗셈으로 한다
// (풀이 프로그램은 BigInt의 나누기와 최대공약수를 쓴다). 칸은 몫의 숫자 개수 − 1, 화면의 값은 몫의 앞 두 숫자에 0을 붙인 것이다.

/** 거리(킬로미터)를 읽는 글로 */
export const DISTANCE_TEXT = { town: '20', busan: '400', earth: '4만', moon: '38만', sun: '1억 5000만', nearest: '40조' };
/** 1시간에 가는 거리(킬로미터). 빛만 1초에 가는 거리 */
export const HOUR_SPEED_TEXT = { walk: '4', bike: '20', car: '100', train: '300', plane: '900', rocket: '4만' };
export const LIGHT_SECOND_TEXT = '30만';
/** 단위 하나가 몇 초인지 */
export const SECONDS = { second: 1, minute: 60, hour: 60 * 60, day: 24 * 60 * 60, year: 365 * 24 * 60 * 60 };

const UNIT_ZEROS = { 만: 4, 억: 8, 조: 12, 경: 16 };

/** 읽는 글을 숫자 글자로: '1억 5000만' → '150000000', '4만 75' → '40075' */
export function parseKorean(text) {
  let total = '0';
  for (const part of text.trim().split(/\s+/)) {
    const match = part.match(/^(\d+)(만|억|조|경)?$/);
    if (!match) throw new Error(`읽을 수 없어요: ${text}`);
    total = addText(total, match[1] + '0'.repeat(match[2] ? UNIT_ZEROS[match[2]] : 0));
  }
  return total;
}

const strip = (text) => text.replace(/^0+(?=\d)/, '');

/** 숫자 글자의 덧셈 */
export function addText(a, b) {
  let carry = 0;
  let out = '';
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const sum = Number(a[a.length - 1 - i] ?? 0) + Number(b[b.length - 1 - i] ?? 0) + carry;
    out = String(sum % 10) + out;
    carry = Math.floor(sum / 10);
  }
  return strip(carry ? String(carry) + out : out);
}

/** 숫자 글자에 작은 수(정수)를 곱한다 */
export function timesSmall(text, small) {
  let carry = 0;
  let out = '';
  for (let i = text.length - 1; i >= 0; i--) {
    const value = Number(text[i]) * small + carry;
    out = String(value % 10) + out;
    carry = Math.floor(value / 10);
  }
  while (carry > 0) {
    out = String(carry % 10) + out;
    carry = Math.floor(carry / 10);
  }
  return strip(out);
}

/** 숫자 글자 둘의 곱(세로 곱셈: 아래 수의 숫자마다 작은 수 곱셈을 하고 자리를 옮겨 더한다) */
export function timesText(a, b) {
  let total = '0';
  for (let i = 0; i < b.length; i++) total = addText(total, timesSmall(a, Number(b[b.length - 1 - i])) + '0'.repeat(i));
  return total;
}

/** 숫자 글자의 크기 견주기: a ≥ b */
const atLeast = (a, b) => (a.length !== b.length ? a.length > b.length : a >= b);

/** 숫자 글자의 뺄셈(a ≥ b) */
function subtractText(a, b) {
  let borrow = 0;
  let out = '';
  for (let i = 0; i < a.length; i++) {
    let value = Number(a[a.length - 1 - i]) - Number(b[b.length - 1 - i] ?? 0) - borrow;
    borrow = value < 0 ? 1 : 0;
    if (value < 0) value += 10;
    out = String(value) + out;
  }
  return strip(out);
}

/** 세로 나눗셈: 나뉠 수의 숫자를 하나씩 내리고, 나머지에서 나누는 수를 될 때까지 뺀다. 몫(앞의 0을 뗀 글)을 돌려준다 */
export function longDivide(dividend, divisor) {
  let rest = '0';
  let quotient = '';
  for (const digit of dividend) {
    rest = strip(rest + digit);
    let count = 0;
    while (atLeast(rest, divisor)) {
      rest = subtractText(rest, divisor);
      count += 1;
    }
    quotient += String(count);
  }
  return strip(quotient);
}

/**
 * 걸리는 시간의 정수 부분(글자): 거리 × 3600 ÷ (1시간에 가는 거리 × 배 × 단위의 초). 빛은 거리 ÷ (1초에 가는 거리 × 배 × 단위의 초).
 */
export function bruteWhole(place, ride, unit, times = 1) {
  const distance = parseKorean(DISTANCE_TEXT[place]);
  if (ride === 'light') return longDivide(distance, timesSmall(timesSmall(parseKorean(LIGHT_SECOND_TEXT), times), SECONDS[unit]));
  return longDivide(timesSmall(distance, 3600), timesSmall(timesSmall(parseKorean(HOUR_SPEED_TEXT[ride]), times), SECONDS[unit]));
}

/** 칸: 몫의 숫자 개수 − 1. 몫이 0이면 −1 */
export const bruteRung = (whole) => (whole === '0' ? -1 : whole.length - 1);

/** 화면의 값: 앞 두 숫자를 남기고 나머지를 0으로 */
export const bruteShown = (whole) => (whole.length <= 2 ? whole : whole.slice(0, 2) + '0'.repeat(whole.length - 2));
