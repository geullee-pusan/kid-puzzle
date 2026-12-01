// 의자 돌리기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 방의 크기, 상자, 의자와 점선 자리는 시드 난수(rng.js)로 고른다.
//
// 되는 판은 가장 적은 돌리기 수가 단계의 범위에 드는 판만 낸다(이미 점선 자리에 있는 판은 내지 않는다).
// 안 되는 판의 까닭은 아이가 볼 수 있다:
//   'colour' 바닥을 칠하면 의자와 점선 자리의 (칸의 색, 등받이 갈래) 짝이 다르다. "바닥 칠하기"를 켜면 보인다.
//   'walled' 짝은 같은데 상자가 점선 자리 쪽 바닥을 통째로 막았다. 막힌 곳이 판에 그대로 보인다(4단계에만).
// 안 되는 판이 섞이는 단계(2~4단계)에서는 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 연달아 나오지 않는다.
//   2단계에서 처음 만나는 안 되는 판(2번)은 칸 두 개인 방에서 바로 옆 칸에 같은 방향으로 놓는 판이다.
//   2단계의 안 되는 판은 모두 "바로 옆자리, 같은 방향"이다. 4단계의 2번 자리는 짝이 다른 판, 5번 자리는 상자가 막은 판이다.
//   1단계와 5단계에는 안 되는 판이 없다(5단계는 가장 적은 횟수를 찾는 판이다).
import { DIRS, boardKey, cellOf, copyBoard, openMin, pairOf, sameBoard, solve, xyOf } from './chair.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'turn'(돌려 보기, 모두 되는 판) | 'next'(바로 옆자리) | 'far'(대각선과 먼 자리) | 'boxes'(상자가 있는 방)
 *          | 'fewest'(가장 적게 돌리기, 모두 되는 판, 기록 깨기) | 'make'(직접 만든다)
 *   sizes  방의 크기 [가로, 세로] 목록, boxes 상자 수 범위, min 되는 판의 가장 적은 돌리기 수 범위
 *   mixesNo 안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'turn', sizes: [[3, 3], [4, 3], [3, 4], [4, 4]], boxes: [0, 0], min: [1, 3], mixesNo: false },
  { level: 2, tag: 'basic', mode: 'next', sizes: [[3, 2], [4, 2], [3, 3], [4, 3]], boxes: [0, 0], min: [1, 2], mixesNo: true },
  { level: 3, tag: 'applied', mode: 'far', sizes: [[4, 4], [5, 4], [4, 5], [5, 5]], boxes: [0, 0], min: [2, 6], mixesNo: true },
  { level: 4, tag: 'applied', mode: 'boxes', sizes: [[4, 4], [5, 4], [5, 5], [6, 4], [6, 5]], boxes: [3, 7], min: [3, 8], mixesNo: true },
  { level: 5, tag: 'challenge', mode: 'fewest', sizes: [[5, 5], [6, 5], [5, 6], [6, 6]], boxes: [3, 8], min: [6, 10], mixesNo: false },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 5000;

/** 1단계의 첫 판(실패할 수 없다. 오른쪽 아래 귀퉁이를 축으로 시계 방향으로 한 번 돌리면 끝난다), 2단계에서 처음 만나는 안 되는 판 */
const FIRST = { w: 3, h: 3, boxes: [], start: { cell: 4, face: 0 }, target: { cell: 5, face: 1 } };
const FIRST_NO = { w: 2, h: 1, boxes: [], start: { cell: 0, face: 0 }, target: { cell: 1, face: 0 } };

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

