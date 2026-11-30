// 대각선이 지나는 칸의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 크기는 시드 난수(rng.js)로 고른다. 모든 판이 되는 판이다(안 되는 판이 없다).
//
//   1단계 선 긋고 세기(기본): 정사각형(2×2~5×5), 한 줄 띠(1×3~1×6), 가로와 세로가 함께 나누어떨어지지 않는 판(3×2, 4×3, 5×2 …).
//     첫 판은 3×2, 둘째 판은 3×3, 셋째 판은 세로로 긴 1×4 띠다
//   2단계 꼭짓점을 지나는 판(기본): 먼저 몇 칸일지 짐작하고 긋는다. 셋에 둘은 선이 판 안쪽의 꼭짓점을 지나는 판(4×2, 6×3, 6×4 …),
//     하나는 지나지 않는 판(5×3, 7×4 …)이다. 첫 판은 4×2다(가로 + 세로 − 1인 5칸이 아니라 4칸)
//   3단계 표 만들기(응용): 네 크기를 세어 표에 적고(둘은 꼭짓점을 지나지 않는 판, 둘은 지나는 판), 그다음 두 크기는 짐작하고 센다
//     (하나는 지나지 않는 판, 마지막은 지나는 판). 첫 판은 3×2, 4×2, 4×3, 6×3을 세고 7×5, 9×6을 짐작한다
//   4단계 큰 판 맞히기(응용): 칸을 누르기에는 큰 판(가로 9~20칸)을 긋지 않고 맞혀 자물쇠에 넣는다. 첫 판은 12×8이다
//   5단계 같은 수 찾기(도전): 기준 판과 선이 지나는 칸 수가 같은 판을 다섯 판 가운데에서 모두 고른다(같은 판은 둘이나 셋)
// 크기는 '가로×세로'로 적는다.
import { MAX_SIDE, SAME_OPTIONS, TAP_MAX_H, TAP_MAX_W, boardKey, checkBoard, copyBoard, countOf, gcd, sameBoard, solve, tapFits } from './diagonal.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'tap'(선 긋고 세기) | 'points'(꼭짓점을 지나는 판) | 'table'(표 만들기) | 'big'(큰 판 맞히기) | 'same'(같은 수 찾기) | 'make'
 *   kinds 그 단계에서 나오는 판의 종류(더 작은 판으로 가면 칸 누르기 판이 된다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'tap', kinds: ['tap'] },
  { level: 2, tag: 'basic', mode: 'points', kinds: ['tap'] },
  { level: 3, tag: 'applied', mode: 'table', kinds: ['table', 'tap'] },
  { level: 4, tag: 'applied', mode: 'big', kinds: ['lock', 'tap'] },
  { level: 5, tag: 'challenge', mode: 'same', kinds: ['same', 'tap'] },
  { level: 6, tag: 'challenge', mode: 'make', kinds: ['tap', 'lock'] },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 1단계의 크기들: 정사각형, 한 줄 띠, 함께 나누어떨어지지 않는 판 */
export const BASIC_SIZES = [
  [2, 2], [3, 3], [4, 4], [5, 5],
  [3, 1], [4, 1], [5, 1], [6, 1], [1, 3], [1, 4], [1, 5], [1, 6],
  [3, 2], [2, 3], [4, 3], [3, 4], [5, 2], [2, 5], [5, 3], [3, 5], [5, 4], [4, 5],
];
/** 2단계: 꼭짓점을 지나는 판과 지나지 않는 판 */
export const POINT_SIZES = [[4, 2], [2, 4], [6, 2], [2, 6], [6, 3], [3, 6], [6, 4], [4, 6], [8, 4], [4, 8], [8, 6], [9, 6], [10, 4], [8, 2], [9, 3], [10, 6]];
export const PLAIN_SIZES = [[5, 3], [7, 4], [5, 4], [7, 5], [8, 3], [7, 3], [8, 5], [7, 2]];
/** 3단계: 표의 줄(지나지 않는 판, 지나는 판)과 짐작할 크기 */
export const TABLE_PLAIN = [[3, 2], [4, 3], [5, 2], [5, 3], [2, 3], [3, 4]];
export const TABLE_POINTS = [[4, 2], [6, 4], [6, 3], [2, 4], [4, 6], [6, 2], [8, 4]];
export const GUESS_PLAIN = [[7, 5], [7, 4], [8, 5], [5, 4], [7, 3], [8, 3]];
export const GUESS_POINTS = [[9, 6], [8, 6], [10, 4], [10, 6], [9, 3], [6, 4], [8, 4]];
/** 4단계: 큰 판(가로가 칸 누르기 판보다 길다). 정사각형 하나와 함께 나누어떨어지지 않는 판 셋이 섞여 있다 */
export const BIG_SIZES = [[12, 8], [18, 12], [15, 10], [20, 15], [16, 12], [12, 9], [15, 9], [14, 10], [20, 8], [18, 8], [16, 10], [20, 12], [12, 12], [11, 7], [13, 8], [17, 10]];

