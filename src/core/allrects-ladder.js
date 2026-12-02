// 서로 다른 직사각형으로 나누기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 시드 난수(rng.js)로 정해 둔 목록에서 고른다.
//
// 모든 판이 기록 깨기다. 아이가 판을 서로 다른 조각으로 다 나눌 때마다 가장 좋은 값(조각의 수, 크기를 고르게 하는 판은 가장 큰 조각과
// 가장 작은 조각의 칸 수 차이)을 판에 남기고, 풀이 프로그램이 모든 경우를 따져 구한 가장 좋은 값에 닿으면 끝난다.
//   1~3단계는 조각을 가장 많이 만드는 판이다. 1단계 첫 판(1번)은 3×3 판이다(가장 많이 3개: 1×1, 1×2, 2×3).
//   4단계(놓인 조각이 있는 판)는 처음부터 조각 하나가 놓인 판이다. 놓인 조각과도 달라야 한다.
//     작은 조각부터 칸 수를 더해 본 수에 닿는 판 여섯과 닿지 않는 판 둘(4×3 판의 귀퉁이 2×2, 5×4 판을 둘로 가르는 1×4)을 섞는다.
//   5단계(크기를 고르게)는 가장 큰 조각과 가장 작은 조각의 칸 수 차이를 가장 작게 하는 판이다(조각은 둘 이상).
import { checkBoard, copyBoard, sameBoard, solve } from './allrects.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 판 [가로, 세로]의 목록에 돌린 판(세로, 가로)도 넣는다 */
const both = (list) => list.flatMap(([w, h]) => (w === h ? [[w, h]] : [[w, h], [h, w]]));

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'small'(작은 판) | 'four'(조금 큰 판) | 'big'(큰 판) | 'fixed'(놓인 조각이 있는 판) | 'even'(크기를 고르게) | 'make'(직접 만든다)
 *   goal     'most' | 'even'
 *   boards   낼 수 있는 판 [가로, 세로, 놓인 조각들]
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'small', goal: 'most', boards: [[3, 3], ...both([[3, 2], [4, 2], [4, 3], [5, 2]])].map(([w, h]) => [w, h, []]) },
  { level: 2, tag: 'basic', mode: 'four', goal: 'most', boards: [[4, 4], ...both([[5, 3], [6, 3]])].map(([w, h]) => [w, h, []]) },
  { level: 3, tag: 'applied', mode: 'big', goal: 'most', boards: [[5, 5], [6, 6], ...both([[5, 4], [6, 4], [6, 5]])].map(([w, h]) => [w, h, []]) },
  {
    level: 4,
    tag: 'applied',
    mode: 'fixed',
    goal: 'most',
    boards: [
      [4, 4, [[0, 0, 2, 2]]],
      [4, 4, [[1, 1, 1, 1]]],
      [5, 4, [[0, 0, 2, 2]]],
      [5, 4, [[2, 1, 1, 2]]],
      [5, 5, [[2, 2, 1, 1]]],
      [5, 5, [[0, 0, 3, 3]]],
      [4, 3, [[0, 0, 2, 2]]],
      [5, 4, [[2, 0, 1, 4]]],
    ],
  },
  { level: 5, tag: 'challenge', mode: 'even', goal: 'even', boards: [[3, 3], [4, 4], [5, 5], [6, 6], ...both([[4, 3], [5, 4], [6, 4], [6, 5]])].map(([w, h]) => [w, h, []]) },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 1단계의 첫 판: 3×3 판, 조각을 가장 많이(3개) */
const FIRST = { w: 3, h: 3, goal: 'most', fixed: [] };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 그 단계에서 낼 수 있는 판 모두(차례가 늘 같다) */
export function boardsOfRung(rung) {
  return (rung.boards ?? []).map(([w, h, fixed]) => ({ w, h, goal: rung.goal, fixed: fixed.map((piece) => [...piece]) }));
}

/** 그 단계의 판 번호로 고르는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  const list = boardsOfRung(rung);
  const rng = createRng(seedFrom('allrects', rung.level, seed));
  return list[randInt(rng, 0, list.length - 1)];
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

/** 놀 수 있는 판인가: 서로 다른 조각으로 나눌 수 있고, 가장 많이 나누는 판은 조각이 둘 이상 된다 */
export function playable(board) {
  if (checkBoard(board) !== null) return false;
  const found = solve(board);
  return found.possible && (board.goal !== 'most' || found.best >= 2);
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 차례: 가로를 한 칸 줄인 판, 세로를 한 칸 줄인 판.
 * 놓인 조각은 줄인 판에 다 들어가는 것만 둔다. 놀 수 있는 판만, 둘까지 낸다. 안 되는 판이 없는 형식이라 no는 늘 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const candidates = [];
  for (const [w, h] of [[board.w - 1, board.h], [board.w, board.h - 1]]) {
    const fixed = board.fixed.filter(([x, y, pw, ph]) => x + pw <= w && y + ph <= h).map((piece) => [...piece]);
    candidates.push({ w, h, goal: board.goal, fixed });
  }
  const yes = [];
  for (const small of candidates) {
    if (yes.length >= 2) break;
    if (checkBoard(small) !== null || sameBoard(small, board) || yes.some((item) => sameBoard(item, small))) continue;
    if (!playable(small)) continue;
    yes.push(small);
  }
  return { yes, no: [] };
}

// ---- 직접 만든 판 ----

/** 직접 만든 판(서로 다른 조각으로 나눌 수 없는 판은 풀어 볼 것이 없어 null) */
export function madeBoard(draft) {
  if (!draft || checkBoard(draft) !== null) return null;
  const board = copyBoard(draft);
  return playable(board) ? board : null;
}
