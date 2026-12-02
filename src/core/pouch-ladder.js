// 가장 나쁜 주머니의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 색의 수, 물감, 색마다 구슬 수, 물음은 시드 난수(rng.js)로 고른다.
//
// 모든 판은 "반드시"가 있는 판이다(주머니를 다 꺼내기 전에 반드시 물음대로 된다). 가장 적은 수는 풀이 프로그램이 정한다.
// 단계마다 판이 한 가지 셈으로 끝나지 않게 색의 수와 구슬 수, 물음을 섞는다.
//   1단계 같은 색 둘: 색 2~4가지, 색마다 2~6개. 구슬 수와 상관없이 색의 수만 보면 된다는 것을 겪는다
//   2단계 같은 색 여럿: 같은 색 셋이나 넷, 색마다 넉넉히(물음의 수 이상)
//   3단계 정한 색이 나오려면: 정한 색이 k개(1~3개), 셋에 하나는 서로 다른 색 둘. 다른 색이 먼저 다 나온다
//   4단계 적은 색이 있는 주머니: 같은 색 셋이나 넷인데, 물음의 수보다 하나 이상 적은 색이 있다(그 색은 빨리 바닥난다)
//   5단계 여러 가지 물음: 모든 색 하나씩, 적은 색이 있는 같은 색 k개, 정한 색 k개, 서로 다른 색 둘을 차례로
import { MAX_TOTAL, boardKey, copyBoard, needOf, totalOf } from './pouch.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'pair'(같은 색 둘) | 'many'(같은 색 여럿) | 'named'(정한 색이 나오려면) | 'short'(적은 색이 있는 주머니)
 *         | 'mixed'(여러 가지 물음) | 'make'(직접 만든다)
 *   colors 색의 수 목록(고르는 자리), top 주머니 구슬 수의 위 끝, need 가장 적은 수의 범위
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'pair', colors: [2, 3, 3, 4, 4], top: 18, need: [3, 5] },
  { level: 2, tag: 'basic', mode: 'many', colors: [2, 3, 3, 4], top: 24, need: [5, 10] },
  { level: 3, tag: 'applied', mode: 'named', colors: [2, 3, 3, 4], top: 20, need: [3, 16] },
  { level: 4, tag: 'applied', mode: 'short', colors: [3, 3, 4], top: 24, need: [4, 10] },
  { level: 5, tag: 'challenge', mode: 'mixed', colors: [3, 4, 4, 5], top: 24, need: [4, 20] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 2000;

/** 1단계의 첫 판: 빨강 3개, 파랑 4개에서 같은 색 둘(색이 둘이라 셋을 꺼내면 반드시) */
const FIRST = { counts: [3, 4], hues: [0, 1], goal: { kind: 'same', k: 2, color: null } };

/** 5단계의 물음 차례(판 번호를 넷으로 나눈 나머지) */
const MIXED_ORDER = ['every', 'short', 'color', 'mixed'];

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function needOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, needOf(board));
  return solved.get(key);
}

// ---- 판 만들기 ----

const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 물감 다섯 가운데 n가지를 아무렇게나 골라 늘어놓는다 */
function huesOf(rng, n) {
  const pool = [0, 1, 2, 3, 4];
  const out = [];
  while (out.length < n) out.push(pool.splice(randInt(rng, 0, pool.length - 1), 1)[0]);
  return out;
}

const same = (k) => ({ kind: 'same', k, color: null });
const inRange = (value, [lo, hi]) => value !== null && value >= lo && value <= hi;

/** 단계의 판 한 장(조건에 맞지 않을 수도 있다. 맞을 때까지 다시 뽑는다) */
function attempt(rung, seed, rng) {
  const m = pick(rng, rung.colors);
  const hues = huesOf(rng, m);
  const counts = (lo, hi) => Array.from({ length: m }, () => randInt(rng, lo, hi));
  if (rung.mode === 'pair') return { counts: counts(2, 6), hues, goal: same(2) };
  if (rung.mode === 'many') {
    const k = m === 4 ? 3 : pick(rng, [3, 4]);
    return { counts: counts(k, 7), hues, goal: same(k) };
  }
  if (rung.mode === 'named') {
    // 셋에 하나는 서로 다른 색 둘(판 번호를 셋으로 나눈 나머지가 0)
    if (seed % 3 === 0) return { counts: counts(1, 7), hues, goal: { kind: 'mixed', k: null, color: null } };
    return { counts: counts(1, 6), hues, goal: { kind: 'color', k: pick(rng, [1, 2, 2, 3]), color: randInt(rng, 0, m - 1) } };
  }
  if (rung.mode === 'short') return { counts: counts(1, 7), hues, goal: same(pick(rng, [3, 4])) };
  const kind = MIXED_ORDER[(seed - 1) % MIXED_ORDER.length];
  if (kind === 'every') return { counts: counts(1, 6), hues, goal: { kind: 'every', k: null, color: null } };
  if (kind === 'short') return { counts: counts(1, 7), hues, goal: same(pick(rng, [3, 4, 5])) };
  if (kind === 'color') return { counts: counts(1, 6), hues, goal: { kind: 'color', k: pick(rng, [2, 3]), color: randInt(rng, 0, m - 1) } };
  return { counts: counts(1, 8), hues, goal: { kind: 'mixed', k: null, color: null } };
}

