// 끝자리의 되풀이의 답과 사실을 src/core/lastdigit.js와 다른 방법으로 다시 구한다(테스트에서만 쓴다).
// 풀이 프로그램은 나머지만 남기며 곱해 가고(되풀이로 짐작) BigInt로 끝까지 곱한다. 여기서는 일부러 다른 길을 쓴다:
//   수를 낱자리 숫자의 배열(일의 자리부터)로 적고 손으로 하듯 세로 곱셈을 되풀이해 끝까지 곱한다.
//   끝자리는 배열의 첫 칸, 숫자의 개수는 배열의 길이, 요일은 배열을 앞자리부터 7로 나누어 가는 세로 나눗셈의 나머지다.

/** 수를 숫자 배열로(일의 자리부터) */
export const digitsOf = (value) => String(value).split('').reverse().map(Number);

/** 숫자 배열 둘을 세로 곱셈으로 곱한다 */
export function multiply(a, b) {
  const out = new Array(a.length + b.length).fill(0);
  for (let i = 0; i < a.length; i++) {
    let carry = 0;
    for (let j = 0; j < b.length; j++) {
      const cell = out[i + j] + a[i] * b[j] + carry;
      out[i + j] = cell % 10;
      carry = Math.floor(cell / 10);
    }
    let at = i + b.length;
    while (carry > 0) {
      const cell = out[at] + carry;
      out[at] = cell % 10;
      carry = Math.floor(cell / 10);
      at += 1;
    }
  }
  while (out.length > 1 && out.at(-1) === 0) out.pop();
  return out;
}

/** 숫자 배열 둘을 세로 덧셈으로 더한다 */
export function add(a, b) {
  const out = [];
  let carry = 0;
  for (let at = 0; at < Math.max(a.length, b.length) || carry; at++) {
    const cell = (a[at] ?? 0) + (b[at] ?? 0) + carry;
    out.push(cell % 10);
    carry = Math.floor(cell / 10);
  }
  return out;
}

/** base를 times번 곱한 수(숫자 배열): 1에서 시작해 base를 한 번씩 세로 곱셈으로 곱한다 */
export function powerDigits(base, times) {
  const step = digitsOf(base);
  let now = [1];
  for (let count = 0; count < times; count++) now = multiply(now, step);
  return now;
}

/** 숫자 배열을 7로 나눈 나머지(앞자리부터 세로 나눗셈) */
export function remainder7(digits) {
  let rest = 0;
  for (let at = digits.length - 1; at >= 0; at--) rest = (rest * 10 + digits[at]) % 7;
  return rest;
}

/** 판의 답과 사실을 끝까지 곱해서 구한다: 답, 숫자의 개수(sum은 더한 수), 줄마다의 끝자리(요일) */
export function bruteFacts(board) {
  const powers = board.bases.map((base) => powerDigits(base, board.times));
  if (board.ask === 'sum') {
    const total = add(powers[0], powers[1]);
    return { answer: total[0], digits: total.length, rows: powers.map((digits) => digits[0]), lengths: powers.map((digits) => digits.length) };
  }
  const value = board.ask === 'week' ? remainder7(powers[0]) : powers[0][0];
  return { answer: value, digits: powers[0].length, rows: [value], lengths: [powers[0].length] };
}

/** 칸 k(1부터)의 값을 끝까지 곱해서 구한다 */
export function bruteCell(board, k) {
  return board.bases.map((base) => {
    const digits = powerDigits(base, k);
    return board.ask === 'week' ? remainder7(digits) : digits[0];
  });
}
