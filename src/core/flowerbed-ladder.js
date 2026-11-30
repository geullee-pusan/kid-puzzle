// 짝수 화단의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 크기와 수와 돌은 시드 난수(rng.js)로 고른다.
//
// 단계마다 안 되는 판의 까닭이 정해져 있고, 모두 아이가 판에서 볼 수 있는 것이다(src/core/flowerbed.js의 reasonFor).
//   1단계 꽃 심기: 3×3~4×4 화단에 4송이나 6송이. 모두 되는 판이다. 첫 판은 3×3 화단에 4송이다
//   2단계 될까요, 안 될까요?: 3×3~4×4 화단. 안 되는 판은 꽃이 홀수 송이다(odd). 처음 만나는 안 되는 판(2번)은 3×3 화단에 1송이다
//   3단계 두 송이와 많은 꽃: 한쪽이 홀수 칸인 화단(3×3~5×3). 안 되는 판은 두 송이(two)와, 줄마다 들어갈 수 있는 가장 많은 수를 더한 것보다
//     2송이 많은 판(rows, cols)이 번갈아 나온다. 되는 판은 6송이 이상이다
//   4단계 돌이 있는 화단: 4×4~5×4 화단에 돌 2~4개. 안 되는 판은 돌 때문에 줄마다 들어갈 수 있는 수가 줄어 모자라는 판(rows, cols)뿐이고,
//     돌이 없으면 될 수였다. 모든 경우를 해 보아야 아는 판(tried)은 내지 않는다(직접 만들기에서만 나온다)
//   5단계 몇 송이까지 될까요?: 돌 없는 3×3~4×4 화단에서 0송이부터 칸 수까지 되는 수와 안 되는 수를 모두 가린다
// 안 되는 판이 섞이는 단계(2~4단계)에서는 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 연달아 나오지 않는다.
import { MIN_SIDE, boardKey, checkBoard, copyBoard, freeCount, reachable, reasonFor, sameBoard, solve } from './flowerbed.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag     'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode    'plant'(꽃 심기) | 'odd'(될까요, 안 될까요?) | 'many'(두 송이와 많은 꽃) | 'stones'(돌이 있는 화단) | 'range'(몇 송이까지) | 'make'
 *   sizes   화단의 크기 [가로, 세로] 목록
 *   reasons 안 되는 판의 까닭(없으면 모두 되는 판)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'plant', sizes: [[3, 3], [4, 3], [3, 4], [4, 4]], reasons: [] },
  { level: 2, tag: 'basic', mode: 'odd', sizes: [[3, 3], [4, 3], [3, 4], [4, 4]], reasons: ['odd'] },
  { level: 3, tag: 'applied', mode: 'many', sizes: [[3, 3], [4, 3], [3, 4], [5, 3], [3, 5]], reasons: ['two', 'rows', 'cols'] },
  { level: 4, tag: 'applied', mode: 'stones', sizes: [[4, 4], [5, 4], [4, 5]], reasons: ['rows', 'cols'] },
  { level: 5, tag: 'challenge', mode: 'range', sizes: [[3, 3], [4, 3], [3, 4], [4, 4]], reasons: [] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 400;

/** 정해 둔 판: 1단계 첫 판(3×3에 4송이), 2단계 처음 만나는 안 되는 판(3×3에 1송이), 3단계 첫 안 되는 판(3×3에 2송이), 5단계 첫 판(3×3) */
const FIXED = {
  '1:1': { w: 3, h: 3, stones: [], goal: 4 },
  '2:2': { w: 3, h: 3, stones: [], goal: 1 },
  '3:2': { w: 3, h: 3, stones: [], goal: 2 },
  '5:1': { w: 3, h: 3, stones: [], goal: null },
};

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 여섯 판에 둘) */
export const impossibleAt = (rung, seed) => rung.reasons.length > 0 && [1, 4].includes((seed - 1) % 6);

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];
const plain = (w, h, goal) => ({ w, h, stones: [], goal });

/** 그 화단에서 되는 수들 */
export function yesCounts(board) {
  const { counts } = reachable(board);
  return counts.flatMap((ok, n) => (ok ? [n] : []));
}

/** 돌을 count개 놓은 화단(돌이 있는 줄과 없는 줄이 섞이게, 칸 번호 차례로) */
function stoneBed(rng, w, h, count) {
  const stones = new Set();
  while (stones.size < count) stones.add(randInt(rng, 0, w * h - 1));
  return { w, h, stones: [...stones].sort((a, b) => a - b), goal: null };
}

// ---- 판 만들기 ----

/** 단계의 되는 판 */
function possibleBoard(rng, rung, w, h) {
  if (rung.mode === 'plant') return plain(w, h, pick(rng, [4, 6]));
  if (rung.mode === 'odd') return plain(w, h, pick(rng, w * h >= 12 ? [4, 6, 8] : [4, 6]));
  if (rung.mode === 'many') {
    const yes = yesCounts(plain(w, h, null)).filter((n) => n >= 6);
    // 가장 많은 수와 그 아래 둘 가운데
    return plain(w, h, pick(rng, yes.slice(-3)));
  }
  // 돌이 있는 화단: 돌 때문에 가장 많은 수가 줄어든 화단에서, 6~12송이 가운데 큰 쪽
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const bed = stoneBed(rng, w, h, randInt(rng, 2, 4));
    const yes = yesCounts(bed).filter((n) => n >= 6 && n <= 12);
    if (yes.length === 0) continue;
    return { ...bed, goal: pick(rng, yes.slice(-2)) };
  }
  throw new Error(`되는 판을 만들지 못했어요: ${rung.level}단계`);
}

