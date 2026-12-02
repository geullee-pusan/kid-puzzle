// 있는 만큼 받기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 구슬 수는 시드 난수(rng.js)로 나눈다.
//
// 되는 판은 가장 적은 옮기기 수가 단계의 범위에 드는 판만 낸다(이미 똑같은 판, 빈 그릇이 있는 판은 내지 않는다).
// 안 되는 판은 모두 "모두 몇 개"가 그릇 수로 나누어떨어지지 않는 판이다(아이가 도구로 볼 수 있는 까닭).
//   나누어떨어지는데도 안 되는 판(모든 경우를 따져야 아는 판)은 사다리에 내지 않는다. 되는 판의 구슬 수는 그런 판이 적은 수(그릇 셋은 6, 12, 18, 24개,
//   그릇 넷은 8, 16개)에서만 고르고, 풀이 프로그램이 되는 판이라고 한 판만 낸다.
// 안 되는 판이 섞이는 단계(3단계와 5단계)에서는 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 연달아 나오지 않는다.
//   3단계에서 처음 만나는 안 되는 판(2번)은 3, 5, 2개(모두 10개)인 판이다.
import { boardKey, copyBoard, isEqual, solve, totalOf } from './piles.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag     'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode    'equal'(똑같이 만들기, 모두 되는 판) | 'limit'(정한 횟수 안에, 정한 횟수는 가장 적은 수) | 'maybe'(될까요, 안 될까요?)
 *           | 'fewest'(가장 적게 옮기기, 모두 되는 판) | 'four'(네 그릇) | 'make'(직접 만든다)
 *   bowls   그릇 수, totals 되는 판의 구슬 수 목록, noTotals 안 되는 판의 구슬 수 목록, min 되는 판의 가장 적은 옮기기 수 범위
 *   mixesNo 안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'equal', bowls: 3, totals: [6, 12, 12, 18, 24], min: [1, 2], mixesNo: false },
  { level: 2, tag: 'basic', mode: 'limit', bowls: 3, totals: [12, 24], min: [2, 3], mixesNo: false },
  { level: 3, tag: 'applied', mode: 'maybe', bowls: 3, totals: [12, 24], noTotals: [10, 11, 13, 14, 16, 17, 19, 20, 22, 23], min: [2, 4], mixesNo: true },
  { level: 4, tag: 'applied', mode: 'fewest', bowls: 3, totals: [24], min: [3, 5], mixesNo: false },
  { level: 5, tag: 'challenge', mode: 'four', bowls: 4, totals: [8, 16, 16], noTotals: [10, 11, 13, 14, 15, 17, 18, 19], min: [2, 4], mixesNo: true },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 3000;

/** 1단계의 첫 판(다 그릇이 가 그릇에 2개를 주면 한 번에 4, 4, 4개가 된다), 3단계에서 처음 만나는 안 되는 판 */
const FIRST = { heaps: [4, 2, 6], limit: null };
const FIRST_NO = { heaps: [3, 5, 2], limit: null };

/** 그릇 셋, 그릇 넷에서 되는 판을 내는 구슬 수(작은 판도 여기서 고른다) */
const YES_TOTALS = { 3: [6, 12, 18, 24], 4: [8, 16] };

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

/** 구슬 total개를 그릇 bowls개에 한 개 이상씩 나눈다(자르는 자리를 아무렇게나 고른다) */
export function split(rng, bowls, total) {
  const cuts = new Set();
  while (cuts.size < bowls - 1) cuts.add(randInt(rng, 1, total - 1));
  const marks = [0, ...[...cuts].sort((a, b) => a - b), total];
  return marks.slice(1).map((mark, index) => mark - marks[index]);
}

const inRange = (value, [lo, hi]) => value >= lo && value <= hi;
const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 판 하나를 고를 때까지 다시 뽑는다 */
function draw(rng, make, fits, what) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const board = make();
    if (!isEqual(board.heaps) && fits(board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${what}`);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 3 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('piles', rung.level, seed));
  if (impossibleAt(rung, seed)) {
    return draw(rng, () => ({ heaps: split(rng, rung.bowls, pick(rng, rung.noTotals)), limit: null }), (board) => !solveOnce(board).possible, 'no');
  }
  const make = () => ({ heaps: split(rng, rung.bowls, pick(rng, rung.totals)), limit: null });
  const fits = (board) => {
    const found = solveOnce(board);
    return found.possible && inRange(found.min, rung.min);
  };
  const board = draw(rng, make, fits, rung.mode);
  // 2단계: 정한 횟수는 가장 적은 옮기기 수다
  return rung.mode === 'limit' ? { heaps: board.heaps, limit: solveOnce(board).min } : board;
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

/** 직접 만든 판(정한 횟수는 없다) */
export const madeBoard = (heaps) => ({ heaps: heaps.slice(), limit: null });

// ---- 더 작은 판 ----

/** 판의 종류: 그릇 수, 정한 횟수가 있는가, 되는지(안 되면 그 까닭) */
export function kindOf(board) {
  const found = solveOnce(board);
  return `${board.heaps.length}:${board.limit === null ? 'free' : 'limit'}:${found.possible ? 'yes' : found.reason}`;
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 그릇 수는 같고 구슬이 더 적다. 빈 그릇이 없고 이미 똑같은 판은 내지 않는다.
 *   yes: 되는 판. 원래 판이 되는 판이면 가장 적은 수가 원래 판보다 많지 않다(정한 횟수가 있는 판이면 작은 판도 가장 적은 수가 정한 횟수다)
 *   no:  원래 판이 안 되는 판이면 같은 까닭으로 안 되는 판(모두 몇 개가 나누어떨어지지 않는 판, 또는 모든 경우를 해 봐도 안 되는 판)
 * 원래 판이 되는 판이면 no는 비어 있다. 그릇 셋에 구슬 6개인 판처럼 더 줄일 수 없으면 둘 다 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const bowls = board.heaps.length;
  const total = totalOf(board.heaps);
  const from = solveOnce(board);
  const yes = [];
  const no = [];
  const rng = createRng(seedFrom('piles-small', boardKey(board)));
  const seen = new Set();
  const yesTotals = YES_TOTALS[bowls].filter((value) => value < total);
  for (const small of yesTotals.slice().reverse()) {
    for (let attempt = 0; attempt < 200 && yes.length < 2; attempt++) {
      const heaps = split(rng, bowls, small);
      const key = heaps.join(',');
      if (seen.has(key) || isEqual(heaps)) continue;
      seen.add(key);
      const found = solveOnce({ heaps, limit: null });
      if (!found.possible || (from.possible && found.min > from.min)) continue;
      yes.push({ heaps, limit: board.limit === null ? null : found.min });
    }
  }
  if (!from.possible) {
    // 같은 까닭으로 안 되는 판: 원래 판보다 구슬이 적은 판(그릇 수보다 둘 이상 많게)
    for (let small = total - 1; small >= bowls + 2 && no.length < 2; small--) {
      if ((small % bowls === 0) !== (from.reason === 'search')) continue;
      for (let attempt = 0; attempt < 60 && no.length < 2; attempt++) {
        const heaps = split(rng, bowls, small);
        const key = heaps.join(',');
        if (seen.has(key) || isEqual(heaps)) continue;
        seen.add(key);
        const found = solveOnce({ heaps, limit: null });
        if (found.possible || found.reason !== from.reason) continue;
        no.push({ heaps, limit: null });
        break;
      }
    }
  }
  return { yes, no };
}
