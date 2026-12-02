// 선 그어 칸 차지의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 모두 아래 목록에 적어 두었고, 풀이 프로그램이 판마다 따진다.
// 목록의 판이 단계의 조건(아이의 자리가 이기는 자리, 이기는 선의 수 등)에 맞는지는 테스트가 다른 방법으로 다시 따진다.
import { LIMITS, checkBoard, copyBoard, lineCount, replay, sameBoard, sizeOk, solve } from './boxes.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'play'(작은 판) | 'end'(어디를 내줄까?) | 'cross'(두 칸 남기고) | 'order'(먼저 할까 나중에 할까) | 'best'(잘 두는 선생님) | 'make'(직접 만들기)
 *   teacher  선생님이 두는 법(src/core/boxes.js의 pickMove): 'simple'(보이는 칸은 다 가져가고, 아니면 세 변 칸을 만들지 않는 선, 그것도 없으면 가장 적게 내주는 선) | 'best'(둘 다 잘 둘 때 가장 좋은 선)
 *   boards   판의 차례. 판 번호가 달라지면 차례로 돈다. first는 판 번호 1에 내는 판, small은 수준 맞추기가 "작은 판부터"라고 할 때 내는 판
 *   판은 [세로 칸 수, 가로 칸 수, 처음부터 그어 둔 선('번호.번호…', 없으면 ''), 먼저 긋는 쪽('kid' | 'teacher', 고르는 판은 null)]이다.
 *
 * 1단계 작은 판: 쉬운 선생님. 아이의 자리는 판이 정한다. 모두 아이가 잘 그으면 쉬운 선생님이 어느 선을 골라도 이기는 판이다.
 *   맨 처음 판(판 번호 1)은 칸 하나짜리 판에 선생님이 먼저 긋는다. 어떻게 그어도 세 번째 선은 선생님이 긋게 되어 아이가 칸을 갖는다.
 * 2단계 어디를 내줄까?: 칸마다 두 변이 그어져 어디에 그어도 세 변 칸이 생기는 판, 아이가 먼저. 한 칸짜리 줄을 내주어야 이긴다(잘 두는 선생님).
 * 3단계 두 칸 남기고: 선생님이 줄 하나를 내준 판(세 변 칸이 하나), 아이가 먼저. 칸을 다 가져가면 비기거나 지고,
 *   줄의 마지막 두 칸을 남겨 내주어야 이긴다(잘 두는 선생님).
 * 4단계 먼저 할까 나중에 할까: 칸이 다섯이나 여섯인 판, 쉬운 선생님. 두기 전에 고른다. 먼저 긋는 쪽이 이기는 판과 나중에 긋는 쪽이 이기는 판이 섞인다.
 *   이기는 자리에서는 쉬운 선생님이 어느 선을 골라도 아이가 이길 수 있다.
 * 5단계 잘 두는 선생님: 빈 판과 선이 한두 개 그어진 판에서 아이가 이기는 자리에 선다(2×2는 먼저, 2×3과 1×5는 나중).
 * 6단계 직접 만들기: 판의 크기와 처음 선을 정하면 선생님이 누가 몇 칸 차이로 이기는지와 가장 좋은 첫 선 하나를 알려 준다.
 */