/** 두 칸 사이의 가로·세로 칸 수의 합 */
export function stepsBetween(w, a, b) {
  const [ax, ay] = xyOf(w, a);
  const [bx, by] = xyOf(w, b);
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/** 상자를 count개 아무 칸에나 놓은 빈 방(같은 칸에 두 번 놓지 않는다) */
function scatterBoxes(rng, w, h, count) {
  const boxes = new Set();
  while (boxes.size < Math.min(count, w * h - 2)) boxes.add(randInt(rng, 0, w * h - 1));
  return [...boxes].sort((a, b) => a - b);
}

/** 상자가 없는 칸 가운데 하나 */
function freeCell(rng, w, h, boxes) {
  const free = [];
  for (let cell = 0; cell < w * h; cell++) if (!boxes.includes(cell)) free.push(cell);
  return free[randInt(rng, 0, free.length - 1)];
}

/** 방과 상자, 아무 의자 자리와 점선 자리 */
function scatter(rng, rung) {
  const [w, h] = rung.sizes[randInt(rng, 0, rung.sizes.length - 1)];
  const boxes = scatterBoxes(rng, w, h, randInt(rng, rung.boxes[0], rung.boxes[1]));
  return {
    w,
    h,
    boxes,
    start: { cell: freeCell(rng, w, h, boxes), face: randInt(rng, 0, 3) },
    target: { cell: freeCell(rng, w, h, boxes), face: randInt(rng, 0, 3) },
  };
}

/** 바로 옆 칸 가운데 방 안의 것 */
function neighbours(w, h, cell) {
  const [x, y] = xyOf(w, cell);
  return DIRS.map(([dx, dy]) => [x + dx, y + dy])
    .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < w && ny < h)
    .map(([nx, ny]) => cellOf(w, nx, ny));
}

/**
 * 2단계의 점선 자리: 안 되는 판은 바로 옆 칸에 같은 방향,
 * 되는 판은 바로 옆 칸에 90도 돈 방향, 두 칸 옆에 같은 방향, 대각선 옆 칸에 같은 방향, 같은 칸에 반대 방향 가운데 하나
 */
