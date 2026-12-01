// 어느 쪽이 클까의 수와 셈. 순수 함수만 둔다.
// 판에는 "같은 수를 여러 번 곱한 수"가 나온다. 한 쪽(side)은 [곱하는 수, 곱하는 횟수]다. 예: [2, 10]은 "2를 10번 곱한 수"(1024).
// 계산은 모두 BigInt로 정확히 한다(큰 쪽, 같은지, 숫자의 개수, 묶어 본 묶음 하나의 값). 소수나 로그로 어림하지 않는다.
//   테스트는 이것을 다른 방법(숫자의 개수는 10으로 거듭 나누어 세기, 같은지는 소인수의 개수로 견주기)으로 다시 구한다.
//
// 판(board)은 { items: [물음, …] }이다. 물음(item)은 둘 가운데 하나다.
//   { ask: 'pick', sides: [[b1, n1], [b2, n2]] }  두 수 가운데 큰 쪽(또는 같아요)을 고른다
//   { ask: 'digits', sides: [[b, n]] }           그 수의 숫자가 몇 개인지 자물쇠에 넣는다
//
// 묶어 보기(도구): 한 쪽의 곱하는 수 n개를 g개씩 묶는다. 묶음 q = n ÷ g(몫)개와 남는 r개.
//   묶음 하나는 b를 g번 곱한 수다. 그래서 "b를 n번 곱한 수"는 "(b를 g번 곱한 수)를 q번 곱하고 b를 r번 더 곱한 수"와 같다.
//
// 까닭의 종류(explain): 두 쪽을 견줄 때 계산하지 않고 볼 수 있는 길
//   root    두 곱하는 수가 같은 수를 여러 번 곱한 수다(4와 2, 9와 27, 2와 8). 같은 곱하는 수로 바꾸면 횟수만 견주면 된다
//   groups  두 곱하는 횟수가 함께 나누어지는 수 m(2 이상)이 있다. 두 쪽을 똑같이 m묶음으로 나누면 묶음 하나끼리 견주면 된다
//   both    한 쪽이 곱하는 수도 크거나 같고 횟수도 많거나 같다

/** 판에 나오는 곱하는 수와 횟수의 끝 */
export const MIN_BASE = 2;
export const MAX_BASE = 30;
export const MIN_TIMES = 1;
export const MAX_TIMES = 100;
/** 판의 수 하나의 숫자 개수의 위 끝(펼친 수가 화면에서 굴려 볼 만한 길이) */
export const MAX_DIGITS = 160;
/** 판 하나의 물음 수 */
export const MAX_ITEMS = 4;
export const ASKS = ['pick', 'digits'];
export const ANSWERS = ['left', 'right', 'same'];

/** 곱하는 수를 곱하는 횟수만큼 곱한 수(BigInt) */
export function powerOf(base, times) {
  let value = 1n;
  const b = BigInt(base);
  for (let i = 0; i < times; i++) value *= b;
  return value;
}

/** 수(BigInt)를 적었을 때 숫자의 개수 */
export const digitsOf = (value) => value.toString().length;

/** 한 쪽의 값과 숫자의 개수 */
export const valueOf = ([base, times]) => powerOf(base, times);
export const sideDigits = (side) => digitsOf(valueOf(side));

/** 두 쪽 가운데 큰 쪽: 'left' | 'right' | 'same' */
export function compareSides(a, b) {
  const x = valueOf(a);
  const y = valueOf(b);
  if (x === y) return 'same';
  return x > y ? 'left' : 'right';
}

export function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
}

/** 곱하는 수를 "가장 작은 수를 여러 번 곱한 수"로: 4 → { root: 2, k: 2 }, 27 → { root: 3, k: 3 }, 6 → { root: 6, k: 1 } */
export function rootOf(base) {
  for (let root = 2; root <= base; root++) {
    let value = root;
    let k = 1;
    while (value < base) {
      value *= root;
      k += 1;
    }
    if (value === base) return { root, k };
  }
  return { root: base, k: 1 };
}

/** 한 쪽을 가장 작은 곱하는 수로 바꾼 것: [4, 5] → [2, 10] */
export function rootSide([base, times]) {
  const { root, k } = rootOf(base);
  return [root, k * times];
}

/**
 * 묶어 보기: 곱하는 수 times개를 size개씩 묶는다.
 * @returns {{size: number, count: number, rest: number, value: bigint}} count 묶음 수, rest 남는 개수, value 묶음 하나의 값(base를 size번 곱한 수)
 */
