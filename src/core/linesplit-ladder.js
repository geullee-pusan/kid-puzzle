// 직선으로 가르기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 시드 난수(rng.js)로 정해 둔 목록에서 고른다.
//
// 모든 판이 기록 깨기다. 아이가 모든 점을 갈라 낼 때마다 쓴 직선의 수를 판에 남기고(가장 적은 것), 풀이 프로그램이 구한 가장 적은 수에 닿으면 끝난다.
// 정해 둔 판은 모두 풀이 프로그램이 구한 가장 적은 수가 아래 끝(조각 수, 한 줄, 동그라미로 센 수. src/core/linesplit.js)과 같은 판이다.
// 그래서 테두리의 표시가 아닌 어디에 직선을 그어도 이보다 적게는 안 된다. 판은 풀이 프로그램으로 골라 적어 두었다(테스트가 다시 따진다).
//   1단계(작은 판) 점 3~4개, 직선 2개. 첫 판(1번)은 점 3개다.
//   2단계(한 줄과 동그라미) 한 줄로 선 점 3~5개(직선 2~4개)와 둥글게 놓인 점 4~6개(직선 2~3개).
//   3단계(흩어진 점) 점 5~7개, 직선 3개(조각 수로 센 아래 끝과 같다). 가로세로 직선만으로는 3개로 안 되는 판이다.
//   4단계(긴 줄과 큰 동그라미) 조각 수로 센 아래 끝보다 직선이 더 있어야 하는 판: 한 줄로 선 점 5~7개가 든 판, 둥글게 놓인 점 7개와 9개.
//   5단계(점이 많은 판) 점 8~10개, 직선 4개.
import { checkBoard, copyBoard, lowerBound, sameBoard, solve } from './linesplit.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'small'(작은 판) | 'line'(한 줄과 동그라미) | 'scatter'(흩어진 점) | 'long'(긴 줄과 큰 동그라미) | 'many'(점이 많은 판) | 'make'(직접 만든다)
 *   boards   낼 수 있는 판(점들)
 */
