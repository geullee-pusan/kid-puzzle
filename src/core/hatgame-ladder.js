// 모자 게임의 사다리(단계)와 판 내기, 정해 둔 작전, 직접 만든 판과 선생님의 말, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 작전과 바꿀 표는 시드 난수로 고른다.
// 목표(이기는 경우의 수, 가장 많이 이기는 수)는 src/core/hatgame.js가 모든 경우와 모든 작전을 따져 정한다(테스트가 다른 방법으로 다시 센다).
import { MOON, QUIET, SUN, bestOf, caseCount, checkBoard, evaluate, lostCases, pairRules, quietRules, rowCount, rowHats, tableCount } from './hatgame.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'given'(작전 보고 세기) | 'one'(한 친구의 표) | 'shared'(함께 쓰는 표) | 'own'(저마다의 표) | 'size'(둘이나 넷이면) | 'make'(직접 만들기)
 * 커리큘럼 5절의 "작전 고르기 → 더 나은 작전 찾기"를 다섯 단계로 나눴다.
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'given' },
  { level: 2, tag: 'basic', mode: 'one' },
  { level: 3, tag: 'applied', mode: 'shared' },
  { level: 4, tag: 'applied', mode: 'own' },
  { level: 5, tag: 'challenge', mode: 'size' },
  { level: 6, tag: 'challenge', mode: 'make' },
];
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

// ---- 정해 둔 작전(1단계): 친구 i가 보는 모자들([친구 번호, 모자])로 할 것을 정한다 ----

const seenHat = (seen, j) => seen.find(([who]) => who === j)[1];
/** 작전 이름마다 할 것. 친구 수가 둘이어도 쓸 수 있다(더 작은 판) */
export const GIVEN = {
  // 첫째 친구만 늘 해라고 말한다
  'one-sun': (n, i) => (i === 0 ? SUN : QUIET),
  // 모두 늘 해라고 말한다
  'all-sun': () => SUN,
  // 모두 가만히 있는다
  'all-quiet': () => QUIET,
  // 앞의 두 친구가 늘 해라고 말한다
  'two-sun': (n, i) => (i < 2 ? SUN : QUIET),
  // 저마다 다음 친구의 모자를 말한다
  'copy-next': (n, i, seen) => seenHat(seen, (i + 1) % n),
  // 저마다 다음 친구의 모자와 반대로 말한다
  'unlike-next': (n, i, seen) => 1 - seenHat(seen, (i + 1) % n),
  // 첫째 친구만 둘째 친구의 모자를 말한다
  'one-copy': (n, i, seen) => (i === 0 ? seenHat(seen, 1) : QUIET),
  // 첫째 친구는 늘 해, 둘째 친구는 늘 달이라고 말한다
  'sun-moon': (n, i) => (i === 0 ? SUN : i === 1 ? MOON : QUIET),
  // 보이는 모자가 모두 같으면 그 모자를 말하고, 섞여 있으면 가만히
  'same-say': (n, i, seen) => (seen.every(([, hat]) => hat === seen[0][1]) ? seen[0][1] : QUIET),
};
export const GIVEN_NAMES = Object.keys(GIVEN);

/** 정해 둔 작전의 표(친구마다 저마다의 표) */
export function givenRules(name, n) {
  return Array.from({ length: n }, (_, i) => Array.from({ length: rowCount(n, 'own') }, (_, row) => GIVEN[name](n, i, rowHats(n, i, row))));
}

// ---- 2단계: 바꿀 수 없는 친구들의 표 ----

/** 셋이 할 때 한 친구의 표(줄: 해해, 달해, 해달, 달달. 앞 글자가 보는 차례의 첫 친구) */
export const FIXED = {
  quiet: [QUIET, QUIET, QUIET, QUIET],
  sun: [SUN, SUN, SUN, SUN],
  moon: [MOON, MOON, MOON, MOON],
  // 두 모자가 같으면 반대를 말한다
  odd: [MOON, QUIET, QUIET, SUN],
  // 두 모자가 같으면 그 모자를 말한다
  same: [SUN, QUIET, QUIET, MOON],
  // 보는 차례의 첫 친구의 모자를 말한다
  first: [SUN, MOON, SUN, MOON],
  // 보는 차례의 둘째 친구의 모자를 말한다
  second: [SUN, SUN, MOON, MOON],
};
export const FIXED_NAMES = Object.keys(FIXED);

