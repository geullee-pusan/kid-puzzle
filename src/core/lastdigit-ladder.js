// 끝자리의 되풀이의 사다리(단계)와 판 내기, 직접 만든 판과 선생님의 말, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 곱하는 수와 횟수는 시드 난수로 고른다.
// 답은 src/core/lastdigit.js가 되풀이로 짐작하고 끝까지 곱한 수와 견주어 정한다(둘이 다르면 내지 않는다. 테스트가 다른 방법으로 다시 센다).
import { ASK_OF, LIMITS, answerOf, checkBoard, cycleOf, factsOf, layoutOf, modOf } from './lastdigit.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'few'(작은 횟수) | 'far'(아흔아홉 번) | 'other'(다른 수) | 'week'(요일) | 'sum'(두 수를 더하면) | 'make'(직접 만들기)
 * 커리큘럼 4절의 "작은 횟수 → 99번 → 다른 수"에 요일(나머지의 되풀이, 세는 노래와 이어진다)과 두 수의 합을 더했다.
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'few' },
  { level: 2, tag: 'basic', mode: 'far' },
  { level: 3, tag: 'applied', mode: 'other' },
  { level: 4, tag: 'applied', mode: 'week' },
  { level: 5, tag: 'challenge', mode: 'sum' },
  { level: 6, tag: 'challenge', mode: 'make' },
];
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 단계마다 고르는 곱하는 수와 횟수의 범위 */
export const RUNG_BASES = {
  // 끝자리가 바로 되풀이하는 수(5, 6, 10, 11), 두 칸(4, 9), 네 칸(2, 3)
  few: [2, 3, 4, 5, 6, 9, 10, 11],
  // 네 칸마다 되풀이하는 수
  far: [2, 3, 7, 8],
  // 요일: 되풀이가 한 칸~여섯 칸인 수. 7은 몇 번을 곱해도 꼭 몇 주 뒤라서 늘 월요일이다(답이 월요일인 판은 이것뿐이다)
  week: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  // 두 수를 더하면: 둘 다 끝자리가 되풀이하는 수(같은 수는 고르지 않는다)
  sum: [2, 3, 4, 7, 8, 9],
};
/** 다른 수: 끝자리가 이 가운데 하나인 두 자리~네 자리 수 */
export const OTHER_ENDS = [2, 3, 4, 7, 8, 9];
export const RUNG_TIMES = { few: [6, 20], far: [40, 100], other: [20, 100], week: [20, 100], sum: [20, 100] };
/** 수준 맞추기의 작은 판(1단계): 횟수가 적은 판 */
export const SMALL_TIMES = [6, 9];
/** 단계마다의 첫 판(판 번호 1) */
export const FIRST = {
  // 5는 몇 번을 곱해도 끝자리가 5라서 칸을 늘리면 바로 보인다(실패할 수 없는 첫 판)
  few: { bases: [5], times: 6 },
  far: { bases: [7], times: 99 },
  other: { bases: [13], times: 50 },
  week: { bases: [2], times: 30 },
  sum: { bases: [2, 3], times: 50 },
};

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 단계의 판 하나를 시드 난수로 고른다 */
function boardFor(mode, rng, small) {
  const [low, high] = small ? SMALL_TIMES : RUNG_TIMES[mode];
  const times = randInt(rng, low, high);
  if (mode === 'other') return { bases: [randInt(rng, 1, 202) * 10 + pick(rng, OTHER_ENDS)], times };
  if (mode === 'sum') {
    const first = pick(rng, RUNG_BASES.sum);
    const second = pick(rng, RUNG_BASES.sum.filter((base) => base !== first));
    return { bases: [Math.min(first, second), Math.max(first, second)], times };
  }
  return { bases: [pick(rng, RUNG_BASES[mode])], times };
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 횟수가 적은 판을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const rng = createRng(seedFrom('lastdigit', level, seed, shrink ? 'small' : ''));
  const chosen = seed === 1 && !shrink ? FIRST[rung.mode] : boardFor(rung.mode, rng, shrink);
  const board = { kind: rung.mode, ask: ASK_OF[rung.mode], bases: chosen.bases.slice(), times: chosen.times };
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 곱하는 수가 같은 판은 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const bases = (at) => generateBoard(level, at).board.bases.join(',');
  const before = bases(seed);
  let next = seed + 1;
  while (bases(next) === before && next < seed + 20) next += 1;
  return next;
}