export const LADDER = [
  {
    level: 1,
    tag: 'basic',
    mode: 'play',
    teacher: 'simple',
    first: [1, 1, '', 'teacher'],
    small: [1, 1, '', 'teacher'],
    boards: [[2, 2, '', 'kid'], [1, 2, '0', 'kid'], [1, 3, '', 'teacher'], [1, 2, '0.2', 'teacher'], [2, 2, '0.11', 'kid'], [1, 3, '3', 'kid'], [2, 2, '0', 'teacher'], [1, 4, '0', 'kid'], [2, 2, '6', 'teacher']],
  },
  {
    level: 2,
    tag: 'basic',
    mode: 'end',
    teacher: 'best',
    first: [1, 4, '0.1.2.3.6.7.9', 'kid'],
    small: [1, 4, '0.1.2.3.6.7.9', 'kid'],
    boards: [
      [2, 2, '0.3.4.5.7.9', 'kid'],
      [1, 5, '0.1.2.3.4.7.8.9.11', 'kid'],
      [1, 4, '0.1.2.3.4.5.11', 'kid'],
      [2, 3, '0.4.5.6.7.8.9.11.13', 'kid'],
      [2, 2, '1.2.5.6.8.10', 'kid'],
      [2, 3, '3.5.7.8.10.11.14', 'kid'],
      [1, 4, '1.2.3.6.7.8.9', 'kid'],
      [3, 2, '1.2.5.6.7.9.11.13.14', 'kid'],
    ],
  },
  {
    level: 3,
    tag: 'applied',
    mode: 'cross',
    teacher: 'best',
    first: [2, 3, '0.1.2.3.4.5.6.7.8.9', 'kid'],
    small: [1, 5, '0.1.2.3.4.5.6.8.9.12', 'kid'],
    boards: [
      [1, 5, '0.1.2.3.4.5.6.8.9.12', 'kid'],
      [2, 3, '0.1.2.4.5.6.7.8.10.13', 'kid'],
      [3, 2, '0.1.2.5.6.7.8.10.12.14', 'kid'],
      [2, 3, '0.1.2.3.4.5.6.7.8.12', 'kid'],
      [1, 5, '0.1.2.3.4.5.8.9.10.12', 'kid'],
      [3, 2, '0.1.2.3.5.6.7.8.11.14', 'kid'],
    ],
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'order',
    teacher: 'simple',
    small: [1, 3, '', null],
    boards: [[2, 3, '', null], [3, 2, '0', null], [1, 5, '', null], [2, 3, '9', null], [3, 2, '', null], [2, 3, '0.8', null], [2, 3, '13', null]],
  },
  {
    level: 5,
    tag: 'challenge',
    mode: 'best',
    teacher: 'best',
    first: [2, 2, '', 'kid'],
    small: [1, 3, '', 'teacher'],
    boards: [[2, 3, '', 'teacher'], [2, 2, '', 'kid'], [1, 5, '', 'teacher'], [2, 3, '9', 'kid'], [3, 2, '', 'teacher'], [2, 2, '6', 'teacher'], [1, 3, '', 'teacher'], [3, 2, '7', 'kid'], [2, 3, '0.16', 'teacher'], [2, 2, '0.11', 'kid']],
  },
  { level: 6, tag: 'challenge', mode: 'make', teacher: 'best' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 단계의 선생님이 두는 법(직접 만든 판은 잘 두는 선생님) */
export const teacherOf = (level, custom) => (custom ? 'best' : (LADDER.find((item) => item.level === level)?.teacher ?? 'best'));

/** 처음 선의 글 → 선 번호들 */
export const linesOfText = (text) => (text ? text.split('.').map(Number).sort((a, b) => a - b) : []);

/** 목록에 적은 값을 판으로 */
export const boardOf = ([rows, cols, text, first]) => ({ rows, cols, drawn: linesOfText(text), first });

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 그 단계의 작은 판을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level, seed, small, board, solution}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  const at = seed - (rung.first ? 2 : 1);
  const item = small ? rung.small : at < 0 ? rung.first : rung.boards[at % rung.boards.length];
  const board = boardOf(item);
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${JSON.stringify(item)}`);
  return { level, seed, small, board, solution: solve(board) };
}

/** 다음 판 번호. 방금 한 판과 똑같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed, options = {}) {
  const now = generateBoard(level, seed, options).board;
  for (let next = seed + 1; next < seed + 40; next++) {
    if (!sameBoard(generateBoard(level, next, options).board, now)) return next;
  }
  return seed + 1;
}

/** 아직 긋지 않은 선의 수 */
export const openCount = (board) => lineCount(board.rows, board.cols) - board.drawn.length;

/** 직접 만든 판의 더 작은 판에 쓰는 빈 판의 크기(작은 것이 뒤에) */
const EMPTY_SIZES = [[2, 3], [3, 2], [1, 5], [2, 2], [1, 4], [1, 3], [1, 2]];

/**
 * 더 작은 판들(긋지 않은 선이 적은 것이 뒤에). 같은 단계의 판(작은 판 포함) 가운데 긋지 않은 선이 더 적은 판이다.
 * 같은 단계의 판은 모두 아이의 자리가 이기는 판이거나 고르는 판이라, 작은 판도 같은 종류다.
 * 직접 만든 판은 긋지 않은 선이 더 적은 빈 판(두기 전에 고른다)이다.
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  if (!board || checkBoard(board) !== null) return [];
  const left = openCount(board);
  let list;
  if (mode === 'made') {
    list = EMPTY_SIZES.filter(([rows, cols]) => sizeOk(rows, cols)).map(([rows, cols]) => ({ rows, cols, drawn: [], first: null }));
  } else {
    const rung = LADDER.find((item) => item.mode === mode);
    if (!rung || !rung.boards) return [];
    list = [rung.first, ...rung.boards, rung.small].filter(Boolean).map(boardOf);
  }
  const out = [];
  for (const item of list) {
    if (openCount(item) >= left || out.some((other) => sameBoard(other, item))) continue;
    out.push(copyBoard(item));
  }
  return out.sort((a, b) => openCount(b) - openCount(a));
}

/** 판에 남은 칸(처음부터 닫힌 칸을 뺀)의 수 */
export const boxesLeft = (board) => replay(board, [], 'kid').owners.filter((owner) => owner === null).length;

export { LIMITS };
