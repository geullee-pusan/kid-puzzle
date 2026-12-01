// 어느 쪽이 클까의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 정해 둔 판을 차례로 돈다(테스트가 모든 답을 다른 방법으로 다시 구한다).
// 판마다 물음이 셋이다. 모두 답이 있는 판이다.
//
//   1단계 세어 볼 수 있는 수(기본): 펼치면 세 자리까지인 두 수. 판마다 같은 수가 하나 있다(2를 4번과 4를 2번 같은)
//   2단계 하나만 다를 때(기본): 곱하는 수가 같고 횟수가 다르거나, 횟수가 같고 곱하는 수가 다르다. 셋째 물음은 둘 다 큰 쪽이 있다
//   3단계 묶어서 같은 수로(응용): 4와 2, 9와 3, 8과 2, 27과 3, 25와 5처럼 같은 곱하는 수로 바꿀 수 있는 두 수(같은 수가 섞인다)
//   4단계 천쯤으로 어림(응용): 2를 10번 곱한 수(1024)와 10을 3번 곱한 수(1000)에서 시작해 2를 20번, 30번 …과 10을 여러 번 곱한 수를 견준다.
//         가운데 물음은 "숫자가 몇 개일까요?"(자물쇠)다
//   5단계 묶음으로 견주기(도전): 곱하는 수도 횟수도 다르고 같은 곱하는 수로 바꿀 수 없다. 두 횟수를 똑같이 나누는 묶음 수가 있어서
//         묶음 하나끼리 견주면 보인다(2를 100번과 3을 60번은 20묶음으로 32와 27). 곱하는 수가 큰 쪽이나 횟수가 많은 쪽이 지는 물음이다
import { checkBoard, copyBoard, explain, gcd, readItem, sideDigits, solve, solveItem } from './bigger.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'small' | 'one' | 'regroup' | 'thousand' | 'tough' | 'make'
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'small' },
  { level: 2, tag: 'basic', mode: 'one' },
  { level: 3, tag: 'applied', mode: 'regroup' },
  { level: 4, tag: 'applied', mode: 'thousand' },
  { level: 5, tag: 'challenge', mode: 'tough' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 직접 만들기에서 고를 수 있는 곱하는 수와 횟수 */
export const MAKE_BASE = [2, 20];
export const MAKE_TIMES = [2, 100];
export const FIRST_MAKE = [
  [2, 10],
  [10, 3],
];

const board = (...texts) => ({ items: texts.map(readItem) });

/** 단계마다 정해 둔 판(차례로 돈다). '#'이 붙은 것은 숫자 세기 물음이다 */
export const BOARDS = {
  1: [board('2^5 5^2', '2^4 4^2', '2^3 3^2'), board('4^3 3^4', '2^6 8^2', '6^2 2^5'), board('7^2 2^7', '3^3 5^2', '2^6 4^3'), board('2^8 4^4', '3^5 5^3', '10^2 2^7')],
  2: [board('2^9 2^8', '3^6 4^6', '3^7 2^5'), board('5^7 5^9', '9^5 8^5', '6^4 7^6'), board('2^20 2^19', '11^8 12^8', '4^12 3^10'), board('7^11 7^12', '13^9 12^9', '5^9 6^15')],
  3: [board('4^5 2^9', '9^4 3^8', '8^3 2^10'), board('3^20 9^9', '4^6 8^4', '27^3 3^10'), board('16^3 2^11', '25^4 5^9', '2^12 8^4'), board('4^7 2^15', '9^6 27^4', '8^5 4^7')],
  4: [
    board('2^10 10^3', '#2^20', '10^6 2^20'),
    board('#2^20', '4^15 10^9', '10^12 2^40'),
    board('2^30 10^9', '#2^40', '2^50 10^15'),
    board('10^9 8^10', '#2^50', '2^60 10^18'),
    board('8^10 10^9', '#2^30', '10^10 2^33'),
  ],
  5: [board('2^100 3^60', '7^20 2^60', '3^50 2^80'), board('2^50 5^20', '2^70 5^30', '3^40 5^30'), board('6^20 2^50', '2^35 11^10', '3^30 2^50'), board('2^70 10^20', '5^40 3^60', '2^90 3^60')],
};

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(1번 판)을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const list = BOARDS[level];
  return { level, seed, small: shrink, board: copyBoard(list[((shrink ? 1 : seed) - 1) % list.length]) };
}