// ---- 직접 만들기: 물음(끝자리, 요일), 곱하는 수, 횟수를 고른다 ----

export const MAKE_ASKS = ['digit', 'week'];
export const MAKE_RANGES = { base: [2, 99], times: [2, 1000] };
export const MAKE_FIRST = { ask: 'digit', base: 7, times: 100 };

/** 직접 만든 판. 범위 밖이면 null */
export function madeBoard(draft) {
  if (!draft || !MAKE_ASKS.includes(draft.ask)) return null;
  const { base, times } = draft;
  if (!Number.isInteger(base) || base < MAKE_RANGES.base[0] || base > MAKE_RANGES.base[1]) return null;
  if (!Number.isInteger(times) || times < MAKE_RANGES.times[0] || times > MAKE_RANGES.times[1]) return null;
  const board = { kind: 'made', ask: draft.ask, bases: [base], times };
  return checkBoard(board) === null ? board : null;
}

/**
 * 직접 만든 판에 선생님이 하는 말. 말의 차례대로 대본(make)의 열쇠와 채울 값을 낸다. 화면(src/formats/lastdigit.js)과 테스트가 같은 함수를 부른다.
 *   cycle  되풀이하는 끝자리(또는 요일)와 그 칸 수. 한 칸이면 same
 *   place  물을 칸이 몇째 마디의 몇째 칸인가(마디가 딱 맞으면 place-even)
 *   answer 짐작한 답
 *   check  컴퓨터가 끝까지 곱한 수의 숫자 개수(끝까지 곱해도 같다)
 * values의 cycle은 되풀이하는 값들, answer는 답의 값이다(화면이 끝자리나 요일 이름으로 채운다).
 * @returns {{answer: number, cycle: number[], parts: Array<[string, object]>}}
 */
export function madeAnswer(board) {
  const base = board.bases[0];
  const cycle = cycleOf(base, modOf(board.ask));
  const layout = layoutOf(base, board.ask, board.times);
  const answer = answerOf(board);
  const facts = factsOf(board);
  const week = board.ask === 'week';
  const parts = [];
  if (cycle.values.length === 1) parts.push([week ? 'same-week' : 'same', {}]);
  else parts.push([week ? 'cycle-week' : 'cycle', { k: cycle.values.length }]);
  if (cycle.values.length > 1) parts.push([layout.rest === 0 ? 'place-even' : 'place', { k: layout.period, n: layout.full, f: layout.rest, total: board.times }]);
  parts.push([week ? 'answer-week' : 'answer', { n: board.times, value: answer }]);
  parts.push([week ? 'check-week' : 'check', { k: facts.rows[0].digits }]);
  return { answer, cycle: cycle.values.slice(), parts };
}

// ---- 더 작은 판 ----

/** 더 작은 판의 횟수: 칸을 다 채우면 물을 칸 바로 앞까지 보이는 횟수부터 */
export const SMALL_STEPS = [13, 9, 6];

/**
 * 더 작은 판들: 끝자리를 묻는 판의 곱하는 수가 여러 자리면 먼저 끝자리가 같은 한 자리 수로 같은 횟수(요일은 끝자리로 정해지지 않아서 빼고),
 * 그다음 같은 수로 횟수를 줄인 판(13번, 9번, 6번). 판의 갈래는 원래 판과 같다(힌트와 말이 같다). 큰 것부터 차례로.
 */
export function smallBoards(board) {
  const out = [];
  const push = (made) => {
    if (checkBoard(made) === null && !out.some((item) => JSON.stringify(item) === JSON.stringify(made))) out.push(made);
  };
  if (board.ask === 'digit' && board.bases[0] >= 10 && board.bases[0] % 10 >= 2) push({ ...board, bases: [board.bases[0] % 10] });
  for (const times of SMALL_STEPS) if (times < board.times) push({ ...board, bases: board.bases.slice(), times });
  return out;
}

/** 범위(테스트와 화면이 함께 본다) */
export { LIMITS };
