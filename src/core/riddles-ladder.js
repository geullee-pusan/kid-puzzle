// 수수께끼 묶음의 사다리(단계)와 판 내기, 직접 만들기의 수수께끼와 선생님의 말, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 한 판은 수수께끼 세 개이고, 종류와 수는 시드 난수로 고른다.
// 답은 src/core/riddles.js가 경우를 모두 해 보아 정하고, 쓸 수 없는 수수께끼는 내지 않는다(테스트가 다른 방법으로 다시 따진다).
import { FAMILY, LIMITS, answerOf, checkBoard, checkRiddle, playOf, riddleOf, smallRiddleOf } from './riddles.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'situ'(수가 없는 상황) | 'total'(될 수 있는 수 고르기) | 'flip'(번갈아 바뀌는 것) | 'sum'(아주 큰 합) | 'mix'(알 수 없어요가 섞인 판) | 'make'(직접 만들기)
 * 처음 보여 줄 것은 수가 없는 상황 문제다. 번갈아 바뀌는 문제는 쉬워서 뒤로 돌렸다(커리큘럼 1.8절).
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'situ' },
  { level: 2, tag: 'basic', mode: 'total' },
  { level: 3, tag: 'applied', mode: 'flip' },
  { level: 4, tag: 'applied', mode: 'sum' },
  { level: 5, tag: 'challenge', mode: 'mix' },
  { level: 6, tag: 'challenge', mode: 'make' },
];
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;
/** 한 판의 수수께끼 수(수준 맞추기의 작은 판은 둘) */
export const PER_BOARD = 3;
export const SMALL_COUNT = 2;

/** 단계마다 나오는 수수께끼의 종류 */
export const MODE_KINDS = Object.fromEntries(['situ', 'total', 'flip', 'sum', 'mix'].map((mode) => [mode, Object.keys(FAMILY).filter((kind) => FAMILY[kind] === mode)]));
/** 1단계 첫 판: 모두 서로 손뼉, 공 건네기, 잃어버린 장갑 한 짝 */
export const FIRST_KINDS = ['clap', 'pass', 'glove'];

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 단계의 조건: 수가 없는 상황 판은 답이 다 같지 않게, 섞인 판은 '알 수 없어요'인 것과 아닌 것이 함께 */
export function fitsMode(mode, riddles) {
  const answers = riddles.map(answerOf);
  if (mode === 'situ') return new Set(answers).size > 1;
  if (mode === 'mix') return answers.includes('unknown') && answers.some((answer) => answer !== 'unknown');
  return true;
}

/** 종류들을 시드대로 고르고 수를 정한다. 조건에 맞을 때까지 같은 시드 난수로 다시 고른다 */
function riddlesFor(mode, key, count, first = null) {
  const rng = createRng(seedFrom('riddles', key));
  for (let attempt = 0; attempt < 200; attempt++) {
    const kinds = first ?? shuffled(rng, MODE_KINDS[mode]).slice(0, count);
    const riddles = kinds.slice(0, count).map((kind) => riddleOf(kind, rng));
    if (riddles.every((riddle) => checkRiddle(riddle) === null) && fitsMode(mode, riddles)) return riddles;
  }
  throw new Error(`판을 만들지 못했어요: ${key}`);
}

function shuffled(rng, items) {
  const list = items.slice();
  for (let at = list.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [list[at], list[other]] = [list[other], list[at]];
  }
  return list;
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 수수께끼가 둘뿐인 판을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const first = level === 1 && seed === 1 ? FIRST_KINDS : null;
  const riddles = riddlesFor(rung.mode, `${level}|${seed}|${shrink ? 'small' : ''}`, shrink ? SMALL_COUNT : PER_BOARD, first);
  const board = { kind: rung.mode, riddles };
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 수수께끼의 종류가 모두 같은 판은 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const kinds = (at) => generateBoard(level, at).board.riddles.map((riddle) => riddle.kind).join(',');
  const before = kinds(seed);
  let next = seed + 1;
  while (kinds(next) === before && next < seed + 20) next += 1;
  return next;
}

// ---- 직접 만들기: 수수께끼의 틀과 수를 고른다 ----

/** 고를 수 있는 틀과 수의 범위(처음 값은 MAKE_FIRST) */
export const MAKE_KINDS = ['switch', 'beads', 'ferry', 'turns', 'sum1', 'oddsum', 'product', 'sumsome'];
// 더하기와 곱하기는 수가 둘 이상이어야 물음이 된다
export const MAKE_RANGES = { switch: LIMITS.flip, beads: LIMITS.flip, ferry: LIMITS.flip, turns: LIMITS.flip, sum1: [2, LIMITS.sum[1]], oddsum: [2, LIMITS.oddsum[1]], product: [2, LIMITS.product[1]], sumsome: LIMITS.sumsome };
export const MAKE_FIRST = { kind: 'switch', n: 37 };

/** 직접 만들기: 틀과 수로 수수께끼를 만든다. 범위 밖이면 null. 홀수를 더하는 틀의 홀수들은 수로 정한 시드로 고른다 */
export function madeRiddle({ kind, n }) {
  if (!MAKE_KINDS.includes(kind)) return null;
  const [low, high] = MAKE_RANGES[kind];
  if (!Number.isInteger(n) || n < low || n > high) return null;
  let riddle = { kind, n };
  if (kind === 'oddsum') {
    const rng = createRng(seedFrom('riddles-made', n));
    riddle = { kind, n, values: Array.from({ length: n }, () => 2 * randInt(rng, 0, 9) + 1) };
  }
  if (kind === 'product') riddle = { kind, n, variant: 'all' };
  return checkRiddle(riddle) === null ? riddle : null;
}

/** 직접 만든 판: 수수께끼 하나 */
export function madeBoard(draft) {
  const riddle = madeRiddle(draft);
  return riddle ? { kind: 'made', riddles: [riddle] } : null;
}

/**
 * 직접 만든 수수께끼에 선생님이 하는 말. 말의 차례대로 대본의 열쇠와 채울 값을 낸다. 화면(src/formats/riddles.js)과 테스트가 같은 함수를 부른다.
 *   answer   답(choice는 고르기의 열쇠, 글은 대본의 choices에서 채운다)
 *   그다음    해 보인 사실들(대본의 facts의 열쇠)
 * @returns {{answer: string, parts: Array<{key: string, values: object, choice?: string}>}}
 */
export function madeAnswer(riddle) {
  const answer = answerOf(riddle);
  const parts = [{ key: 'answer', values: {}, choice: answer }];
  for (const fact of playOf(riddle).facts) parts.push(fact);
  return { answer, parts };
}

// ---- 더 작은 판 ----

/**
 * 더 작은 판들: 지금 푸는 수수께끼(at번째)를 수를 줄여 하나만 낸다. 가장 작은 것부터 차례로.
 * 판의 갈래는 원래 판과 같다(힌트와 말이 같다).
 */
export function smallBoards(board, at = 0) {
  const riddle = board.riddles[Math.min(Math.max(0, at), board.riddles.length - 1)];
  const out = [];
  for (const size of [0, 1]) {
    const small = smallRiddleOf(riddle, size);
    const made = { kind: board.kind, riddles: [small] };
    if (checkBoard(made) === null && !out.some((item) => JSON.stringify(item) === JSON.stringify(made))) out.push(made);
  }
  return out;
}