/** 단계의 까닭에 맞는 안 되는 판 */
function impossibleBoard(rng, rung, seed, w, h) {
  if (rung.mode === 'odd') {
    const goal = pick(rng, [3, 5, 7].filter((n) => n <= w * h));
    return plain(w, h, goal);
  }
  if (rung.mode === 'many') {
    // 판 번호를 6으로 나눈 나머지가 2면 두 송이, 5면 너무 많은 꽃
    if ((seed - 1) % 6 === 1) return plain(w, h, 2);
    const board = plain(w, h, null);
    const most = Math.max(...yesCounts(board));
    return { ...board, goal: most + 2 };
  }
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const bed = stoneBed(rng, w, h, randInt(rng, 2, 4));
    const most = Math.max(...yesCounts(bed));
    const goal = most + 2;
    if (goal > freeCount(bed) || goal > 14) continue;
    // 돌이 없으면 될 수여야 하고(돌 때문에 안 된다), 까닭은 줄마다의 가장 많은 수다
    if (!reachable(plain(w, h, null)).counts[goal]) continue;
    if (!rung.reasons.includes(reasonFor(bed, goal))) continue;
    return { ...bed, goal };
  }
  throw new Error(`안 되는 판을 만들지 못했어요: ${rung.level}단계`);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  const fixed = FIXED[`${rung.level}:${seed}`];
  if (fixed) return copyBoard(fixed);
  const rng = createRng(seedFrom('flowerbed', rung.level, seed));
  const [w, h] = pick(rng, rung.sizes);
  if (rung.mode === 'range') return plain(w, h, null);
  if (impossibleAt(rung, seed)) return impossibleBoard(rng, rung, seed, w, h);
  return possibleBoard(rng, rung, w, h);
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(1번 판)을 낸다(수준 맞추기에서 쓴다)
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

/** 화단의 한 구석을 잘라 낸 화단(가로 cw칸, 세로 ch칸, 왼쪽 위 칸이 (r0, c0)). 그 안의 돌은 그대로 둔다 */
export function cropOf(board, r0, c0, cw, ch) {
  const stones = [];
  for (const cell of board.stones) {
    const r = Math.floor(cell / board.w) - r0;
    const c = (cell % board.w) - c0;
    if (r >= 0 && r < ch && c >= 0 && c < cw) stones.push(r * cw + c);
  }
  return { w: cw, h: ch, stones: stones.sort((a, b) => a - b), goal: null };
}

/** 가로나 세로를 한 칸 줄인 화단들(왼쪽 위와 오른쪽 아래 구석을 잘라 낸다). 3×3 화단에는 없다 */
function smallerBeds(board) {
  const beds = [];
  const seen = new Set();
  for (const [cw, ch] of [[board.w - 1, board.h], [board.w, board.h - 1], [board.w - 1, board.h - 1]]) {
    if (cw < MIN_SIDE || ch < MIN_SIDE) continue;
    for (const [r0, c0] of [[0, 0], [board.h - ch, board.w - cw]]) {
      const bed = cropOf(board, r0, c0, cw, ch);
      const key = boardKey(bed);
      if (seen.has(key)) continue;
      seen.add(key);
      beds.push(bed);
    }
  }
  return beds;
}

/** 이 화단에서 그 까닭으로 안 되는 수 가운데 goal에 가장 가까운 것(없으면 null) */
function sameReasonGoal(bed, reason, goal) {
  const free = freeCount(bed);
  let best = null;
  for (let n = 1; n <= free; n++) {
    if (reasonFor(bed, n) !== reason) continue;
    if (best === null || Math.abs(n - goal) < Math.abs(best - goal) || (Math.abs(n - goal) === Math.abs(best - goal) && n < best)) best = n;
  }
  return best;
}

/** 이 화단에서 되는 수 가운데 4송이 이상이고 goal을 넘지 않는 가장 큰 것(없으면 null) */
function possibleGoal(bed, goal) {
  const yes = yesCounts(bed).filter((n) => n >= 4 && n <= goal);
  return yes.length > 0 ? yes.at(-1) : null;
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다.
 *   "몇 송이까지" 판: 한 칸 줄인 화단의 "몇 송이까지" 판(3×3 화단에는 없다)
 *   yes: 한 칸 줄인 화단에서 원래 수를 넘지 않는 되는 수(4송이 이상), 그다음 같은 화단에 원래 수보다 적은 되는 수
 *   no:  원래 판이 안 되는 판이면, 한 칸 줄인 화단(그다음 같은 화단)에서 같은 까닭으로 안 되는 수
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const beds = smallerBeds(board);
  if (board.goal === null) return { yes: beds.filter((bed) => bed.stones.length === 0).slice(0, 2), no: [] };
  const yes = [];
  const no = [];
  const seen = new Set([boardKey(board)]);
  const add = (list, bed, goal) => {
    if (goal === null || goal < 1) return;
    const next = { ...bed, goal };
    const key = boardKey(next);
    if (seen.has(key)) return;
    seen.add(key);
    list.push(next);
  };
  const same = { ...copyBoard(board), goal: null };
  for (const bed of beds) add(yes, bed, possibleGoal(bed, board.goal));
  add(yes, same, possibleGoal(same, board.goal - 1));
  const reason = solveOnce(board).reason;
  if (reason) {
    for (const bed of beds) add(no, bed, sameReasonGoal(bed, reason, board.goal));
    // 같은 화단에서 더 적은 수(홀수면 2송이 적은 수)
    const fewer = sameReasonGoal(same, reason, board.goal - 2);
    if (fewer !== null && fewer < board.goal) add(no, same, fewer);
  }
  for (const item of [...yes, ...no]) if (checkBoard(item) !== null) throw new Error('작은 판이 규격에 맞지 않아요');
  return { yes: yes.slice(0, 2), no: no.slice(0, 2) };
}
