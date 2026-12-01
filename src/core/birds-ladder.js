// 새 모으기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 새는 시드 난수(rng.js)로 아무 나무에나 한 마리씩 앉힌다.
//
// 되는 판은 가장 적은 옮기기 수가 단계의 범위에 드는 판만 낸다(이미 모여 있는 판은 내지 않는다).
// 안 되는 판은 모두 번호의 합으로 까닭이 보이는 판이다(한 줄로 선 나무에서는 합이 맞으면 늘 모인다. src/core/birds.js).
//   아이는 "번호 더하기"로 지금의 합과 모두 한 나무에 앉을 때의 합을 볼 수 있다.
// 안 되는 판이 섞이는 단계(2~4단계)에서는 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 연달아 나오지 않는다.
//   1단계와 5단계에는 안 되는 판이 없다(5단계는 가장 적은 횟수를 찾는 판이다).
//   2단계에서 처음 만나는 안 되는 판(2번)은 나무 네 그루에 한 마리씩 앉은 판이다(합 10, 새 4마리).
//   4단계의 안 되는 판은 2번 자리가 합으로는 다른 나무에 모이는 판, 5번 자리가 어느 나무에도 모이지 않는 판이다.
import { boardKey, copyBoard, forcedTree, isGathered, onePerTree, sameBoard, solve, totalOf } from './birds.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag     'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode    'gather'(모아 보기, 모두 되는 판) | 'count'(나무 수 바꾸기, 한 그루에 한 마리) | 'mixed'(빈 나무와 두 마리)
 *           | 'target'(정해진 나무) | 'fewest'(가장 적게 모으기, 모두 되는 판) | 'make'(직접 만든다)
 *   trees   나무 수 범위, birds 새 수 범위, min 되는 판의 가장 적은 옮기기 수 범위
 *   yes, no 한 그루에 한 마리 판(2단계)에서 되는 판과 안 되는 판의 나무 수 목록
 *   mixesNo 안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'gather', trees: [3, 5], birds: [2, 4], min: [1, 2], mixesNo: false },
  { level: 2, tag: 'basic', mode: 'count', yes: [3, 5, 7, 9], no: [4, 6, 8], mixesNo: true },
  { level: 3, tag: 'applied', mode: 'mixed', trees: [4, 7], birds: [3, 6], min: [2, 4], mixesNo: true },
  { level: 4, tag: 'applied', mode: 'target', trees: [5, 8], birds: [3, 6], min: [2, 4], mixesNo: true },
  { level: 5, tag: 'challenge', mode: 'fewest', trees: [7, 9], birds: [6, 9], min: [3, 6], mixesNo: false },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 3000;

/** 한 그루에 한 마리씩 앉은 판 */
export const rowOf = (n) => ({ n, birds: Array(n).fill(1), target: null });

/** 1단계의 첫 판(실패할 수 없다. 양 끝의 두 새를 가운데 나무로 날리면 끝난다), 2단계에서 처음 만나는 안 되는 판 */
const FIRST = rowOf(3);
const FIRST_NO = rowOf(4);

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 여섯 판에 둘) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && [1, 4].includes((seed - 1) % 6);

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 판 만들기 ----

/** 새 total마리를 나무 n그루에 한 마리씩 아무 나무에나 앉힌 판 */
export function scatter(rng, n, total, target = null) {
  const birds = Array(n).fill(0);
  for (let bird = 0; bird < total; bird++) birds[randInt(rng, 0, n - 1)] += 1;
  return { n, birds, target };
}

/** 빈 나무와 새가 둘 이상인 나무가 다 있는 판(3단계) */
export const mixedShape = (board) => board.birds.some((value) => value === 0) && board.birds.some((value) => value >= 2);

/** 모일 나무에 이미 앉지 않은 새의 수 */
export const awayOf = (board, tree) => totalOf(board.birds) - board.birds[tree];

/**
 * 5단계의 판: 한 번에 한 마리씩 모일 나무에 앉히면(마지막 한 번은 두 마리) 모일 나무에 없는 새의 수보다 하나 적은 횟수가 드는데, 가장 적은 수는 그보다 적다.
 * 한 번에 두 마리가 함께 앉는 짝을 찾아야 가장 적게 모인다.
 */
export const pairsMatter = (board) => {
  const found = solveOnce(board);
  return found.possible && awayOf(board, found.tree) - 1 - found.min >= 1;
};

