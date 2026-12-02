// 삼각형 네 개 놓기의 사다리(단계)와 판 내기, 직접 만들기의 판과 선생님의 말, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 삼각형의 짧은 두 변 [a, b]를 아래 모음에서 차례로 고른다.
import { LIMITS, checkBoard, countArrangements, emptyOf, sameBoard, sideOf, totalOf } from './fourtri.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 1단계 비스듬한 정사각형: 빈 곳이 비스듬한 정사각형 하나가 되게. 첫 판은 짧은 변 1칸과 2칸(3×3 판, 빈 곳 5칸) */
export const TILT_SETS = [
  [1, 2],
  [1, 3],
  [2, 3],
  [1, 4],
];
/** 2단계 정사각형 둘: 첫 판은 1단계의 첫 판과 같은 삼각형이다(빈 곳 1칸과 4칸) */
export const TWO_SETS = [
  [1, 2],
  [1, 3],
  [2, 3],
  [1, 4],
];
/** 3단계 두 가지로 놓기: 한 판에서 두 가지를 다 놓는다 */
export const BOTH_SETS = [
  [1, 3],
  [2, 3],
  [1, 4],
  [2, 4],
];
/** 4단계 먼저 짐작하기: 놓기 전에 빈 곳의 칸 수를 짐작하고, 비스듬한 정사각형을 만들어 센다 */
export const GUESS_SETS = [
  [2, 3],
  [1, 4],
  [2, 4],
  [1, 5],
];
/** 5단계 큰 삼각형: 첫 판은 3칸과 4칸(7×7 판, 비스듬한 정사각형 25칸). 두 변이 같은 삼각형도 섞는다 */
export const BIG_SETS = [
  [3, 4],
  [2, 2],
  [2, 5],
  [3, 3],
];
/** 수준 맞추기의 작은 판: 짧은 두 변이 1칸씩(2×2 판) */
export const SMALL_FIRST = [1, 1];

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'tilt'(비스듬한 정사각형) | 'two'(정사각형 둘) | 'both'(두 가지로 놓기) | 'guess'(먼저 짐작하기) | 'big'(큰 삼각형) | 'make'(직접 만들기)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'tilt' },
  { level: 2, tag: 'basic', mode: 'two' },
  { level: 3, tag: 'applied', mode: 'both' },
  { level: 4, tag: 'applied', mode: 'guess' },
  { level: 5, tag: 'challenge', mode: 'big' },
  { level: 6, tag: 'challenge', mode: 'make' },
];
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

const SETS = { tilt: TILT_SETS, two: TWO_SETS, both: BOTH_SETS, guess: GUESS_SETS, big: BIG_SETS };
/** 단계마다 만들 빈 곳의 모양과 짐작 */
const PLAN = {
  tilt: { goals: ['tilt'], guess: false },
  two: { goals: ['two'], guess: false },
  both: { goals: ['tilt', 'two'], guess: false },
  guess: { goals: ['tilt'], guess: true },
  big: { goals: ['tilt', 'two'], guess: false },
  made: { goals: ['tilt', 'two'], guess: false },
};

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 종류와 짧은 두 변으로 판을 만든다 */
export function boardOf(kind, [a, b]) {
  const plan = PLAN[kind];
  return { kind, a, b, goals: plan.goals.slice(), guess: plan.guess };
}

/** 판 번호 → 짧은 두 변: 첫 바퀴는 적힌 차례, 그다음 바퀴부터는 바퀴마다 섞는다 */
function sizesAt(rung, seed) {
  const list = SETS[rung.mode];
  const lap = Math.floor((seed - 1) / list.length);
  const at = (seed - 1) % list.length;
  if (lap === 0) return list[at];
  const items = list.slice();
  const rng = createRng(seedFrom('fourtri-lap', rung.level, lap));
  for (let index = items.length - 1; index > 0; index--) {
    const other = randInt(rng, 0, index);
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items[at];
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 가장 작은 판(2×2)을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const board = boardOf(rung.mode, shrink ? SMALL_FIRST : sizesAt(rung, seed));
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 같은 삼각형이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = sizesAt(rung, seed).join();
  let next = seed + 1;
  while (sizesAt(rung, next).join() === before) next += 1;
  return next;
}

// ---- 직접 만들기 ----

/** 직접 만들기의 처음 값: 짧은 변 2칸과 3칸 */
export const MAKE_FIRST = { a: 2, b: 3 };

/** 직접 만들기: 짧은 두 변으로 판을 만든다(두 가지를 다 놓는다). 범위 밖이면 null */
export function madeBoard({ a, b }) {
  const board = boardOf('made', [a, b]);
  return checkBoard(board) === null ? board : null;
}

/**
 * 직접 만든 판에 선생님이 하는 말. 말의 차례대로 대본의 열쇠(T.make의 이름)와 채울 값을 낸다. 화면(src/formats/fourtri.js)과 테스트가 같은 함수를 부른다.
 *   tilt   네 귀퉁이에 놓으면 빈 곳이 비스듬한 정사각형 하나이고 몇 칸인지
 *   two    직사각형 둘로 놓으면 빈 곳이 정사각형 둘(작은 것, 큰 것)이고 모두 몇 칸인지(두 정사각형이 같으면 two-same)
 *   ways   판에 삼각형 넷을 겹치지 않게 놓는 방법의 수와, 어떻게 놓아도 빈 곳은 같다는 것
 * @returns {{parts: Array<{key: string, values: object}>, empty: number, ways: number}}
 */
export function madeAnswer(board) {
  const empty = emptyOf(board);
  const small = Math.min(board.a, board.b);
  const large = Math.max(board.a, board.b);
  const ways = countArrangements(board).all;
  const parts = [
    { key: 'tilt', values: { n: empty } },
    small === large ? { key: 'two-same', values: { k: small * small, n: empty } } : { key: 'two', values: { k: small * small, f: large * large, n: empty } },
    { key: 'ways', values: { k: sideOf(board), total: ways, n: empty } },
  ];
  return { parts, empty, ways, total: totalOf(board) };
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들(삼각형이 더 작은 판). 차례대로 낸다: 긴 변을 한 칸 줄인 판, 짧은 변을 한 칸 줄인 판. 같은 모양을 만든다.
 * 1칸과 1칸이면 더 작은 판이 없다.
 */
export function smallBoards(board) {
  const kind = board.kind === 'made' || board.kind === 'big' ? 'both' : board.kind;
  const long = Math.max(board.a, board.b);
  const short = Math.min(board.a, board.b);
  const pairs = [];
  if (long > 1) pairs.push(long - 1 >= short ? [short, long - 1] : [long - 1, short]);
  if (short > 1) pairs.push([short - 1, long]);
  const out = [];
  for (const pair of pairs) {
    const made = { ...boardOf(kind, pair), goals: board.goals.slice() };
    if (pair[0] >= LIMITS.min && checkBoard(made) === null && !out.some((item) => sameBoard(item, made))) out.push(made);
  }
  return out;
}