/** 셋이 함께 쓰는 표 27가지(줄: 달 모자가 0개, 1개, 2개 보일 때) */
const SHARED_ALL = Array.from({ length: 27 }, (_, code) => [code % 3, Math.floor(code / 3) % 3, Math.floor(code / 9)]);

const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 판을 만든다 */
const boardOf = (kind, n, table, rules, open, goal, must = [], name = null) => {
  const board = { kind, n, table, rules, open, goal, must };
  if (name) board.name = name;
  return board;
};
const allOpen = (n, table) => Array.from({ length: tableCount(n, table) }, (_, at) => at);
const winsOf = (board, rules = board.rules) => evaluate(board, rules).wins;

/** 2단계의 판: 바꿀 친구 하나와 나머지 친구들의 표 */
function oneBoard(open, names) {
  const rules = [0, 1, 2].map((i) => (i === open ? FIXED.quiet.slice() : FIXED[names[i < open ? i : i - 1]].slice()));
  return boardOf('one', 3, 'own', rules, [open], 'most');
}

/** 단계마다의 첫 판(판 번호 1) */
function firstBoard(mode) {
  if (mode === 'given') return boardOf('given', 3, 'own', givenRules('one-sun', 3), [], 'count', [], 'one-sun');
  if (mode === 'one') return oneBoard(0, ['quiet', 'quiet']);
  if (mode === 'shared') return boardOf('shared', 3, 'shared', quietRules(3, 'shared'), [0], 'most');
  // 모두 같은 모자일 때 지는 작전에서, 해 해 해일 때 꼭 이기게
  if (mode === 'own') return boardOf('own', 3, 'own', pairRules(0), allOpen(3, 'own'), 'most', [0]);
  return boardOf('size', 2, 'own', quietRules(2, 'own'), allOpen(2, 'own'), 'most');
}

/** 단계의 판 하나를 시드 난수로 고른다 */
function boardFor(mode, rng, small) {
  if (mode === 'given') {
    const name = pick(rng, GIVEN_NAMES);
    const n = small ? 2 : 3;
    return boardOf('given', n, 'own', givenRules(name, n), [], 'count', [], name);
  }
  if (mode === 'one') {
    // 바꿀 친구의 표를 바꾸면 처음보다 두 가지 넘게 더 이길 수 있고, 가장 많이 이기는 수가 3 이상인 판만
    for (;;) {
      const board = oneBoard(randInt(rng, 0, 2), [pick(rng, FIXED_NAMES), pick(rng, FIXED_NAMES)]);
      const best = bestOf(board).best;
      if (best >= 3 && best - winsOf(board) >= 2) return board;
    }
  }
  if (mode === 'shared') {
    // 처음 표는 많아야 4가지에서 이기는 표
    for (;;) {
      const rules = [pick(rng, SHARED_ALL).slice()];
      const board = boardOf('shared', 3, 'shared', rules, [0], 'most');
      if (winsOf(board) <= 4) return board;
    }
  }
  if (mode === 'own') {
    // 6가지에서 이기는 작전에서 시작해, 그 작전이 지는 경우 하나를 꼭 이기게
    const lose = randInt(rng, 0, caseCount(3) - 1);
    return boardOf('own', 3, 'own', pairRules(lose), allOpen(3, 'own'), 'most', [lose]);
  }
  // 둘이나 넷: 둘은 저마다의 표(많아야 1가지에서 이기는 표에서 시작), 넷은 함께 쓰는 표(많아야 8가지에서 이기는 표에서 시작)
  const n = randInt(rng, 0, 1) === 0 ? 2 : 4;
  const table = n === 2 ? 'own' : 'shared';
  for (;;) {
    const rules = Array.from({ length: tableCount(n, table) }, () => Array.from({ length: rowCount(n, table) }, () => randInt(rng, 0, 2)));
    const board = boardOf('size', n, table, rules, allOpen(n, table), 'most');
    if (winsOf(board) <= (n === 2 ? 1 : 8)) return board;
  }
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 친구가 둘인 판을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const rng = createRng(seedFrom('hatgame', level, seed, shrink ? 'small' : ''));
  const board = seed === 1 && !shrink ? firstBoard(rung.mode) : boardFor(rung.mode, rng, shrink);
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 같은 판은 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const key = (at) => JSON.stringify(generateBoard(level, at).board);
  const before = key(seed);
  let next = seed + 1;
  while (key(next) === before && next < seed + 20) next += 1;
  return next;
}

