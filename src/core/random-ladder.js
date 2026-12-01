// 아무렇게나 누르기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 동전과 사람이 적은 줄은 판 번호로 만든 시드로 정한다.
//
// 1단계 아무렇게나 눌러 보기(기본): 해와 달을 30번 누른다. 컴퓨터는 누르기 전에 짐작을 가려 둔다. 끝나면 같은 방법으로 동전을 맞힌 수와 견준다.
// 2단계 진짜 동전 찾기(기본): 30개짜리 두 줄. 한 줄은 진짜 동전, 한 줄은 사람이 적은 것처럼 보이는 줄(src/core/random.js의 personRow)이다.
//   보여 주는 동전 줄은 동전이 흔히 그렇듯 같은 면이 길게 이어진 줄로 고른다(30개면 5번 이상, 짧은 줄은 4번 이상. 30개에서 5번 이상은 1,000번에 625번쯤이다).
//   사람이 적은 줄은 같은 면이 3번까지만 이어지고 자주 바뀐다. 진짜 동전이 위인 판과 아래인 판이 번갈아 나온다.
// 3단계 같은 면이 몇 번 이어질까(응용): 가장 길게 이어질 수를 짐작하고 동전을 100번 던진 뒤, 컴퓨터가 100번 던지기를 1,000번 해 본다.
// 4단계 컴퓨터 속여 보기(응용): 컴퓨터의 공책이 늘 보이는 채로 30번 누른다.
// 5단계 가장 적게 맞히게(도전): 공책 없이 40번 누르며 컴퓨터가 되도록 적게 맞히게 한다(맞다 틀리다 하지 않는다).
// 6단계 직접 만들기: 동전 줄을 20~60개 만들면 선생님이 살펴본다. 해 보면 진짜 동전 줄과 나란히 놓은 "진짜 동전 찾기"가 된다.
// 안 되는 판이 없다.
import { LIMITS, checkBoard, coinRow, copyBoard, longestRun, personRow, sameBoard, switchesOf } from './random.js';
import { seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'press'(아무렇게나 눌러 보기) | 'pick'(진짜 동전 찾기) | 'runs'(같은 면이 몇 번 이어질까) | 'fool'(컴퓨터 속여 보기) | 'least'(가장 적게 맞히게) | 'make'
 *   n     누를 수, 줄의 길이, 던질 수
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'press', n: 30 },
  { level: 2, tag: 'basic', mode: 'pick', n: 30 },
  { level: 3, tag: 'applied', mode: 'runs', n: 100 },
  { level: 4, tag: 'applied', mode: 'fool', n: 30 },
  { level: 5, tag: 'challenge', mode: 'least', n: 40 },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;
/** 누르기 판의 단계마다의 목표 */
export const GOAL_OF = { press: 'free', fool: 'fool', least: 'least' };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 판에서 판의 종류(mode)를 읽는다. 직접 만든 줄로 된 판은 'made' */
export function modeOf(board) {
  if (board.kind === 'press') return Object.keys(GOAL_OF).find((mode) => GOAL_OF[mode] === board.goal);
  if (board.kind === 'pick') return board.made ? 'made' : 'pick';
  return 'runs';
}

/** 보여 줄 동전 줄이 갖출 것: 같은 면이 길게 이어지고, 사람이 적은 줄보다 덜 바뀐다 */
export const coinLongest = (n) => (n >= 30 ? 5 : 4);
export const personSwitches = (n) => Math.round(0.55 * (n - 1));

/** 진짜 동전 찾기 판: 갖출 것을 갖춘 두 줄이 나올 때까지 시드를 하나씩 바꿔 본다. top이 0이면 진짜 동전이 위 줄이다 */
export function pickBoard(key, n, top) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const coin = coinRow(seedFrom('random-pick-coin', key, attempt), n);
    const person = personRow(seedFrom('random-pick-person', key, attempt), n);
    const ok = longestRun(coin) >= coinLongest(n) && switchesOf(person) >= personSwitches(n) && switchesOf(coin) <= switchesOf(person) - 3;
    if (ok) return { kind: 'pick', rows: top === 0 ? [coin, person] : [person, coin], coin: top, made: false };
  }
  throw new Error(`두 줄을 고르지 못했어요: ${key}`);
}

/** 직접 만든 줄로 된 진짜 동전 찾기 판. 동전 줄은 만든 줄로 정한 시드로 던지고, 위아래도 그것으로 정한다 */
export function madePick(row) {
  const key = seedFrom('random-made', row.join(''));
  const coin = coinRow(key, row.length);
  const top = key % 2;
  return { kind: 'pick', rows: top === 0 ? [coin, row.slice()] : [row.slice(), coin], coin: top, made: true };
}

function boardAt(rung, seed) {
  const key = seedFrom('random', rung.level, seed);
  if (rung.mode === 'pick') return pickBoard(`${rung.level}|${seed}`, rung.n, seed % 2 === 1 ? 0 : 1);
  if (rung.mode === 'runs') return { kind: 'runs', n: rung.n, seed: key };
  return { kind: 'press', goal: GOAL_OF[rung.mode], n: rung.n, seed: key };
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(20번 누르기)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const board = boardAt(rung, seed);
  if (shrink) board.n = 20;
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호(판마다 줄과 시드가 달라서 그냥 다음 번호) */
export function nextSeed(level, seed) {
  rungOf(level);
  return seed + 1;
}

// ---- 더 작은 판: 같은 종류에서 누를 수(줄의 길이, 던질 수)가 적은 판 ----

/** 길이마다 더 작은 길이들 */
const SHORTER = { press: { 40: [30, 20], 30: [20, 12], 20: [12], 12: [] }, runs: { 100: [50, 30], 50: [30], 30: [] } };

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다.
 * 누르기 판은 같은 목표로 덜 누르는 판, 던지기 판은 덜 던지는 판, 진짜 동전 찾기는 짧은 두 줄(직접 만든 줄은 앞에서부터 자른다)이다.
 * @param {object} board
 * @returns {object[]}
 */
export function smallBoards(board) {
  if (checkBoard(board) !== null) return [];
  if (board.kind === 'press') return (SHORTER.press[board.n] ?? []).map((n) => ({ ...copyBoard(board), n, seed: seedFrom('random-small', board.seed, n) }));
  if (board.kind === 'runs') return (SHORTER.runs[board.n] ?? []).map((n) => ({ kind: 'runs', n, seed: seedFrom('random-small', board.seed, n) }));
  const length = board.rows[0].length;
  const key = board.rows.map((row) => row.join('')).join('|');
  const list = [20, 12]
    .filter((n) => n < length)
    .map((n) => (board.made ? madePick(board.rows[1 - board.coin].slice(0, n)) : pickBoard(`small|${key}|${n}`, n, (length + n) % 2)));
  return list.filter((item, index) => !list.slice(0, index).some((other) => sameBoard(other, item)));
}

/** 직접 만든 줄이 쓸 수 있는 것인가 */
export const madeOk = (row) => Array.isArray(row) && row.length >= LIMITS.minMade && row.length <= LIMITS.maxMade && row.every((face) => face === 0 || face === 1);