/** 같은 색 k개 판에서 물음의 수보다 하나 이상 적은 색(빨리 바닥나는 색)이 있는가 */
const hasShort = (board) => board.counts.some((value) => value < board.goal.k - 1);

/** 단계의 조건에 맞는 판인가 */
function fits(rung, board) {
  const need = needOnce(board);
  if (!inRange(need, rung.need) || totalOf(board.counts) > Math.min(rung.top, MAX_TOTAL)) return false;
  const { kind, k, color } = board.goal;
  if (rung.mode === 'many') return board.counts.every((value) => value >= k);
  if (rung.mode === 'named' && kind === 'color') return totalOf(board.counts) - board.counts[color] >= 3 && board.counts[color] > k;
  if (rung.mode === 'short') return hasShort(board);
  if (rung.mode === 'mixed' && kind === 'same') return hasShort(board);
  if (rung.mode === 'mixed' && kind === 'every') return new Set(board.counts).size > 1;
  return true;
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  const rng = createRng(seedFrom('pouch', rung.level, seed));
  for (let tries = 0; tries < MAX_TRIES; tries++) {
    const board = attempt(rung, seed, rng);
    if (fits(rung, board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${rung.mode} ${seed}`);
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
  const before = boardKey(boardAt(rung, seed));
  let next = seed + 1;
  while (boardKey(boardAt(rung, next)) === before) next += 1;
  return next;
}

// ---- 직접 만든 판 ----

/** 직접 만든 판(값을 새로 담는다) */
export const madeBoard = (draft) => copyBoard(draft);

// ---- 더 작은 판 ----

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 물음의 종류는 같고, 가장 적은 수가 원래 판보다 크지 않으며,
 * 색이 하나 적거나(정한 색은 그대로 둔다), 물음의 수가 하나 적거나, 색마다 구슬이 반쯤(올림)인 판이다.
 * 더 줄일 수 없으면 비어 있다(빨강 2개, 파랑 2개에서 같은 색 둘처럼).
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const from = needOnce(board);
  const out = [];
  const seen = new Set([boardKey(board)]);
  const push = (next) => {
    const key = boardKey(next);
    if (seen.has(key)) return;
    seen.add(key);
    const need = needOnce(next);
    if (need === null || need < 2 || (from !== null && need > from)) return;
    out.push(next);
  };
  const { counts, hues, goal } = board;
  const m = counts.length;
  // 색 하나 빼기: 구슬이 가장 많은 색(정한 색이 아닌 것)을 뺀다
  if (m > 2) {
    const slots = counts.map((_, slot) => slot).filter((slot) => slot !== goal.color);
    const drop = slots.reduce((best, slot) => (counts[slot] > counts[best] ? slot : best), slots[0]);
    const keep = counts.map((_, slot) => slot).filter((slot) => slot !== drop);
    const color = goal.color === null ? null : keep.indexOf(goal.color);
    push({ counts: keep.map((slot) => counts[slot]), hues: keep.map((slot) => hues[slot]), goal: { ...goal, color } });
  }
  // 물음의 수 하나 줄이기
  if ((goal.kind === 'same' && goal.k > 2) || (goal.kind === 'color' && goal.k > 1)) push({ counts: counts.slice(), hues: hues.slice(), goal: { ...goal, k: goal.k - 1 } });
  // 색마다 구슬을 반쯤으로
  push({ counts: counts.map((value) => Math.ceil(value / 2)), hues: hues.slice(), goal: { ...goal } });
  return { yes: out, no: [] };
}