export function groupOf([base, times], size) {
  const g = Math.max(1, Math.min(times, Math.trunc(size)));
  return { size: g, count: Math.floor(times / g), rest: times % g, value: powerOf(base, g) };
}

/**
 * 두 쪽을 계산하지 않고 견주는 길. 선생님이 직접 만들기에서 말하고, 사다리가 판을 고를 때 본다.
 * @returns {{answer: string, digits: number[], root: null|{root: number, times: number[]}, groups: null|{count: number, values: bigint[]}, both: boolean}}
 *   root   두 곱하는 수의 가장 작은 곱하는 수가 같고 곱하는 수가 다를 때: 그 수와 바꾼 두 횟수
 *   groups 두 횟수를 함께 나누는 가장 큰 수 m이 2 이상일 때: m묶음으로 나눈 묶음 하나의 두 값
 *   both   한 쪽이 곱하는 수도 크거나 같고 횟수도 많거나 같은가(두 쪽이 똑같지 않을 때)
 */
export function explain(a, b) {
  const answer = compareSides(a, b);
  const digits = [sideDigits(a), sideDigits(b)];
  const ra = rootSide(a);
  const rb = rootSide(b);
  const root = a[0] !== b[0] && ra[0] === rb[0] ? { root: ra[0], times: [ra[1], rb[1]] } : null;
  const m = gcd(a[1], b[1]);
  const groups = m >= 2 ? { count: m, values: [powerOf(a[0], a[1] / m), powerOf(b[0], b[1] / m)] } : null;
  const same = a[0] === b[0] && a[1] === b[1];
  const both = !same && ((a[0] >= b[0] && a[1] >= b[1]) || (a[0] <= b[0] && a[1] <= b[1]));
  return { answer, digits, root, groups, both };
}

/** 수를 적은 글자를 뒤에서부터 세 자리씩 끊는다: '1073741824' → ['1', '073', '741', '824'] */
export function chunksOf(text) {
  const head = text.length % 3;
  const out = head > 0 ? [text.slice(0, head)] : [];
  for (let i = head; i < text.length; i += 3) out.push(text.slice(i, i + 3));
  return out;
}

const sideOk = (side) =>
  Array.isArray(side) &&
  side.length === 2 &&
  Number.isInteger(side[0]) &&
  Number.isInteger(side[1]) &&
  side[0] >= MIN_BASE &&
  side[0] <= MAX_BASE &&
  side[1] >= MIN_TIMES &&
  side[1] <= MAX_TIMES &&
  sideDigits(side) <= MAX_DIGITS;

/** 물음 하나가 규격에 맞는가 */
export function itemOk(item) {
  if (!item || typeof item !== 'object' || !ASKS.includes(item.ask) || !Array.isArray(item.sides)) return false;
  if (item.sides.length !== (item.ask === 'pick' ? 2 : 1)) return false;
  return item.sides.every(sideOk);
}

/** 판이 규격에 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !Array.isArray(board.items)) return 'no-board';
  if (board.items.length < 1 || board.items.length > MAX_ITEMS) return 'items';
  if (!board.items.every(itemOk)) return 'item';
  return null;
}

export const copyItem = (item) => ({ ask: item.ask, sides: item.sides.map((side) => side.slice()) });
export const copyBoard = (board) => ({ items: board.items.map(copyItem) });

/** 물음 하나의 답: 고르기는 큰 쪽과 두 수의 숫자 개수, 숫자 세기는 숫자의 개수 */
export function solveItem(item) {
  if (item.ask === 'digits') return { ask: 'digits', digits: sideDigits(item.sides[0]) };
  const [a, b] = item.sides;
  return { ask: 'pick', answer: compareSides(a, b), digits: [sideDigits(a), sideDigits(b)] };
}

/** 판을 푼다. 모든 판이 답이 있는 판이다 */
export function solve(board) {
  return { possible: true, items: board.items.map(solveItem) };
}

/** 글로 적은 물음을 읽는다: '2^10 10^3'은 고르기, '#2^30'은 숫자 세기 */
export function readItem(text) {
  const digits = text.startsWith('#');
  const sides = text
    .replace('#', '')
    .trim()
    .split(/\s+/)
    .map((part) => part.split('^').map(Number));
  return { ask: digits ? 'digits' : 'pick', sides };
}
