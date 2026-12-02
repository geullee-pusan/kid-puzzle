// 점 지워 네모 없애기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 점 판. 같은 번호는 늘 같은 판이다. 판은 시드 난수(rng.js)로 고른다.
//
// 모든 판이 기록 깨기다. 아이가 정사각형을 모두 없앴을 때 지운 가장 적은 점의 수를 판에 남기고, 풀이 프로그램이 모든 경우를 따져 구한
// 가장 적은 수에 닿으면 끝난다. 안 되는 판은 없다(점을 모두 지우면 정사각형이 남지 않는다).
//   1~3단계는 반듯한 정사각형(변이 금을 따라가는 것)만 센다. 4~5단계의 비스듬한 판은 비스듬한 정사각형도 센다.
//   1단계 첫 판(1번)은 3×3 판이다. 가장 적게 지우는 수는 2개다(가운데 점과 귀퉁이 점 하나).
//   3단계(빠진 점이 있는 판)는 5×5 판에 처음부터 빠진 점이 3~5개 있고 가장 적게 지우는 수가 4~6개인 판이다.
import { boardKey, boardSquares, checkBoard, copyBoard, sameBoard, solve } from './nosquare.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'small'(3×3 판) | 'four'(4×4 판) | 'holes'(빠진 점이 있는 판) | 'tilt'(비스듬한 것도) | 'big'(큰 판) | 'make'(직접 만든다)
 *   boards   낼 수 있는 판 목록(정해 둔 판). holes가 있는 단계는 판 번호마다 빠진 점을 고른다
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'small', boards: [[3, false, []], [3, false, [0]], [3, false, [2]], [3, false, [6]], [3, false, [8]], [3, false, [1]], [3, false, [3]], [3, false, [5]], [3, false, [7]]] },
  { level: 2, tag: 'basic', mode: 'four', boards: [[4, false, []], ...Array.from({ length: 16 }, (_, point) => [4, false, [point]])] },
  { level: 3, tag: 'applied', mode: 'holes', holes: { n: 5, tilt: false, count: [3, 5], fewest: [4, 6] } },
  { level: 4, tag: 'applied', mode: 'tilt', boards: [[3, true, []], [4, true, []], ...Array.from({ length: 16 }, (_, point) => [4, true, [point]])] },
  { level: 5, tag: 'challenge', mode: 'big', boards: [[5, false, []], [5, true, []], [6, false, []], [5, true, [12]]] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 1단계의 첫 판: 빠진 점이 없는 3×3 판, 반듯한 정사각형만(가장 적게 지우는 수 2개) */
const FIRST = { n: 3, tilt: false, holes: [] };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 정해 둔 판이 있는 단계에서 낼 수 있는 판 모두(차례가 늘 같다) */
export function boardsOfRung(rung) {
  return (rung.boards ?? []).map(([n, tilt, holes]) => ({ n, tilt, holes: [...holes] }));
}

/** 빠진 점을 고르는 단계: 판 번호로 빠진 점을 골라, 가장 적게 지우는 수가 정한 범위에 드는 판이 나올 때까지 다시 고른다 */
function holesBoard(rung, seed) {
  const { n, tilt, count, fewest } = rung.holes;
  const rng = createRng(seedFrom('nosquare', rung.level, seed));
  for (;;) {
    const many = randInt(rng, count[0], count[1]);
    const picked = new Set();
    while (picked.size < many) picked.add(randInt(rng, 0, n * n - 1));
    const board = { n, tilt, holes: [...picked].sort((a, b) => a - b) };
    const found = solve(board).fewest;
    if (found >= fewest[0] && found <= fewest[1]) return board;
  }
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.holes) return holesBoard(rung, seed);
  const list = boardsOfRung(rung);
  const rng = createRng(seedFrom('nosquare', rung.level, seed));
  return copyBoard(list[randInt(rng, 0, list.length - 1)]);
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
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 차례:
 *   비스듬한 것도 세는 판이면 같은 판에서 반듯한 것만 세는 판,
 *   한 줄이 작은 판(빠진 점은 작은 판 안에 드는 것만 둔다), 비스듬한 판이면 한 줄이 작고 반듯한 것만 세는 판,
 *   빠진 점이 없는 3×3 판이면 귀퉁이 점이 빠진 3×3 판.
 * 정사각형이 하나라도 있고 가장 적게 지우는 수가 원래 판보다 많지 않은 판만, 둘까지 낸다. 안 되는 판이 없는 형식이라 no는 늘 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const { n, tilt, holes } = board;
  const candidates = [];
  if (tilt) candidates.push({ n, tilt: false, holes: [...holes] });
  if (n > 3) {
    const shrunk = holes.filter((point) => point % n < n - 1 && Math.floor(point / n) < n - 1).map((point) => (Math.floor(point / n) * (n - 1)) + (point % n));
    candidates.push({ n: n - 1, tilt, holes: shrunk });
    if (tilt) candidates.push({ n: n - 1, tilt: false, holes: shrunk });
  }
  if (n === 3 && !tilt && holes.length === 0) candidates.push({ n: 3, tilt: false, holes: [0] });
  const top = solve(board).fewest;
  const yes = [];
  for (const small of candidates) {
    if (yes.length >= 2) break;
    if (checkBoard(small) !== null || sameBoard(small, board) || yes.some((item) => sameBoard(item, small))) continue;
    if (boardSquares(small).length === 0 || solve(small).fewest > top) continue;
    yes.push(small);
  }
  return { yes, no: [] };
}

// ---- 직접 만든 판 ----

/** 직접 만든 판(정사각형이 하나도 없는 판은 풀어 볼 것이 없어 null) */
export function madeBoard(draft) {
  if (!draft || checkBoard(draft) !== null) return null;
  const board = copyBoard(draft);
  return boardSquares(board).length === 0 ? null : board;
}

export { boardKey };