// ---- 직접 만들기: 친구 수(2~4), 표(함께 쓰는 표, 저마다의 표. 넷은 함께 쓰는 표만), 작전 ----

export const MAKE_SIZES = [2, 3, 4];
export const MAKE_TABLES = ['shared', 'own'];
export const MAKE_FIRST = { n: 3, table: 'shared', rules: quietRules(3, 'shared') };

/** 이 친구 수에서 고를 수 있는 표 */
export const tablesFor = (n) => (n === 4 ? ['shared'] : MAKE_TABLES);

/** 직접 만든 판. 꼴이 맞지 않으면 null */
export function madeBoard(draft) {
  if (!draft || !MAKE_SIZES.includes(draft.n) || !tablesFor(draft.n).includes(draft.table)) return null;
  const board = boardOf('made', draft.n, draft.table, draft.rules, allOpen(draft.n, draft.table), 'most');
  return checkBoard(board) === null ? JSON.parse(JSON.stringify(board)) : null;
}

/**
 * 직접 만든 판에 선생님이 하는 말. 말의 차례대로 대본(make)의 열쇠와 채울 값을 낸다. 화면(src/formats/hatgame.js)과 테스트가 같은 함수를 부른다.
 *   count  모든 경우 가운데 이긴 경우의 수(total 가지 가운데 k가지)
 *   said   맞게 말한 것과 잘못 말한 것의 수(아무도 말하지 않았으면 none)
 *   best   이런 표로 만들 수 있는 작전을 모두 따져 본 가장 많이 이기는 수(이 작전이 그만큼이면 best-same)
 * @returns {{wins: number, best: number, parts: Array<[string, object]>}}
 */
export function madeAnswer(board) {
  const result = evaluate(board, board.rules);
  const found = bestOf(board);
  const parts = [['count', { total: result.total, k: result.wins }]];
  if (result.right + result.wrong === 0) parts.push(['none', {}]);
  else parts.push(['said', { k: result.right, n: result.wrong }]);
  parts.push([result.wins === found.best ? 'best-same' : 'best', { total: result.total, k: found.best, n: found.space }]);
  return { wins: result.wins, best: found.best, parts };
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들(판의 갈래는 원래 판과 같다. 힌트와 말이 같다). 큰 것부터 차례로.
 *   작전 보고 세기: 같은 작전을 친구 둘이 하는 판
 *   바꿀 표가 둘 이상인 판: 한 친구의 표만 바꾸고 나머지는 가장 많이 이기는 작전 하나의 표로 정해 둔 판
 *   친구가 셋 이상인 판: 친구가 하나씩 적은 판(넷은 셋과 둘, 셋은 둘. 저마다의 표는 셋까지). 표는 처음부터 모두 가만히이고 꼭 이길 경우는 없다
 */
export function smallBoards(board) {
  const out = [];
  const push = (made) => {
    if (checkBoard(made) === null && !out.some((item) => JSON.stringify(item) === JSON.stringify(made))) out.push(made);
  };
  if (board.goal === 'count') {
    if (board.n > 2 && board.name) push(boardOf(board.kind, 2, 'own', givenRules(board.name, 2), [], 'count', [], board.name));
    return out;
  }
  if (board.open.length >= 2) {
    const best = bestOf(board).rules;
    const open = board.open[0];
    const rules = best.map((row, at) => (at === open ? Array(row.length).fill(QUIET) : row.slice()));
    push(boardOf(board.kind, board.n, board.table, rules, [open], 'most', board.must.slice()));
  }
  for (let n = board.n - 1; n >= 2; n--) {
    const open = board.kind === 'one' ? [0] : allOpen(n, board.table);
    push(boardOf(board.kind, n, board.table, quietRules(n, board.table), open, 'most'));
  }
  return out;
}

/** 지는 경우들이 모두 서로 반대인 두 경우인가(셋이 6가지에서 이길 때 늘 그렇다. 테스트가 모든 작전으로 확인한다) */
export function losePairOf(board, rules) {
  const lost = lostCases(evaluate(board, rules));
  if (lost.length !== 2) return null;
  return (lost[0] ^ lost[1]) === caseCount(board.n) - 1 ? lost : null;
}
