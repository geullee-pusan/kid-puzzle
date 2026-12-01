// 제 몸에 닿지 않는 가장 긴 뱀의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판의 크기, 돌, 출발 칸은 시드 난수(rng.js)로 고른다.
//
// 모든 판이 기록 깨기다. 아이가 그린 가장 긴 뱀을 판에 남기고, 풀이 프로그램이 구한 가장 긴 길이에 닿으면 끝난다.
// 안 되는 판은 없다(어느 판이든 뱀은 그릴 수 있다).
//   1단계 첫 판(1번)은 가운데에 돌이 있는 3×3 판이다. 둘레 여덟 칸을 어느 쪽으로 돌아도 일곱 칸에서 끝나고 그것이 가장 긴 뱀이라 실패할 수 없다.
//   2단계 첫 판(1번)은 가운데 칸에서 출발하는 3×3 판이다(가장 긴 뱀이 세 칸뿐이다. 모서리에서 출발하면 일곱 칸이다).
import { boardKey, checkBoard, copyBoard, freeCount, neighbours, placeOf, sameBoard, solve } from './snake.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'free'(뱀 그려 보기) | 'start'(출발 칸이 정해진 판) | 'strip'(줄 판의 규칙: 표를 보고 짐작한 뒤 그린다)
 *          | 'rocks'(돌이 있는 판) | 'big'(큰 판) | 'make'(직접 만든다)
 *   sizes  판의 크기 [가로, 세로] 목록, rocks 돌 수 범위
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'free', sizes: [[3, 3], [4, 3], [3, 4]], rocks: [0, 1] },
  { level: 2, tag: 'basic', mode: 'start', sizes: [[3, 3], [4, 3], [3, 4], [4, 4], [5, 4], [4, 5]], rocks: [0, 0] },
  { level: 3, tag: 'applied', mode: 'strip', sizes: [[5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [4, 3], [5, 3]], rocks: [0, 0] },
  { level: 4, tag: 'applied', mode: 'rocks', sizes: [[4, 4], [5, 4], [4, 5], [5, 5]], rocks: [2, 4] },
  { level: 5, tag: 'challenge', mode: 'big', sizes: [[5, 5], [6, 5], [5, 6], [6, 6]], rocks: [0, 2] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 2000;

/** 1단계의 첫 판(가운데 돌, 실패할 수 없다), 2단계의 첫 판(가운데에서 출발) */
const FIRST = { w: 3, h: 3, rocks: [4], start: null, strip: false };
const FIRST_START = { w: 3, h: 3, rocks: [], start: 4, strip: false };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

// ---- 판 만들기 ----

/** 돌이 없는 칸이 모두 이어져 있는가 */
export function connected(board) {
  const { w, h, rocks } = board;
  const free = [];
  for (let cell = 0; cell < w * h; cell++) if (!rocks.includes(cell)) free.push(cell);
  if (free.length === 0) return false;
  const seen = new Set([free[0]]);
  const queue = [free[0]];
  while (queue.length > 0) {
    const cell = queue.pop();
    for (const next of neighbours(w, h, cell)) {
      if (!rocks.includes(next) && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen.size === free.length;
}

/** 돌을 count개 아무 칸에나 놓는다(같은 칸에 두 번 놓지 않는다) */
function scatterRocks(rng, w, h, count, keep = null) {
  const rocks = new Set();
  while (rocks.size < count) {
    const cell = randInt(rng, 0, w * h - 1);
    if (cell !== keep) rocks.add(cell);
  }
  return [...rocks].sort((a, b) => a - b);
}

const plain = (w, h, rocks = [], start = null, strip = false) => ({ w, h, rocks, start, strip });

/** 판 하나를 고를 때까지 다시 뽑는다 */
function draw(make, fits, what) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const board = make();
    if (checkBoard(board) === null && connected(board) && fits(board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${what}`);
}

/** 크기 하나를 고른다 */
const pickSize = (rng, rung) => rung.sizes[randInt(rng, 0, rung.sizes.length - 1)];

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 2 && seed === 1) return copyBoard(FIRST_START);
  const rng = createRng(seedFrom('snake', rung.level, seed));
  switch (rung.mode) {
    case 'free':
      // 돌이 하나 있는 판은 가운데가 아닌 칸에 돌을 둔다(가운데 돌은 첫 판이다)
      return draw(
        () => {
          const [w, h] = pickSize(rng, rung);
          return plain(w, h, scatterRocks(rng, w, h, randInt(rng, rung.rocks[0], rung.rocks[1])));
        },
        (board) => !sameBoard(board, FIRST),
        'free',
      );
    case 'start':
      // 판 번호를 셋으로 나눈 나머지로 출발 칸의 갈래(안쪽, 모서리 칸, 가장자리)를 번갈아 고른다(1번은 3×3의 가운데)
      return draw(
        () => {
          const [w, h] = pickSize(rng, rung);
          return plain(w, h, [], randInt(rng, 0, w * h - 1));
        },
        (board) => placeOf(board.w, board.h, board.start) === ['inner', 'corner', 'edge'][(seed - 1) % 3],
        'start',
      );
    case 'strip': {
      const [w, h] = rung.sizes[(seed - 1) % rung.sizes.length];
      return plain(w, h, [], null, true);
    }
    case 'rocks':
      // 돌이 가장 긴 뱀을 바꾸는 판만 낸다(돌이 없는 같은 크기의 판보다 짧다)
      return draw(
        () => {
          const [w, h] = pickSize(rng, rung);
          return plain(w, h, scatterRocks(rng, w, h, randInt(rng, rung.rocks[0], rung.rocks[1])));
        },
        (board) => solve(board).max < solve(plain(board.w, board.h)).max,
        'rocks',
      );
    case 'big':
      return draw(
        () => {
          const [w, h] = pickSize(rng, rung);
          return plain(w, h, scatterRocks(rng, w, h, randInt(rng, rung.rocks[0], rung.rocks[1])));
        },
        () => true,
        'big',
      );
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

/** 작은 판의 빈칸 수의 아래 끝. 이보다 적으면 세 칸 뱀 하나로 끝나는 판뿐이다 */
export const SMALL_FLOOR = 5;

/** 작은 판의 크기들. 가로나 세로를 하나둘 줄인다 */
export function smallSizes(board) {
  const { w, h } = board;
  if (board.strip) return [[w - 1, h], [w - 2, h]].filter(([sw]) => sw >= 3);
  const sizes = [[w - 1, h], [w, h - 1], [w - 1, h - 1], [w - 2, h], [w, h - 2]];
  return sizes.filter(([sw, sh]) => sw >= 2 && sh >= 2);
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 빈칸이 더 적고(SMALL_FLOOR칸 이상), 같은 종류다.
 *   줄 판은 더 짧은 같은 줄 판, 출발 칸이 정해진 판은 같은 갈래(모서리 칸, 가장자리, 안쪽)의 출발 칸, 돌이 있는 판은 돌이 있는 판.
 * 안 되는 판이 없는 형식이라 no는 늘 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const rng = createRng(seedFrom('snake-small', boardKey(board)));
  const yes = [];
  const seen = new Set();
  const want = board.start === null ? null : placeOf(board.w, board.h, board.start);
  const add = (small) => {
    const key = boardKey(small);
    if (seen.has(key) || checkBoard(small) !== null || !connected(small)) return;
    if (freeCount(small) < SMALL_FLOOR || freeCount(small) >= freeCount(board)) return;
    seen.add(key);
    yes.push(small);
  };
  for (const [w, h] of smallSizes(board)) {
    if (yes.length >= 2) break;
    if (board.strip) {
      add(plain(w, h, [], null, true));
      continue;
    }
    for (let attempt = 0; attempt < 60 && yes.length < 2; attempt++) {
      const count = board.rocks.length === 0 ? 0 : randInt(rng, 1, Math.max(1, Math.min(board.rocks.length, Math.floor((w * h) / 4))));
      let start = null;
      if (want !== null) {
        const spots = [];
        for (let cell = 0; cell < w * h; cell++) if (placeOf(w, h, cell) === want) spots.push(cell);
        if (spots.length === 0) break;
        start = spots[randInt(rng, 0, spots.length - 1)];
      }
      const before = yes.length;
      add(plain(w, h, scatterRocks(rng, w, h, count, start), start));
      if (yes.length > before) break;
    }
  }
  return { yes, no: [] };
}

// ---- 직접 만든 판 ----

/** 직접 만든 판 */
export const madeBoard = (draft) => copyBoard(draft);
