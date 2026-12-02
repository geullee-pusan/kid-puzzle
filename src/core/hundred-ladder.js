// 백을 넘으면 끝의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 판의 값(견줄 규칙들, 굴리는 수)을 아래 모음에서 차례로 고르고,
// 시드는 시드 난수로 고른다(src/core/hundred.js의 pickSeed). 규칙 견주기 판은 컴퓨터의 첫 1,000판이 정확한 셈과 같은 쪽인 시드다(테스트가 본다).
import { GAME, LIMITS, checkBoard, pickSeed, ruleValue, sameBoard, solve } from './hundred.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 2단계 간단한 규칙: 견줄 규칙들(판 번호 1부터 이 차례로). 처음 한 번과 처음 두 번은 1,000판에 1,197쯤만 차이 난다 */
export const SIMPLE_SETS = [
  ['plain', 'first:1', 'first:2', 'ten'],
  ['plain', 'first:1', 'first:3'],
  ['plain', 'first:2', 'ten'],
  ['first:1', 'first:2', 'first:3', 'first:4'],
  ['first:1', 'first:3', 'ten'],
  ['plain', 'first:1', 'first:2', 'first:3', 'ten'],
];
/** 3단계 어디까지 열 배?: 열 배 한 합의 위 끝들. 셈으로 가장 많이 모으는 것은 80이나 85다(10씩이면 80) */
export const CAP_SETS = [
  ['cap:60', 'cap:70', 'cap:80', 'cap:90', 'cap:100'],
  ['cap:70', 'cap:80', 'cap:90'],
  ['cap:75', 'cap:85', 'cap:95'],
  ['cap:50', 'cap:80', 'cap:100'],
  ['cap:85', 'cap:90', 'cap:95', 'cap:100'],
  ['cap:40', 'cap:60', 'cap:80', 'cap:100'],
  ['cap:80', 'cap:90', 'cap:100'],
];
/** 4단계 남은 횟수를 보고: 남은 번마다 남겨 두는 수들. 셈으로 5가 가장 많이 모으고, 6(한 번도 넘지 않는 규칙)은 그보다 적다 */
export const KEEP_SETS = [
  ['keep:6', 'keep:5', 'keep:4', 'keep:3'],
  ['keep:6', 'keep:3', 'keep:1'],
  ['keep:6', 'keep:5'],
  ['keep:5', 'keep:3', 'keep:1'],
  ['keep:6', 'keep:5', 'keep:4'],
  ['keep:6', 'keep:3'],
  ['keep:5', 'keep:4', 'keep:2'],
];
/** 5단계 가장 좋은 규칙과 견주기: 굴리는 수(목표 100, 열 배) */
export const BEST_ROLLS = [6, 5, 7, 4, 8];
/** 수준 맞추기의 작은 판과 손으로 하기의 더 작은 판: 굴리는 수와 목표 */
export const SMALL_GAMES = [
  { rolls: 4, target: 50 },
  { rolls: 3, target: 30 },
];

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'play'(여섯 번 굴리기) | 'simple'(간단한 규칙) | 'cap'(어디까지 열 배?) | 'keep'(남은 횟수를 보고) | 'best'(가장 좋은 규칙과 견주기) | 'make'(직접 만들기)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'play' },
  { level: 2, tag: 'basic', mode: 'simple' },
  { level: 3, tag: 'applied', mode: 'cap' },
  { level: 4, tag: 'applied', mode: 'keep' },
  { level: 5, tag: 'challenge', mode: 'best' },
  { level: 6, tag: 'challenge', mode: 'make' },
];
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 단계의 종류 → 판의 종류(kind) */
const KIND = { play: 'play', simple: 'trial', cap: 'trial', keep: 'trial', best: 'best' };
export const kindOf = (mode) => KIND[mode];

/** 판의 종류와 규칙으로 단계의 종류를 읽는다(힌트와 규칙 글이 쓴다) */
export function modeOf(board) {
  if (board.kind !== 'trial') return board.kind;
  if (board.rules.some((rule) => rule.startsWith('cap:'))) return 'cap';
  if (board.rules.some((rule) => rule.startsWith('keep:'))) return 'keep';
  return 'simple';
}

/** 직접 만들기: 처음 값 */
export const MAKE_FIRST = { rolls: 6, target: 100, mult: 10 };
/** 직접 만들기의 목표들(30은 더 작은 판에만 쓴다) */
export const MAKE_TARGETS = [50, 100, 200];
export const MAKE_ROLLS = { min: 4, max: 8 };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 단계마다 판의 값 모음 */
function listOf(rung) {
  if (rung.mode === 'play') return [{}];
  if (rung.mode === 'simple') return SIMPLE_SETS.map((rules) => ({ rules }));
  if (rung.mode === 'cap') return CAP_SETS.map((rules) => ({ rules }));
  if (rung.mode === 'keep') return KEEP_SETS.map((rules) => ({ rules }));
  return BEST_ROLLS.map((rolls) => ({ rolls }));
}