/** 정해 둔 판 */
const FIXED = {
  '1:1': { kind: 'tap', w: 3, h: 2, guess: false },
  '1:2': { kind: 'tap', w: 3, h: 3, guess: false },
  '1:3': { kind: 'tap', w: 1, h: 4, guess: false },
  '2:1': { kind: 'tap', w: 4, h: 2, guess: true },
  '3:1': { kind: 'table', rows: [[3, 2], [4, 2], [4, 3], [6, 3]], guesses: [[7, 5], [9, 6]] },
  '4:1': { kind: 'lock', w: 12, h: 8 },
  // 같은 수(12칸)인 판은 9×6과 12×12. 7×7은 가로 + 세로가 같은 판, 9×5와 10×6은 수가 하나와 둘 많은 판
  '5:1': { kind: 'same', w: 8, h: 6, options: [[9, 6], [7, 7], [9, 5], [12, 12], [10, 6]] },
};

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 400;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 목록을 시드 난수로 섞는다 */
function shuffle(rng, list) {
  const out = list.slice();
  for (let index = out.length - 1; index > 0; index--) {
    const other = randInt(rng, 0, index);
    [out[index], out[other]] = [out[other], out[index]];
  }
  return out;
}

/** 서로 다른 것 count개를 고른다 */
function pickSome(rng, list, count, avoid = []) {
  const keys = new Set(avoid.map(([w, h]) => `${w}x${h}`));
  return shuffle(rng, list.filter(([w, h]) => !keys.has(`${w}x${h}`))).slice(0, count);
}

const byWidth = (a, b) => a[0] - b[0] || a[1] - b[1];

// ---- 같은 수 찾기 ----

/** 같은 수 찾기의 기준 판이 될 수 있는 크기: 가로가 세로보다 길고, 판 안쪽의 꼭짓점을 지나며, 지나는 칸이 8~20칸 */
export const SAME_TARGETS = (() => {
  const list = [];
  for (let w = 4; w <= 16; w++) for (let h = 3; h < w; h++) if (gcd(w, h) >= 2 && countOf(w, h) >= 8 && countOf(w, h) <= 20) list.push([w, h]);
  return list;
})();

/** 고를 판이 될 수 있는 크기(가로가 세로보다 길거나 같고 세로의 세 배를 넘지 않는다. 세로 3칸 이상) */
function allWide() {
  const list = [];
  for (let w = 3; w <= MAX_SIDE; w++) for (let h = 3; h <= w; h++) if (w <= 3 * h) list.push([w, h]);
  return list;
}

/**
 * 같은 수 찾기의 판. 같은 수인 판 둘이나 셋과, 헷갈리기 쉬운 다른 판:
 *   가로 + 세로가 기준 판과 같은 판, 가로 + 세로 − 1이 기준 판의 수인데 꼭짓점을 지나는 판, 수가 하나나 둘 다른 판
 */
function sameBoardFrom(rng) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const [w, h] = pick(rng, SAME_TARGETS);
    const n = countOf(w, h);
    const others = allWide().filter(([a, b]) => !(a === w && b === h));
    const right = others.filter(([a, b]) => countOf(a, b) === n);
    const sumTrap = others.filter(([a, b]) => a + b === w + h && countOf(a, b) !== n);
    const oneTrap = others.filter(([a, b]) => a + b - 1 === n && gcd(a, b) > 1);
    const near = others.filter(([a, b]) => Math.abs(countOf(a, b) - n) <= 2 && countOf(a, b) !== n);
    const goodCount = randInt(rng, 2, 3);
    if (right.length < goodCount) continue;
    const good = pickSome(rng, right, goodCount);
    const bad = [];
    for (const pool of [sumTrap, oneTrap, near, near]) {
      if (bad.length >= SAME_OPTIONS - goodCount) break;
      const [one] = pickSome(rng, pool, 1, [...good, ...bad]);
      if (one) bad.push(one);
    }
    if (good.length + bad.length !== SAME_OPTIONS) continue;
    return { kind: 'same', w, h, options: shuffle(rng, [...good, ...bad]) };
  }
  throw new Error('같은 수 찾기 판을 만들지 못했어요');
}

// ---- 판 만들기 ----

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  const fixed = FIXED[`${rung.level}:${seed}`];
  if (fixed) return copyBoard(fixed);
  const rng = createRng(seedFrom('diagonal', rung.level, seed));
  if (rung.mode === 'tap') {
    const [w, h] = pick(rng, BASIC_SIZES);
    return { kind: 'tap', w, h, guess: false };
  }
  if (rung.mode === 'points') {
    // 셋에 하나(판 번호를 3으로 나눈 나머지가 0)는 꼭짓점을 지나지 않는 판
    const [w, h] = pick(rng, seed % 3 === 0 ? PLAIN_SIZES : POINT_SIZES);
    return { kind: 'tap', w, h, guess: true };
  }
  if (rung.mode === 'table') {
    const rows = [...pickSome(rng, TABLE_PLAIN, 2), ...pickSome(rng, TABLE_POINTS, 2)].sort(byWidth);
    const plain = pickSome(rng, GUESS_PLAIN, 1, rows)[0];
    const points = pickSome(rng, GUESS_POINTS, 1, [...rows, plain])[0];
    return { kind: 'table', rows, guesses: [plain, points] };
  }
  if (rung.mode === 'big') {
    const [w, h] = pick(rng, BIG_SIZES);
    return { kind: 'lock', w, h };
  }
  return sameBoardFrom(rng);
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

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 직접 만든 판 ----

