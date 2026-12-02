// 통 세 개로 물 재기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 통의 크기와 만들 양은 시드 난수(rng.js)로 고른다.
// 통의 크기는 왼쪽부터 작은 차례로 놓는다. 잘 알려진 통의 짝(3과 5, 3·5·8, 5·8·12, 3·7·10)은 내지 않는다.
//
//   1단계 수도와 통 둘: 수도 있는 판, 통 둘(2~9리터). 가장 적은 붓기 수 2~4번. 첫 판은 3리터와 7리터 통으로 4리터(두 번).
//   2단계 닫힌 세 통: 닫힌 판, 통 셋(가장 큰 통 6~10리터). 셋에 하나는 두 통에 똑같이 나누는 판. 가장 적은 붓기 수 3~6번.
//   3단계 될까요, 안 될까요?: 수도 있는 판, 통 둘이나 셋(2~10리터). 여섯 판에 둘은 안 되는 판(2번이 첫 안 되는 판: 4리터와 6리터 통으로 5리터).
//     안 되는 판은 모두 통의 크기가 다 2씩(또는 3씩) 뛰어 세는 수인데 만들 양은 아닌 판이다("나온 양 점 찍기"로 보이는 까닭).
//     되는 판의 반은 그렇게 뛰어 세는 통에서 뛰어 세는 양을 만드는 판이라, 통만 보고 찍을 수 없다.
//   4단계 정한 횟수 안에: 수도 있는 통 둘, 닫힌 세 통, 수도 있는 통 셋을 차례로. 정한 횟수는 가장 적은 붓기 수(3~5번)다.
//   5단계 큰 통: 같은 세 가지를 차례로, 통이 크다(12리터까지). 가장 적은 붓기 수 6~11번. 모두 되는 판이다.
// 닫힌 판에서 모든 경우를 따져야만 아는 안 되는 판은 사다리에 내지 않는다(직접 만들기에서만 만난다).
import { biggest, boardKey, checkBoard, closedStart, copyBoard, divisorOf, solve } from './jugs.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag     'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode    'two'(수도와 통 둘) | 'closed'(닫힌 세 통) | 'maybe'(될까요, 안 될까요?) | 'limit'(정한 횟수 안에) | 'big'(큰 통) | 'make'(직접 만든다)
 *   min     되는 판의 가장 적은 붓기 수 범위
 *   mixesNo 안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'two', min: [2, 4], mixesNo: false },
  { level: 2, tag: 'basic', mode: 'closed', min: [3, 6], mixesNo: false },
  { level: 3, tag: 'applied', mode: 'maybe', min: [2, 6], mixesNo: true },
  { level: 4, tag: 'applied', mode: 'limit', min: [3, 5], mixesNo: false },
  { level: 5, tag: 'challenge', mode: 'big', min: [6, 11], mixesNo: false },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 4000;

/** 잘 알려진 통의 짝(크기를 작은 차례로) */
export const FAMOUS = ['3,5', '3,5,8', '5,8,12', '3,7,10'];

const tapBoard = (sizes, goal, limit = null) => ({ sizes, start: sizes.map(() => 0), tap: true, goal, two: false, limit });
const closedBoard = (sizes, goal, two = false, limit = null) => ({ sizes, start: closedStart(sizes), tap: false, goal, two, limit });

/** 1단계의 첫 판(7리터 통을 가득 채워 3리터 통에 부으면 4리터가 남는다), 3단계에서 처음 만나는 안 되는 판 */
export const FIRST = tapBoard([3, 7], 4);
export const FIRST_NO = tapBoard([4, 6], 5);

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 여섯 판에 둘. 연달아 나오지 않는다) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && [1, 4].includes((seed - 1) % 6);

/** 4, 5단계에서 판 번호마다의 판의 종류: 수도 있는 통 둘, 닫힌 세 통, 수도 있는 통 셋 */
export const kindAt = (seed) => ['tap2', 'closed', 'tap3'][(seed - 1) % 3];

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 판 만들기 ----

const inRange = (value, [lo, hi]) => value >= lo && value <= hi;
const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** lo~hi에서 서로 다른 크기 count개(작은 차례). step이 있으면 그 수씩 뛰어 세는 크기만 */
function sizesOf(rng, count, lo, hi, step = 1) {
  const pool = [];
  for (let size = lo; size <= hi; size++) if (size % step === 0) pool.push(size);
  const chosen = new Set();
  while (chosen.size < count) chosen.add(pick(rng, pool));
  return [...chosen].sort((a, b) => a - b);
}

/** 판이 잘 알려진 짝인가 */
export const famous = (board) => FAMOUS.includes(board.sizes.slice().sort((a, b) => a - b).join(','));

