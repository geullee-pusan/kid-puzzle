// 문지기와 문의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 풀이 프로그램으로 확인한 판만 내보낸다.
// 어느 판이나 문지기가 다 지나가면 끝이 있어서 사다리에 안 되는 판이 없다.
import { ROW_MAX, checkBoard, sameBoard, solve } from './doors.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'walk'(문지기가 되어 보기) | 'odd'(몇 번 만졌을까요?) | 'guess'(짐작하고 보내기) | 'who'(이 문은 누가 만질까요?)
 *          | 'lock'(열린 문은 몇 개일까요?) | 'make'(직접 만든다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'walk' },
  { level: 2, tag: 'basic', mode: 'odd' },
  { level: 3, tag: 'applied', mode: 'guess' },
  { level: 4, tag: 'applied', mode: 'who' },
  { level: 5, tag: 'challenge', mode: 'lock' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 직접 만들기: 문의 수의 범위와 처음 판 */
export const MAKE_MIN = 2;
export const MAKE_MAX = 100;
export const MAKE_FIRST = { n: 10, keep: 'all', upto: 0 };

/**
 * 단계마다의 판의 꼴(모두 임시).
 *   doors   문의 수의 범위(첫 판은 FIRST)
 */
export const SPECS = {
  walk: { doors: [7, 12] },
  odd: { doors: [10, 20] },
  guess: { doors: [20, 30] },
};
/** 이 문은 누가 만질까요?: 고르는 문(첫 판 12, 둘째 판 16). 셋에 하나쯤은 같은 수를 두 번 곱한 문이다 */
export const WHO_SQUARE = [9, 25, 36, 49];
export const WHO_OTHER = [18, 20, 24, 28, 30, 40, 45, 48, 50];
/** 열린 문은 몇 개일까요?: 첫 판은 문 백 개, 그다음은 이 목록에서 고른다(문의 수와 걷는 문지기) */
export const LOCK_BOARDS = [
  { n: 40, keep: 'all', upto: 0 },
  { n: 50, keep: 'all', upto: 0 },
  { n: 60, keep: 'all', upto: 0 },
  { n: 80, keep: 'all', upto: 0 },
  { n: 99, keep: 'all', upto: 0 },
  { n: 20, keep: 'upto', upto: 2 },
  { n: 30, keep: 'upto', upto: 2 },
  { n: 20, keep: 'upto', upto: 3 },
  { n: 30, keep: 'upto', upto: 3 },
  { n: 30, keep: 'upto', upto: 4 },
  { n: 30, keep: 'upto', upto: 5 },
  { n: 20, keep: 'odd', upto: 0 },
  { n: 30, keep: 'odd', upto: 0 },
  { n: 20, keep: 'even', upto: 0 },
  { n: 30, keep: 'even', upto: 0 },
];
/** 수준 맞추기의 작은 판(1단계): 문 여섯 개 */
export const SMALL_DOORS = 6;
/** 더 작은 판의 문의 수: 이 차례로 지금 판보다 적은 것을 둘까지 */
export const SMALLER_DOORS = [10, 20, 6, 30];

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 판의 꼴을 채운다 */
const boardOf = (kind, n, { keep = 'all', upto = 0, door = 0, guess = false } = {}) => ({ kind, n, keep, upto, door, guess });
const whoBoard = (door) => boardOf('who', door, { door });
const lockBoard = (item) => boardOf('lock', item.n, { keep: item.keep, upto: item.upto });

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed, small = false) {
  const rng = createRng(seedFrom('doors', rung.level, seed, small ? 'small' : ''));
  const { mode } = rung;
  if (small) return boardOf('walk', SMALL_DOORS);
  const pick = (spec) => randInt(rng, spec.doors[0], spec.doors[1]);
  if (mode === 'walk') return boardOf('walk', seed === 1 ? 10 : pick(SPECS.walk));
  if (mode === 'odd') return boardOf('odd', seed === 1 ? 12 : pick(SPECS.odd));
  if (mode === 'guess') return boardOf('walk', seed === 1 ? 30 : pick(SPECS.guess), { guess: true });
  if (mode === 'who') {
    if (seed === 1) return whoBoard(12);
    if (seed === 2) return whoBoard(16);
    const list = rng() < 1 / 3 ? WHO_SQUARE : WHO_OTHER;
    return whoBoard(list[randInt(rng, 0, list.length - 1)]);
  }
  if (seed === 1) return lockBoard({ n: 100, keep: 'all', upto: 0 });
  return lockBoard(LOCK_BOARDS[randInt(rng, 0, LOCK_BOARDS.length - 1)]);
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(문 여섯 개)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const board = boardAt(rung, seed, shrink);
  if (checkBoard(board) !== null) throw new Error(`규격에 맞지 않는 판이에요: ${checkBoard(board)}`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const shrink = small && level === LADDER[0].level;
  // 작은 판은 늘 같은 판이다
  if (shrink) return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

/** 직접 만든 판: 문이 서른 개까지면 문지기가 되어 보는 판, 더 많으면 열린 문의 수를 맞히는 판 */
export function madeBoard({ n, keep, upto }) {
  return boardOf(n <= ROW_MAX ? 'walk' : 'lock', n, { keep, upto: keep === 'upto' ? upto : 0 });
}

// ---- 더 작은 판 ----

const isSquare = (value) => Number.isInteger(Math.sqrt(value));

/**
 * 더 작은 판들. 모두 끝이 있는 판이라 yes에만 넣는다. 같은 판에는 늘 같은 판들이 나온다.
 *   문지기가 되어 보는 판, 가린 판, 열린 문의 수를 맞히는 판: 같은 문지기로 문이 적은 같은 종류의 판(10, 20, 6, 30개 가운데 지금보다 적은 것 둘까지)
 *   이 문은 누가 만질까요?: 더 작은 문. 같은 수를 두 번 곱한 문이면 그런 더 작은 문, 아니면 그렇지 않은 더 작은 문
 * 걷는 문지기를 1번부터 몇 번까지로 정한 판은 그 문지기가 모두 걷도록 문의 수를 그보다 적게 하지 않는다.
 * @param {object} origin { mode, board }
 * @returns {{ yes: object[], no: object[] }}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const empty = { yes: [], no: [] };
  if (!board || checkBoard(board) !== null) return empty;
  if (board.kind === 'who') {
    const sizes = board.door > 4 && isSquare(board.door) ? [16, 9, 4] : [12, 8, 6, 10];
    const yes = sizes.filter((door) => door < board.door && isSquare(door) === isSquare(board.door)).slice(0, 2).map(whoBoard);
    return { yes, no: [] };
  }
  const low = board.keep === 'upto' ? board.upto : 0;
  const yes = SMALLER_DOORS.filter((n) => n < board.n && n >= Math.max(low, 2))
    .slice(0, 2)
    .map((n) => boardOf(board.kind, n, { keep: board.keep, upto: board.upto, guess: board.guess }))
    .filter((item) => checkBoard(item) === null);
  return { yes, no: [] };
}

/** 판의 풀이(틀과 더 작은 판이 쓴다) */
export const solveOnce = (board) => solve(board);
