// 원 위 점 잇기의 사다리(단계)와 판 내기. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 풀이 프로그램으로 푼 판만 내보낸다.
import { createRng, randInt, seedFrom } from './rng.js';
import { LIMITS, checkBoard, copyBoard, dropLast, emptyBoard, movesOf, solve, sortLines } from './chords.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'play'(번갈아 긋기) | 'guess'(끝날 때 선의 수를 먼저 자물쇠에 넣고 그어 본다) | 'table'(점의 수마다 끝날 때 선의 수를 표에 채우고, 큰 판은 긋지 않고 맞힌다)
 *          | 'side'(먼저 할지 나중에 할지 고르고 둔다. 선 긋기와 점마다 선 하나가 번갈아 나온다) | 'real'(점마다 선 하나, 잘 두는 선생님) | 'make'(직접 만들기)
 *   plan   판 번호마다 [판의 종류, 점의 수](판 번호 1부터 돈다). table은 [판의 종류, 맞힐 점의 수]
 *   small  수준 맞추기가 "작은 판부터"라고 할 때 내는 판의 점의 수(table은 맞힐 점의 수)
 *   hint   힌트와 처음 화면의 물음을 고르는 이름
 *
 * 1단계 번갈아 긋기: 선 긋기, 점 4~6개. 첫 판은 아이가 먼저 긋는다(점 4개, 선 5개라 먼저 긋는 아이가 마지막에 긋는다). 그다음은 먼저 그을지 고른다.
 * 2단계 몇 번 그으면 끝날까요?: 선 긋기, 점 4~7개. 긋기 전에 끝날 때 선이 모두 몇 개일지 자물쇠에 넣는다. 판 번호 4부터는 짝수 번에
 *   처음부터 그어 둔 선이 한두 개 있다(그래도 끝날 때 선의 수는 같다).
 * 3단계 점이 많아지면: 점 3개부터 6개까지(맞힐 점의 수보다 작은 것만) 혼자 그어 표를 채우고, 점 7~10개는 긋지 않고 끝날 때 선의 수를 맞힌다.
 * 4단계 먼저 할까요, 나중에 할까요?: 선 긋기(점 4~9개)와 점마다 선 하나(점 4~7개)가 번갈아 나온다. 두기 전에 고른다.
 *   점마다 선 하나는 선생님이 잘 둔다. 점 5개는 나중에 긋는 쪽이 이긴다(풀이 프로그램).
 * 5단계 점마다 선 하나: 점 5~10개, 잘 두는 선생님. 두기 전에 고른다. 점 5개와 9개는 나중에 긋는 쪽이 이긴다.
 * 6단계 직접 만들기: 점의 수와 규칙을 정하면 선생님이 누가 이기는지, 끝날 때 선이 몇 개인지 알려 준다.
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'play', plan: [['free', 4], ['free', 5], ['free', 6], ['free', 5], ['free', 4], ['free', 6]], small: 3, hint: 'play' },
  { level: 2, tag: 'basic', mode: 'guess', plan: [['free', 5], ['free', 4], ['free', 6], ['free', 7], ['free', 5], ['free', 6], ['free', 4], ['free', 7]], small: 4, hint: 'guess' },
  { level: 3, tag: 'applied', mode: 'table', plan: [['free', 8], ['free', 10], ['free', 9], ['free', 7], ['free', 10], ['free', 8], ['free', 9]], small: 7, hint: 'table' },
  {
    level: 4,
    tag: 'applied',
    mode: 'side',
    plan: [['free', 5], ['once', 4], ['free', 6], ['once', 5], ['free', 7], ['once', 6], ['free', 8], ['once', 7], ['free', 9], ['once', 5], ['free', 4], ['once', 6]],
    small: 4,
    hint: 'side',
  },
  { level: 5, tag: 'challenge', mode: 'real', plan: [['once', 6], ['once', 5], ['once', 8], ['once', 7], ['once', 10], ['once', 9]], small: 5, hint: 'real' },
  { level: 6, tag: 'challenge', mode: 'make', hint: 'made' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 표에 채우는 점의 수: 3개부터 6개까지, 맞힐 점의 수보다 작은 것만 */
export const TABLE_ROWS = [3, 4, 5, 6];
export const rowsOf = (target) => TABLE_ROWS.filter((n) => n < target);
/** 표 판의 맞힐 점의 수의 아래 끝(더 작은 판으로 내려갈 때) */
export const TABLE_FLOOR = 5;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 이 판에서 아이가 먼저 그을지를 단계가 정해 주는가: 'first' | null(아이가 고른다). 직접 만든 판과 작은 판은 고른다 */
export function orderOf(mode, seed) {
  if (mode === 'guess') return 'first';
  if (mode === 'play' && seed === 1) return 'first';
  return null;
}

/** 처음부터 그어 둔 선 count개(선 긋기 판). 이웃한 두 점의 선과 안쪽 선이 섞인다 */
function withGiven(board, count, rng) {
  let now = copyBoard(board);
  for (let k = 0; k < count; k++) {
    const moves = movesOf(now, now.given);
    const line = moves[randInt(rng, 0, moves.length - 1)];
    now = { ...now, given: sortLines([...now.given, line]) };
  }
  return now;
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 그 단계의 작은 판을 낸다(수준 맞추기에서 쓴다. 점이 적은 빈 판)
 * @returns {{level, seed, small, board, solution}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  const [kind, n] = rung.plan[(seed - 1) % rung.plan.length];
  let board = emptyBoard(kind, small ? rung.small : n);
  if (!small && rung.mode === 'guess' && seed >= 4 && seed % 2 === 0) {
    const rng = createRng(seedFrom('chords-board', level, seed));
    board = withGiven(board, randInt(rng, 1, 2), rng);
  }
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${JSON.stringify(board)}`);
  return { level, seed, small, board, solution: solve(board) };
}

const sameBoard = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** 다음 판 번호. 방금 한 판과 똑같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed, options = {}) {
  const now = generateBoard(level, seed, options).board;
  for (let next = seed + 1; next < seed + 40; next++) {
    if (!sameBoard(generateBoard(level, next, options).board, now)) return next;
  }
  return seed + 1;
}

/**
 * 더 작은 판들(작은 것이 뒤에): 점을 하나씩 뺀 같은 규칙의 판. 그 점에 닿은 처음 선은 함께 빠진다. 그을 선이 남은 판만 넣는다.
 * 표 판은 맞힐 점의 수가 하나씩 적은 판이다(TABLE_FLOOR까지).
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  if (!board || checkBoard(board) !== null) return [];
  const out = [];
  const floor = mode === 'table' ? TABLE_FLOOR : LIMITS.min;
  let now = board;
  while (now.n > floor) {
    now = dropLast(now);
    if (checkBoard(now) === null) out.push(now);
  }
  return out;
}
