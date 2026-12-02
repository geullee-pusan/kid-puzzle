// 같은 수 카드 사이에 끼워 넣기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 쌍의 수, 미리 놓을 카드와 자리는 시드 난수(rng.js)로 고른다.
// 사다리의 판은 모두 규칙 'gap'(두 k 사이에 카드 k장)이다. 규칙 'near'는 직접 만들기에서만 고른다.
//
//   1단계 작은 판: 세 쌍(첫 판은 빈 판, 나머지는 한 장을 미리 놓은 판). 셋에 하나는 두 쌍이나 한 쌍(안 되는 판. 첫 안 되는 판은 2번의 두 쌍).
//   2단계 네 쌍: 네 쌍의 빈 판이나 한두 장을 미리 놓은 판. 모두 되는 판이다.
//   3단계 될까요 안 될까요?: 세 쌍, 네 쌍의 빈 판, 일곱 쌍에 넉 장을 미리 놓은 판. 셋에 하나는 다섯 쌍이나 여섯 쌍의 빈 판(안 되는 판).
//   4단계 미리 놓은 카드: 일곱 쌍, 여덟 쌍에 맞게 채우는 방법이 하나뿐이게 미리 놓은 판. 셋에 하나는 안 되는 판:
//     미리 놓은 카드 하나의 짝이 갈 자리가 없는 판(네 쌍, 일곱 쌍, 여덟 쌍), 다섯 쌍이나 여섯 쌍에 두 장을 미리 놓은 판.
//   5단계 큰 판: 일곱 쌍, 여덟 쌍에 많아야 두 장을 미리 놓은 판. 셋에 하나는 여섯 쌍(두 장을 미리 놓은 판), 아홉 쌍, 열 쌍의 빈 판(안 되는 판).
// 안 되는 판은 모두 "자리마다 해와 달"로 셀 수 있는 판(무늬로 안 되는 쌍의 수)이거나, 미리 놓은 카드의 짝이 갈 자리가 없는 판이다.
// 둘 다 아닌데 안 되는 판(모든 경우를 따져야만 아는 판)은 사다리에 내지 않는다.
import { allArrangements, boardKey, checkBoard, copyBoard, countCompletions, emptyBoard, patternOk, partnerSpots, sameBoard, solve, stuckGiven } from './cardgap.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'small'(작은 판) | 'four'(네 쌍) | 'maybe'(될까요 안 될까요?) | 'given'(미리 놓은 카드) | 'big'(큰 판) | 'make'(직접 만든다)
 *   mixesNo  안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'small', mixesNo: true },
  { level: 2, tag: 'basic', mode: 'four', mixesNo: false },
  { level: 3, tag: 'applied', mode: 'maybe', mixesNo: true },
  { level: 4, tag: 'applied', mode: 'given', mixesNo: true },
  { level: 5, tag: 'challenge', mode: 'big', mixesNo: true },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 1단계의 첫 판: 세 쌍의 빈 판 */
export const FIRST = emptyBoard(3);
/** 1단계의 첫 안 되는 판(2번): 두 쌍의 빈 판 */
export const FIRST_NO = emptyBoard(2);

/** 판을 만들어 볼 수 있는 가장 많은 횟수(넘으면 첫 판으로 대신한다) */
const TRIES = 200;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 셋에 하나. 연달아 나오지 않는다) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && (seed - 1) % 3 === 1;

/** 순서를 섞는다(시드 난수) */
function shuffle(rng, list) {
  const out = list.slice();
  for (let at = out.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [out[at], out[other]] = [out[other], out[at]];
  }
  return out;
}

const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 맞게 놓는 줄들(쌍의 수마다 한 번만 센다) */
const arrangementMemo = new Map();
function arrangements(n) {
  if (!arrangementMemo.has(n)) arrangementMemo.set(n, allArrangements(n, 'gap'));
  return arrangementMemo.get(n);
}

/** 맞게 놓은 줄 하나에서 몇 자리를 미리 놓은 판 */
function revealed(solution, seats) {
  const given = new Array(solution.length).fill(0);
  for (const seat of seats) given[seat] = solution[seat];
  return { n: solution.length / 2, rule: 'gap', given };
}

/** 맞게 놓은 줄 하나에서 아무 자리나 m장을 미리 놓은 판 */
function partialBoard(rng, n, m) {
  const solution = pick(rng, arrangements(n));
  const seats = shuffle(rng, solution.map((_, seat) => seat)).slice(0, m);
  return revealed(solution, seats);
}

/** 맞게 채우는 방법이 하나뿐이게 미리 놓은 판: 자리를 하나씩 더 놓다가 하나뿐이 되면, 빼도 하나뿐인 자리는 다시 뺀다 */
function uniqueBoard(rng, n) {
  const solution = pick(rng, arrangements(n));
  const order = shuffle(rng, solution.map((_, seat) => seat));
  const chosen = [];
  for (const seat of order) {
    chosen.push(seat);
    if (countCompletions(revealed(solution, chosen), { limit: 2 }).count === 1) break;
  }
  for (const seat of shuffle(rng, chosen)) {
    const fewer = chosen.filter((item) => item !== seat);
    if (countCompletions(revealed(solution, fewer), { limit: 2 }).count === 1) chosen.splice(chosen.indexOf(seat), 1);
  }
  return revealed(solution, chosen);
}

