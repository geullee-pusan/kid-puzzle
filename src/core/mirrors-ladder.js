// 두 거울의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 시드 난수(rng.js)로 정해 둔 목록에서 고른다.
//
// 실험 형식이다. 각을 바꾸면(5도씩) 눈에 보이는 물고기의 수가 바로 판에 나온다. 틀린 답은 없고, 맞출 수가 되면 끝난다.
//   1단계 네 마리와 여섯 마리: 물고기는 가운데, 모두 4마리나 6마리(가운데에서는 꼭 90도, 60도 하나뿐이다)
//   2단계 더 많이, 더 적게: 물고기는 가운데, 모두 2, 3, 8, 9, 12, 18마리
//   3단계 표 채우기: 물고기는 가운데, 표의 수 셋마다 그렇게 보이는 각을 하나씩 찾으면 표에 적힌다
//   4단계 어디에 두어도: 물고기를 세 자리로 옮길 수 있다. 어디에 두어도 모두 n마리인 각을 찾는다(세 자리를 다 보면 끝난다)
//      처음 모습은 거울 쪽 자리에서 이미 n마리이지만 가운데로 옮기면 수가 바뀌는 각이다
//   5단계 모두 찾기: 정한 자리에서 모두 n마리가 되는 각을 모두 찾는다(5도씩 돌려 만들 수 있는 각 가운데. 두 개에서 여섯 개)
//   1단계 첫 판(1번)은 가운데 물고기를 120도에서 시작해 모두 4마리로 보이게 하는 판이다(90도).
import { ANGLES, checkBoard, copyBoard, countOf, countsAt, sameBoard, solve } from './mirrors.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 판을 짧게 적는 법: [맞출 수(들), 처음 각, 물고기 자리] */
const count = (target, start, spot = 'mid') => ({ goal: 'count', targets: [target], spot, move: false, start });
const table = (targets, start) => ({ goal: 'table', targets, spot: 'mid', move: false, start });
const every = (target, start, spot) => ({ goal: 'every', targets: [target], spot, move: true, start });
const all = (target, spot, start) => ({ goal: 'all', targets: [target], spot, move: false, start });

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'four' | 'more' | 'table' | 'every' | 'all' | 'make'(직접 만든다)
 *   boards   낼 수 있는 판 목록(정해 둔 판)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'four', boards: [count(4, 120), count(6, 90), count(4, 150), count(6, 120), count(4, 180), count(6, 150), count(4, 60), count(6, 45)] },
  { level: 2, tag: 'basic', mode: 'more', boards: [count(8, 90), count(12, 60), count(3, 60), count(2, 120), count(18, 45), count(9, 60), count(8, 120), count(12, 90), count(2, 90), count(18, 60)] },
  { level: 3, tag: 'applied', mode: 'table', boards: [table([3, 4, 6], 180), table([4, 6, 8], 120), table([2, 4, 8], 150), table([6, 8, 12], 90), table([3, 6, 12], 180), table([4, 8, 12], 180), table([2, 3, 4], 60)] },
  { level: 4, tag: 'applied', mode: 'every', boards: [every(4, 100, 'low'), every(4, 85, 'high'), every(6, 65, 'low'), every(2, 150, 'high'), every(6, 55, 'high'), every(4, 105, 'high'), every(2, 160, 'low'), every(4, 95, 'low')] },
  { level: 5, tag: 'challenge', mode: 'all', boards: [all(5, 'mid', 120), all(7, 'mid', 90), all(4, 'low', 180), all(3, 'high', 60), all(6, 'low', 90), all(5, 'high', 120)] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 정해 둔 판이 있는 단계에서 낼 수 있는 판 모두(차례가 늘 같다) */
export const boardsOfRung = (rung) => (rung.boards ?? []).map(copyBoard);

/** 그 단계의 판 번호로 만드는 판. 1단계 1번은 목록의 첫 판이다 */
function boardAt(rung, seed) {
  const list = boardsOfRung(rung);
  if (rung.level === LADDER[0].level && seed === 1) return list[0];
  const rng = createRng(seedFrom('mirrors', rung.level, seed));
  return list[randInt(rng, 0, list.length - 1)];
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
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/** 처음 각: 원래 판의 처음 각이 맞으면 그대로, 아니면 180, 120, 90, 60도 가운데 규격에 맞는 첫 각 */
function withStart(board, start) {
  for (const angle of [start, 180, 120, 90, 60, ...ANGLES]) {
    const next = { ...copyBoard(board), start: angle };
    if (checkBoard(next) === null) return next;
  }
  return null;
}

/**
 * 더 작은 판들(보이는 물고기가 적고 각이 큰 판). 같은 판에는 늘 같은 판들이 나온다. 둘까지 낸다.
 *   모두 n마리로 보이게: 같은 자리에서 n보다 적은 수 가운데 큰 것부터
 *   표 채우기: 가장 큰 수를 뺀 표(줄이 둘 남을 때까지), 그다음 가장 작은 수 하나만 맞추는 판
 *   어디에 두어도: 더 적은 수(2, 4, 6 가운데)
 *   모두 찾기: 같은 자리에서 그렇게 되는 각이 더 적은 수(가까운 것부터)
 * 안 되는 판이 없는 형식이라 no는 늘 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const { goal, targets, spot, start } = board;
  const [target] = targets;
  const candidates = [];
  if (goal === 'count') {
    for (const fewer of countsAt(spot).filter((value) => value < target).reverse()) candidates.push({ ...copyBoard(board), targets: [fewer] });
  } else if (goal === 'table') {
    for (let size = targets.length - 1; size >= 2; size--) candidates.push({ ...copyBoard(board), targets: targets.slice(0, size) });
    candidates.push({ goal: 'count', targets: [targets[0]], spot, move: false, start });
  } else if (goal === 'every') {
    for (const fewer of [6, 4, 2].filter((value) => value < target)) candidates.push({ ...copyBoard(board), targets: [fewer] });
  } else if (goal === 'all') {
    const size = solve(board).angles.length;
    const others = countsAt(spot)
      .filter((value) => value !== target)
      .map((value) => ({ value, size: solve({ ...copyBoard(board), targets: [value] }).angles.length }))
      .filter((item) => item.size >= 1 && item.size < size)
      .sort((a, b) => b.size - a.size || Math.abs(a.value - target) - Math.abs(b.value - target) || a.value - b.value);
    for (const item of others) candidates.push({ ...copyBoard(board), targets: [item.value] });
  }
  const yes = [];
  for (const small of candidates) {
    if (yes.length >= 2) break;
    const fixed = withStart(small, start);
    if (!fixed || sameBoard(fixed, board) || yes.some((item) => sameBoard(item, fixed))) continue;
    yes.push(fixed);
  }
  return { yes, no: [] };
}

// ---- 직접 만든 판 ----

/**
 * 직접 만들기에서 정한 각과 물고기 자리로 만드는 판: 그 자리에서 그 각과 같은 수로 보이는 각을 모두 찾는 판.
 * 처음 각은 180, 120, 90, 60도 가운데 다른 수로 보이는 첫 각이다. 규격에 맞지 않으면 null
 * @param {{angle: number, spot: string}} draft
 */
export function madeBoard(draft) {
  if (!draft || typeof draft !== 'object' || !ANGLES.includes(draft.angle) || !['low', 'mid', 'high'].includes(draft.spot)) return null;
  const target = countOf(draft.angle, draft.spot);
  return withStart({ goal: 'all', targets: [target], spot: draft.spot, move: false, start: draft.angle }, 180);
}