function nextTarget(rng, board, no) {
  const { w, h, start } = board;
  if (no) {
    const list = neighbours(w, h, start.cell);
    return { cell: list[randInt(rng, 0, list.length - 1)], face: start.face };
  }
  const kinds = ['turned', 'two', 'diagonal', 'back'];
  const kind = kinds[randInt(rng, 0, kinds.length - 1)];
  if (kind === 'turned') {
    const list = neighbours(w, h, start.cell);
    return { cell: list[randInt(rng, 0, list.length - 1)], face: (start.face + (randInt(rng, 0, 1) === 0 ? 1 : 3)) % 4 };
  }
  if (kind === 'back') return { cell: start.cell, face: (start.face + 2) % 4 };
  const [x, y] = xyOf(w, start.cell);
  const offsets = kind === 'two' ? [[2, 0], [-2, 0], [0, 2], [0, -2]] : [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const list = offsets.map(([dx, dy]) => [x + dx, y + dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < w && ny < h);
  if (list.length === 0) return { cell: start.cell, face: (start.face + 2) % 4 };
  const [nx, ny] = list[randInt(rng, 0, list.length - 1)];
  return { cell: cellOf(w, nx, ny), face: start.face };
}

const inRange = (value, [lo, hi]) => value >= lo && value <= hi;

/** 판 하나를 고를 때까지 다시 뽑는다 */
function draw(make, fits, what) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const board = make();
    if (board.start.cell === board.target.cell && board.start.face === board.target.face) continue;
    if (fits(board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${what}`);
}

/** 상자 때문에 돌아가야 하는 판인가(상자가 없는 방에서보다 가장 적은 횟수가 많다) */
export const detour = (board) => {
  const found = solveOnce(board);
  return found.possible && found.min > openMin(board.w, board.start, board.target);
};

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 2 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('chair', rung.level, seed));
  const no = impossibleAt(rung, seed);
  const possibleIn = (board) => {
    const found = solveOnce(board);
    return found.possible && inRange(found.min, rung.min);
  };
  switch (rung.mode) {
    case 'turn':
      return draw(() => scatter(rng, rung), possibleIn, 'turn');
    case 'next':
      return draw(
        () => {
          const board = scatter(rng, rung);
          return { ...board, target: nextTarget(rng, board, no) };
        },
        (board) => (no ? solveOnce(board).reason === 'colour' : possibleIn(board)),
        'next',
      );
    case 'far':
      // 안 되는 판도 점선 자리가 두 칸 넘게 떨어져 있다(바로 옆 칸이 아니다)
      return draw(
        () => scatter(rng, rung),
        (board) => (no ? solveOnce(board).reason === 'colour' && stepsBetween(board.w, board.start.cell, board.target.cell) >= 2 : possibleIn(board)),
        'far',
      );
    case 'boxes': {
      // 2번 자리는 짝이 다른 판, 5번 자리는 짝은 같은데 상자가 막은 판. 되는 판은 상자 때문에 돌아가야 한다
      const why = no ? ((seed - 1) % 6 === 1 ? 'colour' : 'walled') : null;
      return draw(
        () => scatter(rng, rung),
        (board) => (no ? solveOnce(board).reason === why && (why !== 'colour' || stepsBetween(board.w, board.start.cell, board.target.cell) >= 2) : possibleIn(board) && detour(board)),
        `boxes:${why}`,
      );
    }
    case 'fewest':
      return draw(() => scatter(rng, rung), (board) => possibleIn(board) && detour(board), 'fewest');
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

// ---- 더 작은 판 ----

/** 판의 종류: 상자가 있는가, (안 되는 판이면) 까닭 */
export function kindOf(board) {
  const found = solveOnce(board);
  return `${board.boxes.length > 0 ? 'boxes' : 'open'}:${found.possible ? 'yes' : found.reason}`;
}

/** 작은 방의 크기들. 가로나 세로를 하나둘 줄인다(칸이 둘 이상) */
export function smallSizes(board) {
  const { w, h } = board;
  const sizes = [[w - 1, h], [w, h - 1], [w - 1, h - 1], [w - 2, h], [w, h - 2], [w - 2, h - 1], [w - 1, h - 2]];
  return sizes.filter(([sw, sh]) => sw >= 1 && sh >= 1 && sw * sh >= 2);
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 방이 더 작다(칸이 적다).
 *   yes: 되는 판. 원래 판이 되는 판이면 가장 적은 수가 원래 판보다 많지 않다. 상자가 있는 판이면 작은 판에도 상자가 있다
 *   no:  원래 판이 안 되는 판이면 같은 까닭의 안 되는 판(짝이 다른 판, 상자가 막은 판)
 * 원래 판이 되는 판이면 no는 비어 있다. 칸 두 개인 방처럼 더 줄일 수 없으면 둘 다 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const from = solveOnce(board);
  const kind = kindOf(board);
  const boxed = board.boxes.length > 0;
  const rng = createRng(seedFrom('chair-small', boardKey(board)));
  const yes = [];
  const no = [];
  const seen = new Set();
  for (const [w, h] of smallSizes(board)) {
    for (let attempt = 0; attempt < 300 && (yes.length < 2 || (!from.possible && no.length < 2)); attempt++) {
      const count = boxed ? randInt(rng, 1, Math.max(1, Math.min(board.boxes.length, Math.floor((w * h) / 3)))) : 0;
      const boxes = scatterBoxes(rng, w, h, count);
      const small = {
        w,
        h,
        boxes,
        start: { cell: freeCell(rng, w, h, boxes), face: randInt(rng, 0, 3) },
        target: { cell: freeCell(rng, w, h, boxes), face: randInt(rng, 0, 3) },
      };
      const key = boardKey(small);
      if (seen.has(key) || (small.start.cell === small.target.cell && small.start.face === small.target.face)) continue;
      const found = solveOnce(small);
      if (found.possible) {
        if (yes.length >= 2 || (from.possible && found.min > from.min)) continue;
        if (boxed && !detour(small)) continue;
        yes.push(small);
      } else {
        if (from.possible || no.length >= 2 || kindOf(small) !== kind) continue;
        if (found.reason === 'colour' && pairOf(w, small.start) === pairOf(w, small.target)) continue;
        no.push(small);
      }
      seen.add(key);
    }
  }
  return { yes, no };
}

// ---- 직접 만든 판 ----

/** 직접 만든 판 */
export const madeBoard = (draft) => copyBoard(draft);