/** 통 하나를 한 번 채우거나 붓기만 해도 되는 양(통의 크기)은 만들 양으로 고르지 않는다 */
const goalOf = (rng, sizes, step = 1) => {
  const pool = [];
  for (let goal = 1; goal < biggest(sizes); goal++) if (!sizes.includes(goal) && goal % step === 0) pool.push(goal);
  return pool.length === 0 ? null : pick(rng, pool);
};

/** 판 하나를 고를 때까지 다시 뽑는다 */
function draw(rng, make, fits, what) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const board = make();
    if (board && checkBoard(board) === null && !famous(board) && fits(board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${what}`);
}

/** 되는 판이고 가장 적은 붓기 수가 범위 안인가 */
const possibleIn = (range) => (board) => {
  const found = solveOnce(board);
  return found.possible && inRange(found.min, range);
};

/** 종류마다 되는 판 하나(크기의 범위와 가장 적은 붓기 수의 범위) */
function makeKind(rng, kind, range, big) {
  if (kind === 'tap2') {
    const [lo, hi] = big ? [4, 12] : [2, 9];
    return draw(rng, () => {
      const sizes = sizesOf(rng, 2, lo, hi);
      const goal = goalOf(rng, sizes);
      return goal === null ? null : tapBoard(sizes, goal);
    }, possibleIn(range), kind);
  }
  if (kind === 'tap3') {
    const [lo, hi] = big ? [3, 12] : [2, 9];
    return draw(rng, () => {
      const sizes = sizesOf(rng, 3, lo, hi);
      const goal = goalOf(rng, sizes);
      return goal === null ? null : tapBoard(sizes, goal);
    }, possibleIn(range), kind);
  }
  // 닫힌 세 통. 두 통에 똑같이 나누는 판(two)은 가장 큰 통이 2씩 뛰어 세는 수이고 가운데 통이 그 반을 담을 수 있을 때만
  const [lo, hi] = big ? [9, 12] : [6, 10];
  return draw(rng, () => {
    const top = randInt(rng, lo, hi);
    const sizes = [...sizesOf(rng, 2, 2, top - 1), top];
    if (kind === 'split') return top % 2 === 0 && sizes[1] >= top / 2 ? closedBoard(sizes, top / 2, true) : null;
    const goal = goalOf(rng, sizes);
    return goal === null ? null : closedBoard(sizes, goal);
  }, possibleIn(range), kind);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 3 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('jugs', rung.level, seed));
  if (rung.mode === 'two') return makeKind(rng, 'tap2', rung.min, false);
  if (rung.mode === 'closed') return makeKind(rng, seed % 3 === 0 ? 'split' : 'closed', rung.min, false);
  if (rung.mode === 'maybe') {
    const jugs = seed % 2 === 0 ? 2 : 3;
    if (impossibleAt(rung, seed)) {
      // 통의 크기가 모두 step씩 뛰어 세는 수이고, 만들 양은 아니다
      return draw(rng, () => {
        const step = pick(rng, [2, 2, 3]);
        const sizes = sizesOf(rng, jugs, step, 10, step);
        const goal = goalOf(rng, sizes);
        return goal === null || goal % step === 0 ? null : tapBoard(sizes, goal);
      }, (board) => solveOnce(board).reason === 'divisor' && divisorOf(board) >= 2, 'no');
    }
    // 되는 판: 판 번호를 6으로 나눈 나머지로 반은 뛰어 세는 통(만들 양도 뛰어 세는 양), 반은 그렇지 않은 통
    const stepped = [0, 3, 5].includes(seed % 6);
    return draw(rng, () => {
      const step = stepped ? pick(rng, [2, 3]) : 1;
      const sizes = sizesOf(rng, jugs, Math.max(2, step), 10, step);
      const goal = goalOf(rng, sizes, step);
      return goal === null ? null : tapBoard(sizes, goal);
    }, (board) => possibleIn(rung.min)(board) && (divisorOf(board) >= 2) === stepped, stepped ? 'stepped' : 'plain');
  }
  const kind = kindAt(seed);
  const big = rung.mode === 'big';
  // 5단계의 닫힌 판은 셋에 하나쯤 두 통에 똑같이 나누는 판
  const closedKind = big && seed % 9 === 5 ? 'split' : 'closed';
  const board = makeKind(rng, kind === 'closed' ? closedKind : kind, rung.min, big);
  // 4단계: 정한 횟수는 가장 적은 붓기 수다
  return rung.mode === 'limit' ? { ...board, limit: solveOnce(board).min } : board;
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
  return { level, seed, small: shrink, board: boardAt(rung, shrink ? 1 : seed) };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (boardKey(boardAt(rung, next)) === boardKey(before)) next += 1;
  return next;
}

// ---- 직접 만든 판 ----

/**
 * 직접 만든 판(정한 횟수는 없다). 수도 있는 판은 빈 통에서, 닫힌 판은 가장 큰 통이 가득 찬 채로 시작한다.
 * two(두 통에 똑같이)는 닫힌 판에서만 쓰고, 만들 양은 가장 큰 통의 반이다.
 */
export function madeBoard({ sizes, tap, goal, two }) {
  if (tap) return tapBoard(sizes.slice(), goal);
  return two ? closedBoard(sizes.slice(), biggest(sizes) / 2, true) : closedBoard(sizes.slice(), goal);
}

// ---- 더 작은 판 ----

/** 판의 종류: 수도가 있는가, 통 수, 두 통에 나누는가, 되는지(안 되면 그 까닭) */
export function kindOf(board) {
  const found = solveOnce(board);
  return `${board.tap ? 'tap' : 'closed'}:${board.sizes.length}:${board.two ? 'two' : 'one'}:${found.possible ? 'yes' : found.reason}`;
}

const sizeSum = (board) => board.sizes.reduce((sum, size) => sum + size, 0);

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 수도가 있는지와 통 수는 같고, 통의 크기를 모두 더한 것이 더 작고 가장 큰 통도 크지 않다.
 *   yes: 되는 판. 원래 판이 되는 판이면 가장 적은 붓기 수가 원래 판보다 많지 않다(정한 횟수가 있는 판이면 작은 판도 가장 적은 수가 정한 횟수다)
 *   no:  원래 판이 안 되는 판이면 같은 까닭으로 안 되는 판
 * 원래 판이 되는 판이면 no는 비어 있다. 더 줄일 수 없으면 둘 다 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const from = solveOnce(board);
  const jugs = board.sizes.length;
  const top = biggest(board.sizes);
  const yes = [];
  const no = [];
  const seen = new Set([boardKey({ ...board, limit: null })]);
  const rng = createRng(seedFrom('jugs-small', boardKey(board)));
  const fresh = (small) => {
    if (!small || checkBoard(small) !== null || famous(small) || sizeSum(small) >= sizeSum(board) || biggest(small.sizes) > top) return false;
    const key = boardKey(small);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
  const sizesNear = (step) => sizesOf(rng, jugs, Math.max(1, step), Math.max(top, step * jugs), step);
  for (let attempt = 0; attempt < 400 && yes.length < 2; attempt++) {
    const sizes = sizesNear(1);
    let small;
    if (board.tap) {
      const goal = goalOf(rng, sizes);
      small = goal === null ? null : tapBoard(sizes, goal);
    } else if (board.two) {
      const half = biggest(sizes) / 2;
      small = Number.isInteger(half) && sizes[jugs - 2] >= half ? closedBoard(sizes, half, true) : null;
    } else {
      const goal = goalOf(rng, sizes);
      small = goal === null ? null : closedBoard(sizes, goal);
    }
    if (!fresh(small)) continue;
    const found = solveOnce(small);
    if (!found.possible || found.min < 2 || (from.possible && found.min > from.min)) continue;
    yes.push(board.limit === null || board.limit === undefined ? small : { ...small, limit: found.min });
  }
  if (!from.possible) {
    for (let attempt = 0; attempt < 400 && no.length < 2; attempt++) {
      let small = null;
      if (from.reason === 'divisor') {
        // 같은 수씩 뛰어 세는 더 작은 통이 없으면(3, 6, 9리터처럼) 2씩 뛰어 세는 통으로
        const step = attempt % 2 === 0 ? from.divisor : 2;
        const sizes = sizesNear(step);
        const goal = goalOf(rng, sizes);
        if (goal !== null && goal % step !== 0) small = board.tap ? tapBoard(sizes, goal) : closedBoard(sizes, goal);
      } else if (from.reason === 'big') {
        const sizes = sizesNear(1);
        small = board.tap ? tapBoard(sizes, Math.min(biggest(sizes) + 1 + randInt(rng, 0, 2), 12)) : closedBoard(sizes, Math.min(biggest(sizes) + 1, 12));
      } else {
        const sizes = sizesNear(1);
        const goal = goalOf(rng, sizes);
        if (goal !== null) small = board.tap ? tapBoard(sizes, goal) : closedBoard(sizes, goal);
      }
      if (!fresh(small)) continue;
      const found = solveOnce(small);
      if (found.possible || found.reason !== from.reason) continue;
      no.push(small);
    }
  }
  return { yes, no };
}