/** 판 하나를 고를 때까지 다시 뽑는다 */
function draw(rng, make, fits, what) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const board = make();
    if (!isGathered(board.birds) && fits(board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${what}`);
}

const inRange = (value, [lo, hi]) => value >= lo && value <= hi;

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 2 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('birds', rung.level, seed));
  const no = impossibleAt(rung, seed);
  const pickIn = ([lo, hi]) => randInt(rng, lo, hi);
  const possibleIn = (board) => {
    const found = solveOnce(board);
    return found.possible && inRange(found.min, rung.min);
  };
  switch (rung.mode) {
    case 'gather':
      // 세 판에 하나는 한 그루에 한 마리씩(나무 3그루와 5그루를 번갈아), 나머지는 새가 적은 판
      if ((seed - 1) % 3 === 0) return rowOf(((seed - 1) / 3) % 2 === 0 ? 3 : 5);
      return draw(rng, () => scatter(rng, pickIn(rung.trees), pickIn(rung.birds)), possibleIn, 'gather');
    case 'count': {
      const list = no ? rung.no : rung.yes;
      return rowOf(list[randInt(rng, 0, list.length - 1)]);
    }
    case 'mixed':
      return draw(rng, () => scatter(rng, pickIn(rung.trees), pickIn(rung.birds)), (board) => mixedShape(board) && (no ? !solveOnce(board).possible : possibleIn(board)), 'mixed');
    case 'target': {
      // 안 되는 판: 2번 자리는 합으로는 다른 나무에 모이는 판(정해 둔 나무는 그 나무의 바로 옆이나 두 칸 옆), 5번 자리는 어느 나무에도 모이지 않는 판
      const other = no && (seed - 1) % 6 === 1;
      const make = () => {
        const board = scatter(rng, pickIn(rung.trees), pickIn(rung.birds));
        const forced = forcedTree(board.birds);
        if (no && other) {
          if (forced < 0) return board;
          const near = [forced - 2, forced - 1, forced + 1, forced + 2].filter((tree) => tree >= 0 && tree < board.n);
          return { ...board, target: near[randInt(rng, 0, near.length - 1)] };
        }
        return { ...board, target: forced >= 0 ? forced : randInt(rng, 0, board.n - 1) };
      };
      const fits = (board) => {
        if (board.target === null) return false;
        const found = solveOnce(board);
        if (!no) return possibleIn(board);
        return !found.possible && (other ? found.other >= 0 : found.other < 0);
      };
      return draw(rng, make, fits, 'target');
    }
    case 'fewest':
      return draw(rng, () => scatter(rng, pickIn(rung.trees), pickIn(rung.birds)), (board) => possibleIn(board) && pairsMatter(board), 'fewest');
    default:
      throw new Error(`판을 내지 않는 단계예요: ${rung.level}`);
  }
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(실패할 수 없는 1번 판)을 낸다(수준 맞추기에서 쓴다)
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
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 직접 만든 판 ----

/** 직접 만든 판(정해 둔 나무는 없다) */
export const madeBoard = (n, birds) => ({ n, birds: birds.slice(), target: null });

// ---- 더 작은 판 ----

/** 판의 종류: 한 그루에 한 마리인가, 정해 둔 나무가 있는가, (안 되는 판이면) 합으로 다른 나무에 모이는가 */
export function kindOf(board) {
  const found = solveOnce(board);
  return `${onePerTree(board) ? 'row' : 'free'}:${board.target === null ? 'any' : 'target'}:${found.possible ? 'yes' : found.other >= 0 ? 'other' : 'none'}`;
}

/** 작은 판의 크기들(나무 수, 새 수). 나무나 새를 하나둘 줄인다 */
export function smallSizes(board) {
  const { n } = board;
  const total = totalOf(board.birds);
  const sizes = [[n - 1, total], [n, total - 1], [n - 1, total - 1], [n - 2, total - 1], [n - 2, total - 2], [n - 1, total - 2]];
  return sizes.filter(([trees, birds]) => trees >= 3 && birds >= 2 && (trees < n || birds < total));
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 나무가 적거나 새가 적다.
 *   한 그루에 한 마리 판: 나무가 더 적은 한 그루에 한 마리 판(되는 판은 홀수 그루, 안 되는 판은 짝수 그루. 2그루까지)
 *   그 밖의 판: 새를 아무 나무에나 다시 앉힌 판. 정해 둔 나무가 있는 판은 작은 판에도 정해 둔 나무가 있다
 *   yes: 되는 판. 원래 판이 되는 판이면 가장 적은 수가 원래 판보다 많지 않다
 *   no:  원래 판이 안 되는 판이면 같은 종류의 안 되는 판(정해 둔 나무가 있으면, 합으로 다른 나무에 모이는지도 같다)
 * 원래 판이 되는 판이면 no는 비어 있다. 이미 모여 있는 판은 내지 않는다. 나무 3그루에 한 마리씩인 판처럼 더 줄일 수 없으면 둘 다 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const from = solveOnce(board);
  const yes = [];
  const no = [];
  if (onePerTree(board) && board.target === null) {
    for (let n = board.n - 1; n >= 2; n--) {
      const small = rowOf(n);
      const found = solveOnce(small);
      if (found.possible && (from.possible ? found.min <= from.min : true) && yes.length < 2) yes.push(small);
      if (!found.possible && !from.possible && no.length < 2) no.push(small);
    }
    return { yes, no };
  }
  const kind = kindOf(board);
  const rng = createRng(seedFrom('birds-small', boardKey(board)));
  const seen = new Set();
  for (const [trees, birds] of smallSizes(board)) {
    for (let attempt = 0; attempt < 200 && (yes.length < 2 || (!from.possible && no.length < 2)); attempt++) {
      let small = scatter(rng, trees, birds);
      if (board.target !== null) {
        // 정해 둔 나무를 돌아가며 고른다: 합이 정하는 나무(되는 판), 그 옆 나무(합으로는 다른 나무에 모이는 판), 아무 나무
        const forced = forcedTree(small.birds);
        const side = forced + (forced + 1 < trees ? 1 : -1);
        const picks = [forced, side, randInt(rng, 0, trees - 1)];
        const pick = picks[attempt % 3];
        small = { ...small, target: pick >= 0 && pick < trees ? pick : randInt(rng, 0, trees - 1) };
      }
      const key = boardKey(small);
      if (seen.has(key) || isGathered(small.birds) || onePerTree(small)) continue;
      const found = solveOnce(small);
      if (found.possible) {
        if (yes.length >= 2 || (from.possible && found.min > from.min)) continue;
        if ((small.target === null) !== (board.target === null)) continue;
        yes.push(small);
      } else {
        if (from.possible || no.length >= 2 || kindOf(small) !== kind) continue;
        no.push(small);
      }
      seen.add(key);
    }
  }
  return { yes, no };
}