export const LADDER = [
  {
    level: 1,
    tag: 'basic',
    mode: 'small',
    boards: [
      [[1, 1], [6, 2], [3, 6]],
      [[2, 6], [1, 3], [5, 1], [6, 4]],
      [[5, 2], [4, 6], [1, 3], [1, 6]],
      [[2, 1], [2, 4], [5, 4], [5, 1]],
      [[1, 4], [6, 6], [1, 1]],
      [[2, 2], [5, 4], [2, 6], [5, 1]],
      [[6, 2], [1, 3], [4, 5]],
      [[1, 1], [6, 1], [3, 6], [3, 3]],
    ],
  },
  {
    level: 2,
    tag: 'basic',
    mode: 'line',
    boards: [
      [[2, 4], [4, 4], [6, 4]],
      [[1, 1], [3, 3], [5, 5], [7, 7]],
      [[3, 0], [3, 2], [3, 4], [3, 6]],
      [[0, 6], [2, 5], [4, 4], [6, 3]],
      [[2, 3], [3, 3], [4, 3], [5, 3], [6, 3]],
      [[6, 4], [3, 6], [1, 3], [5, 1]],
      [[1, 3], [4, 1], [6, 3], [5, 7], [1, 6]],
      [[7, 5], [4, 7], [1, 5], [1, 2], [4, 0], [7, 2]],
    ],
  },
  {
    level: 3,
    tag: 'applied',
    mode: 'scatter',
    boards: [
      [[4, 3], [2, 4], [6, 6], [6, 4], [4, 1]],
      [[4, 5], [3, 1], [1, 1], [6, 2], [4, 3]],
      [[3, 3], [3, 6], [3, 1], [1, 5], [5, 3]],
      [[4, 3], [6, 6], [1, 5], [3, 6], [2, 1], [2, 3]],
      [[6, 1], [4, 2], [2, 2], [1, 6], [1, 4], [6, 6]],
      [[3, 2], [6, 4], [5, 2], [1, 4], [4, 4], [6, 6]],
      [[6, 5], [2, 5], [3, 3], [1, 3], [5, 3], [4, 1]],
      [[6, 6], [3, 1], [7, 0], [4, 5], [2, 6], [5, 1], [4, 7]],
      [[6, 7], [1, 7], [5, 1], [1, 5], [4, 5], [2, 3], [7, 5]],
      [[4, 7], [4, 3], [0, 3], [2, 2], [1, 7], [7, 0], [6, 3]],
    ],
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'long',
    boards: [
      [[1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [3, 2]],
      [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 1], [1, 6]],
      [[1, 6], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]],
      [[1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [3, 5]],
      [[1, 2], [3, 0], [6, 1], [7, 4], [5, 7], [2, 7], [0, 5]],
      [[7, 3], [6, 6], [3, 7], [1, 5], [0, 2], [3, 0], [6, 1]],
      [[1, 1], [3, 0], [5, 0], [7, 2], [7, 5], [5, 6], [2, 7], [0, 5], [0, 3]],
      [[0, 7], [1, 6], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]],
    ],
  },
  {
    level: 5,
    tag: 'challenge',
    mode: 'many',
    boards: [
      [[6, 4], [5, 7], [0, 7], [7, 1], [3, 6], [3, 1], [3, 3], [5, 1]],
      [[1, 1], [0, 3], [2, 3], [7, 0], [2, 7], [7, 3], [5, 4], [5, 7]],
      [[3, 0], [1, 3], [7, 7], [3, 4], [5, 5], [5, 3], [7, 1], [7, 5]],
      [[3, 7], [6, 4], [0, 5], [7, 0], [0, 7], [2, 5], [4, 5], [4, 1], [7, 7]],
      [[4, 7], [1, 5], [4, 0], [6, 0], [7, 2], [5, 4], [2, 2], [7, 6], [5, 2]],
      [[2, 7], [7, 7], [5, 2], [1, 2], [0, 4], [5, 7], [3, 0], [6, 4], [3, 4]],
      [[6, 1], [3, 5], [4, 2], [7, 5], [4, 7], [0, 1], [0, 5], [0, 7], [7, 3], [3, 0]],
      [[6, 0], [4, 5], [6, 3], [1, 3], [1, 1], [3, 2], [2, 6], [6, 6], [3, 0], [0, 6]],
      [[0, 6], [2, 7], [3, 5], [1, 1], [1, 3], [4, 0], [7, 7], [3, 2], [5, 5], [7, 1]],
    ],
  },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 그 단계에서 낼 수 있는 판 모두(차례가 늘 같다) */
export function boardsOfRung(rung) {
  return (rung.boards ?? []).map((dots) => ({ dots: dots.map((dot) => [...dot]) }));
}

/** 그 단계의 판 번호로 고르는 판. 1단계 1번은 첫 판(점 3개)이다 */
function boardAt(rung, seed) {
  const list = boardsOfRung(rung);
  if (rung.level === 1 && seed === 1) return list[0];
  const rng = createRng(seedFrom('linesplit', rung.level, seed));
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

/** 가장 적은 직선의 수가 아래 끝과 같은 판인가(어디에 그어도 이보다 적게는 안 된다고 말할 수 있는 판) */
export function tight(board) {
  if (checkBoard(board) !== null) return false;
  const found = solve(board);
  return found.possible && found.best === lowerBound(board).best;
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들: 점 하나를 뺀 판. 같은 판에는 늘 같은 판들이 나온다. 차례: 마지막 점을 뺀 판부터 거꾸로.
 * 가장 적은 직선의 수가 아래 끝과 같은 판만, 둘까지 낸다. 안 되는 판이 없는 형식이라 no는 늘 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const yes = [];
  for (let index = board.dots.length - 1; index >= 0 && yes.length < 2; index--) {
    const small = { dots: board.dots.filter((_, at) => at !== index).map((dot) => [...dot]) };
    if (checkBoard(small) !== null || yes.some((item) => sameBoard(item, small))) continue;
    if (!tight(small)) continue;
    yes.push(small);
  }
  return { yes, no: [] };
}

// ---- 직접 만든 판 ----

/** 직접 만든 판(규격에 맞지 않으면 null). 모든 판은 가를 수 있다 */
export function madeBoard(draft) {
  if (!draft || checkBoard(draft) !== null) return null;
  const board = copyBoard(draft);
  return solve(board).possible ? board : null;
}