/** 다음 판 번호(정해 둔 판을 차례로 돈다. 이웃한 판은 늘 다르다) */
export function nextSeed(level, seed) {
  return seed + 1;
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = JSON.stringify(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 직접 만든 판 ----

/** 직접 고른 두 수로 해 볼 판: 고르기 물음 하나 */
export function madeBoard(a, b) {
  return { items: [{ ask: 'pick', sides: [a.slice(), b.slice()] }] };
}

// ---- 더 작은 판 ----

const maxDigits = (item) => Math.max(...item.sides.map(sideDigits));

/**
 * 물음 하나의 더 작은 꼴들(작은 것부터). 곱하는 수는 그대로 두고 횟수만 줄인다. 횟수는 2번 이상이다.
 *   고르기: 두 횟수를 함께 나누는 수 d로 둘 다 나눈 꼴(큰 쪽이 늘 그대로다. d가 클수록 작다)을 먼저 둔다.
 *           그런 꼴이 없으면 같은 꼴(곱하는 수가 같거나, 횟수가 같거나, 같은 곱하는 수로 바꿀 수 있다)일 때만, 큰 쪽(또는 같아요)이 그대로이고
 *           더 짧은 꼴을 찾는다. 같은 곱하는 수로 바꾸었을 때 두 횟수의 차이가 원래와 가까운 것부터. 다른 꼴이면 더 작은 꼴이 없다
 *   숫자 세기: 횟수를 10번, 20번 줄인 꼴(10번 이상)
 */
export function smallerItems(item) {
  const top = maxDigits(item);
  if (item.ask === 'digits') {
    const [[base, times]] = item.sides;
    return [times - 10, times - 20].filter((n) => n >= 10).map((n) => ({ ask: 'digits', sides: [[base, n]] })).filter((small) => maxDigits(small) < top);
  }
  const [[b1, n1], [b2, n2]] = item.sides;
  const answer = solveItem(item).answer;
  const out = [];
  const m = gcd(n1, n2);
  for (let d = m; d >= 2; d--) {
    if (m % d !== 0 || n1 / d < 2 || n2 / d < 2) continue;
    out.push({ ask: 'pick', sides: [[b1, n1 / d], [b2, n2 / d]] });
  }
  if (out.length > 0) return out;
  // 함께 나누는 수가 없으면 같은 꼴(곱하는 수가 같거나, 횟수가 같거나, 같은 곱하는 수로 바꿀 수 있는 두 수)일 때만 찾는다
  const sameTimes = n1 === n2;
  if (b1 !== b2 && !sameTimes && !explain(...item.sides).root) return [];
  const gap = (sides) => {
    const told = explain(...sides);
    return told.root ? Math.abs(told.root.times[0] - told.root.times[1]) : Math.abs(sideDigits(sides[0]) - sideDigits(sides[1]));
  };
  const before = gap(item.sides);
  const found = [];
  for (let x = 2; x <= n1; x++) {
    for (let y = 2; y <= n2; y++) {
      if ((x === n1 && y === n2) || (sameTimes && x !== y)) continue;
      const small = { ask: 'pick', sides: [[b1, x], [b2, y]] };
      if (solveItem(small).answer !== answer || maxDigits(small) >= top) continue;
      found.push({ small, key: [maxDigits(small), Math.abs(gap(small.sides) - before), x + y] });
    }
  }
  found.sort((p, q) => p.key[0] - q.key[0] || p.key[1] - q.key[1] || p.key[2] - q.key[2]);
  return found.map((entry) => entry.small);
}

/**
 * 더 작은 판들(같은 종류로 수가 작은 판). 같은 판에는 늘 같은 판들이 나온다. 모두 답이 있는 판이라 yes만 있다.
 * 물음마다 더 작은 꼴을 차례(turn 0, 1)대로 고른다. 앞의 물음과 같은 꼴이 되면 그 물음의 다음 꼴을 쓰고, 다음 꼴이 없으면 뺀다.
 * 더 작은 꼴이 없는 물음은 뺀다. 남는 물음이 없으면 더 작은 판이 없다(1단계의 판은 대개 그렇다).
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const lists = origin.board.items.map(smallerItems);
  const yes = [];
  for (const turn of [0, 1]) {
    const items = [];
    for (const list of lists) {
      const fresh = list.slice(Math.min(turn, list.length)).concat(list.slice(0, Math.min(turn, list.length))).find((item) => !items.some((other) => JSON.stringify(other) === JSON.stringify(item)));
      if (fresh) items.push(fresh);
    }
    if (items.length === 0) continue;
    const small = { items };
    if (checkBoard(small) !== null) throw new Error('작은 판이 규격에 맞지 않아요');
    if (!yes.some((other) => JSON.stringify(other) === JSON.stringify(small))) yes.push(small);
  }
  return { yes, no: [] };
}