/** 판 번호 → 판의 값: 첫 바퀴는 적힌 차례, 그다음 바퀴부터는 바퀴마다 섞는다 */
function valuesAt(rung, seed) {
  const list = listOf(rung);
  const lap = Math.floor((seed - 1) / list.length);
  const at = (seed - 1) % list.length;
  if (lap === 0) return list[at];
  const items = list.slice();
  const rng = createRng(seedFrom('hundred-lap', rung.level, lap));
  for (let index = items.length - 1; index > 0; index--) {
    const other = randInt(rng, 0, index);
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items[at];
}

/** 판의 값과 시드를 고르는 글자로 판을 만든다 */
export function boardOf(kind, values, key) {
  const shape = { kind, ...GAME, ...values, seed: 0 };
  if (values.rules) shape.rules = values.rules.slice();
  return { ...shape, seed: pickSeed(shape, key) };
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 네 번 굴려 50에 가깝게 하는 판을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const values = shrink ? SMALL_GAMES[0] : valuesAt(rung, seed);
  const board = boardOf(kindOf(rung.mode), values, `${level}|${seed}|${shrink ? 'small' : ''}`);
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 판의 값이 같은 판이 나오는 번호는 건너뛴다(손으로 하기는 늘 같은 값이라 다음 번호다) */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make' || rung.mode === 'play') return seed + 1;
  const key = (values) => JSON.stringify(values);
  const before = key(valuesAt(rung, seed));
  let next = seed + 1;
  while (key(valuesAt(rung, next)) === before) next += 1;
  return next;
}

/** 직접 만들기: 굴리는 수, 목표, 배로 손으로 하기 판을 만든다. 범위 밖이면 null */
export function madeBoard(rolls, target, mult) {
  if (!(Number.isInteger(rolls) && rolls >= MAKE_ROLLS.min && rolls <= MAKE_ROLLS.max) || !MAKE_TARGETS.includes(target)) return null;
  const board = { kind: 'play', rolls, target, mult, seed: seedFrom('hundred-made', rolls, target, mult) };
  return checkBoard(board) === null ? board : null;
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들(같은 물음의 더 작은 판). 차례대로 낸다.
 *   play   굴리는 수가 더 적고 목표가 더 크지 않은 손으로 하기(네 번에 50, 세 번에 30). 배는 그대로
 *   trial  견줄 규칙이 넷 이상이면 맨 앞과 맨 뒤와 셈으로 가장 많이 모으는 규칙의 셋, 셋이면 가장 많이 모으는 규칙과 가장 적게 모으는 규칙의 둘
 *   best   굴리는 수를 둘 줄인 판(셋 아래로는 하나만 줄인다)
 */
export function smallBoards(board) {
  const key = (index) => `small|${board.seed}|${index}`;
  if (board.kind === 'play') {
    return SMALL_GAMES.filter((game) => game.rolls < board.rolls && game.target <= board.target).map((game, index) => boardOf('play', { ...game, mult: board.mult }, key(index)));
  }
  if (board.kind === 'trial') {
    const { rules } = board;
    if (rules.length <= LIMITS.minRules) return [];
    const best = solve(board).top[0];
    let picked;
    if (rules.length > 3) {
      picked = new Set([rules[0], best, rules.at(-1)]);
      // 가장 많이 모으는 규칙이 맨 앞이나 맨 뒤면 그 사이의 규칙을 더한다
      for (const rule of rules.slice(1, -1)) if (picked.size < 3) picked.add(rule);
    } else {
      const sums = rules.map((rule) => ruleValue(rule, board).sum);
      picked = new Set([best, rules[sums.indexOf(Math.min(...sums))]]);
    }
    // 원래 판의 차례를 지킨다
    const kept = rules.filter((rule) => picked.has(rule));
    return [boardOf('trial', { rolls: board.rolls, target: board.target, mult: board.mult, rules: kept }, key(0))];
  }
  const rolls = board.rolls - 2 >= LIMITS.minRolls ? board.rolls - 2 : board.rolls - 1;
  if (rolls < LIMITS.minRolls) return [];
  return [boardOf('best', { rolls, target: board.target, mult: board.mult }, key(0))].filter((item) => !sameBoard({ ...item, seed: 0 }, { ...board, seed: 0 }));
}
