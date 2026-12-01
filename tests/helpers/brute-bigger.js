// 어느 쪽이 클까를 다른 방법으로 다시 센다(테스트 전용). src/core/bigger.js의 BigInt 셈을 쓰지 않는다.
//   큰 수는 1의 자리부터 적은 숫자의 배열로 곱한다(손으로 하는 세로 곱셈). 숫자의 개수는 배열의 길이, 크기는 길이와 앞자리부터 견주어 정한다.
//   같은지는 소인수의 개수로도 따로 본다(곱하는 수를 소인수로 나누고 횟수를 곱한 것이 같으면 같은 수다).
//   BigInt로 셈한 값의 숫자 개수는 10으로 거듭 나누어 센다(글자의 길이를 쓰지 않는다).

/** 숫자 배열(1의 자리부터)에 작은 수를 곱한다 */
export function timesSmall(digits, factor) {
  const out = [];
  let carry = 0;
  for (const digit of digits) {
    const value = digit * factor + carry;
    out.push(value % 10);
    carry = Math.floor(value / 10);
  }
  while (carry > 0) {
    out.push(carry % 10);
    carry = Math.floor(carry / 10);
  }
  return out;
}

/** 숫자 배열 둘을 곱한다 */
export function timesDigits(a, b) {
  const out = new Array(a.length + b.length).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] += x * y)));
  for (let i = 0; i < out.length - 1; i++) {
    out[i + 1] += Math.floor(out[i] / 10);
    out[i] %= 10;
  }
  while (out.length > 1 && out.at(-1) === 0) out.pop();
  return out;
}

/** base를 times번 곱한 수의 숫자 배열(1의 자리부터) */
export function powerDigits(base, times) {
  let digits = [1];
  for (let i = 0; i < times; i++) digits = timesSmall(digits, base);
  return digits;
}

/** 숫자 배열을 앞자리부터 읽은 글 */
export const textOf = (digits) => digits.slice().reverse().join('');

/** 두 숫자 배열 견주기: 1, -1, 0 */
export function compareDigits(a, b) {
  if (a.length !== b.length) return a.length > b.length ? 1 : -1;
  for (let i = a.length - 1; i >= 0; i--) if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  return 0;
}

/** 두 쪽 가운데 큰 쪽: 'left' | 'right' | 'same' */
export function bruteAnswer([b1, n1], [b2, n2]) {
  const order = compareDigits(powerDigits(b1, n1), powerDigits(b2, n2));
  return order === 0 ? 'same' : order > 0 ? 'left' : 'right';
}

/** BigInt를 10으로 거듭 나누어 숫자의 개수를 센다 */
export function digitsByDivision(value) {
  let count = 1;
  for (let rest = value / 10n; rest > 0n; rest /= 10n) count += 1;
  return count;
}

/** 곱하는 수를 소인수로 나눈 것({소수: 개수})에 횟수를 곱한 것 */
export function primeKey([base, times]) {
  const found = new Map();
  let rest = base;
  for (let p = 2; rest > 1; p++) {
    while (rest % p === 0) {
      found.set(p, (found.get(p) ?? 0) + times);
      rest /= p;
    }
  }
  return [...found.entries()].map(([p, k]) => `${p}^${k}`).join('*');
}