/** 직접 만든 크기로 해 볼 판: 칸을 누를 수 있는 크기면 칸 누르기, 아니면 긋지 않고 맞히기 */
export function madeBoard(w, h) {
  return tapFits(w, h) ? { kind: 'tap', w, h, guess: false } : { kind: 'lock', w, h };
}

// ---- 더 작은 판 ----

/**
 * 같은 꼴의 더 작은 크기들(칸을 누를 수 있는 크기만, 가까운 것부터 둘까지).
 *   한 줄 띠: 한 칸 짧은 띠(2칸까지)
 *   정사각형: 한 칸 작은 정사각형(2×2까지)
 *   함께 나누어떨어지지 않는 판: 가로와 세로가 모두 더 짧은(그런 판이 없으면 한쪽은 같은), 함께 나누어떨어지지 않는 판(가로와 세로 2칸 이상, 넓은 것부터)
 *   꼭짓점을 지나는 판: 가로와 세로를 함께 나눈 가장 작은 판, 그다음 그 두 배(원래 판보다 작을 때)
 */
export function smallSizes(w, h) {
  const g = gcd(w, h);
  const out = [];
  const add = (a, b) => {
    if (a * b >= w * h || !tapFits(a, b) || countOf(a, b) < 2) return;
    if (out.some(([x, y]) => x === a && y === b)) return;
    out.push([a, b]);
  };
  if (w === 1 || h === 1) {
    const n = Math.max(w, h);
    for (let k = n - 1; k >= 2 && out.length < 2; k--) add(w === 1 ? 1 : k, h === 1 ? 1 : k);
  } else if (w === h) {
    for (let k = w - 1; k >= 2 && out.length < 2; k--) add(k, k);
  } else if (g > 1) {
    add(w / g, h / g);
    if (g > 2) add((2 * w) / g, (2 * h) / g);
    // 줄인 판이 칸 누르기 판에 들어가지 않으면 같은 방법으로 더 줄인 판
    if (out.length === 0) for (const [a, b] of smallSizes(w / g, h / g)) add(a, b);
  } else {
    const list = [];
    for (let a = 2; a <= Math.min(w, TAP_MAX_W); a++) for (let b = 2; b <= Math.min(h, TAP_MAX_H); b++) if (gcd(a, b) === 1 && a * b < w * h) list.push([a, b]);
    // 두 쪽이 모두 짧은 판이 있으면 그것만 본다(눈에 띄게 작은 판)
    const shorter = list.filter(([a, b]) => a < w && b < h);
    if (shorter.length > 0) list.splice(0, list.length, ...shorter);
    // 넓은 것부터, 넓이가 같으면 원래 판과 모양이 닮은 것부터
    const shape = (a, b) => Math.abs(a * h - b * w);
    list.sort((p, q) => q[0] * q[1] - p[0] * p[1] || shape(...p) - shape(...q) || p[0] - q[0]);
    for (const [a, b] of list) if (out.length < 2) add(a, b);
  }
  return out.slice(0, 2);
}

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다. 모두 되는 판이라 yes만 있다.
 *   칸 누르기 판: 같은 꼴의 더 작은 크기(짐작부터 하는 판이면 작은 판도 짐작부터)
 *   긋지 않고 맞히기, 같은 수 찾기: 그 판(같은 수 찾기는 기준 판)과 같은 꼴의 작은 크기를 칸 누르기로
 *   표 만들기: 짐작할 크기들과 같은 꼴의 작은 크기를 칸 누르기로
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  let sizes;
  let guess = false;
  if (board.kind === 'tap') {
    sizes = smallSizes(board.w, board.h);
    guess = board.guess;
  } else if (board.kind === 'table') {
    const seen = new Set();
    sizes = [];
    for (const [w, h] of board.guesses) {
      const [first] = smallSizes(w, h);
      if (first && !seen.has(`${first[0]}x${first[1]}`)) {
        seen.add(`${first[0]}x${first[1]}`);
        sizes.push(first);
      }
    }
  } else sizes = smallSizes(board.w, board.h);
  const yes = sizes.map(([w, h]) => ({ kind: 'tap', w, h, guess }));
  for (const item of yes) if (checkBoard(item) !== null) throw new Error('작은 판이 규격에 맞지 않아요');
  return { yes: yes.slice(0, 2), no: [] };
}