/**
 * 미리 놓은 카드 하나의 짝이 갈 자리가 없는 판.
 *   edge: 가장 큰 수 하나를 가운데 두 자리 가운데 하나에 놓는다(짝이 갈 두 자리가 모두 판 밖이다)
 *   block: 맞게 놓은 줄에서 두세 장을 미리 놓고, 짝이 갈 두 자리가 판 밖이거나 그 카드들로 막힌 자리에 다른 수 하나를 놓는다
 */
function stuckBoard(rng, n, kind) {
  if (kind === 'edge') {
    const given = new Array(2 * n).fill(0);
    given[n - 1 + randInt(rng, 0, 1)] = n;
    return { n, rule: 'gap', given };
  }
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const board = partialBoard(rng, n, randInt(rng, 2, 3));
    const used = new Set(board.given.filter((value) => value > 0));
    const spots = [];
    for (let k = 2; k <= n; k++) {
      if (used.has(k)) continue;
      board.given.forEach((value, seat) => {
        if (value !== 0) return;
        const trial = board.given.slice();
        trial[seat] = k;
        // 판 밖이 아닌 자리 하나는 미리 놓은 카드로 막혀 있어야 한다(막힌 것을 보게)
        const inside = [seat - k - 1, seat + k + 1].filter((spot) => spot >= 0 && spot < 2 * n);
        if (inside.length > 0 && partnerSpots('gap', trial, k, seat).length === 0) spots.push({ k, seat });
      });
    }
    if (spots.length === 0) continue;
    const { k, seat } = pick(rng, spots);
    board.given[seat] = k;
    return board;
  }
  return stuckBoard(rng, n, 'edge');
}

/** 무늬로 안 되는 쌍의 수에 m장을 미리 놓은 판. 미리 놓은 카드는 저마다 짝이 갈 자리가 있다 */
function patternBoard(rng, n, m) {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const given = new Array(2 * n).fill(0);
    const numbers = shuffle(rng, Array.from({ length: n }, (_, at) => at + 1)).slice(0, m);
    const seats = shuffle(rng, given.map((_, seat) => seat)).slice(0, m);
    numbers.forEach((k, at) => {
      given[seats[at]] = k;
    });
    const board = { n, rule: 'gap', given };
    if (m > 0 && stuckGiven(board)) continue;
    return board;
  }
  return emptyBoard(n);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 1 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('cardgap', rung.level, seed));
  const no = impossibleAt(rung, seed);
  if (rung.mode === 'small') {
    if (no) return emptyBoard(pick(rng, [1, 2, 2]));
    return partialBoard(rng, 3, 1);
  }
  if (rung.mode === 'four') {
    if (seed === 1) return emptyBoard(4);
    return partialBoard(rng, 4, randInt(rng, 0, 2));
  }
  if (rung.mode === 'maybe') {
    if (no) return emptyBoard(pick(rng, [5, 6]));
    const [n, m] = pick(rng, [[3, 0], [4, 0], [4, 0], [7, 4], [7, 4]]);
    return partialBoard(rng, n, m);
  }
  if (rung.mode === 'given') {
    if (no) {
      // 안 되는 판은 짝이 갈 자리가 없는 판과 무늬로 안 되는 판을 번갈아 낸다
      if (Math.floor((seed - 1) / 3) % 2 === 0) return stuckBoard(rng, pick(rng, [4, 7, 8]), pick(rng, ['edge', 'block', 'block']));
      return patternBoard(rng, pick(rng, [5, 6]), 2);
    }
    return uniqueBoard(rng, pick(rng, [7, 8]));
  }
  // 큰 판
  if (no) {
    const n = pick(rng, [6, 9, 10]);
    return patternBoard(rng, n, n === 6 ? 2 : 0);
  }
  return partialBoard(rng, pick(rng, [7, 8]), randInt(rng, 0, 2));
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(첫 판)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const board = boardAt(rung, shrink ? 1 : seed);
  return { level, seed, small: shrink, board: checkBoard(board) === null ? board : copyBoard(FIRST) };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판 ----

const smallMemo = new Map();

/** 짝이 갈 자리가 판 밖인 판(가장 큰 수를 가운데에): 되는 쌍의 수에서만 만든다 */
const edgeBoard = (n) => {
  const given = new Array(2 * n).fill(0);
  given[n - 1] = n;
  return { n, rule: 'gap', given };
};

/**
 * 더 작은 판들(쌍이 더 적은 판). 같은 판에는 늘 같은 판들이 나온다.
 *   yes  되는 판(쌍이 많은 것부터 셋. 미리 놓은 카드가 없는 판)
 *   no   안 되는 판(원래 판이 안 되는 판일 때만). 무늬로 안 되는 판이면 무늬로 안 되는 더 작은 판, 짝이 갈 자리가 없는 판이면 가장 큰 수를 가운데 둔 더 작은 판
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const key = boardKey(board);
  if (smallMemo.has(key)) return smallMemo.get(key);
  if (smallMemo.size >= 200) smallMemo.clear();
  const from = solve(board);
  const yes = [];
  const no = [];
  for (let n = board.n - 1; n >= 1; n--) {
    const small = emptyBoard(n, board.rule);
    if (patternOk(n, board.rule) && countCompletions(small, { limit: 1 }).count > 0) {
      if (yes.length < 3) yes.push(small);
      if (!from.possible && from.reason === 'stuck' && board.rule === 'gap' && no.length < 3) no.push(edgeBoard(n));
    } else if (!from.possible && from.reason === 'pattern' && no.length < 3) no.push(small);
  }
  const result = { yes, no };
  smallMemo.set(key, result);
  return result;
}
