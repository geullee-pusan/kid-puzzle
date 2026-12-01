// 번갈아 놓기 게임의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 모두 아래 목록에 적어 두었고, 풀이 프로그램이 판마다 따진다:
//   게임 판은 먼저 두는 사람이 잘 두면 이기는지와 이기는 첫 수의 수, 한 수로 끝내기 판은 한 수로 끝내는 수의 수.
// 목록의 수(이기는 첫 수 몇 가지 등)는 풀이 프로그램으로 구했고, 테스트가 다른 방법으로 다시 센다.
import { KINDS, PLAY_BUDGET, boardKey, checkBoard, copyBoard, finishingMoves, kindOrder, movesOf, replay, sameBoard, solve } from './pentogame.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'play'(번갈아 놓기) | 'last'(한 수로 끝내기) | 'side'(먼저 할까 나중에 할까) | 'center'(가운데 먼저 놓기) | 'big'(큰 판) | 'make'(직접 만들기)
 *   order  아이가 먼저 두는가: 'first' | 'choose'(두기 전에 고른다) | null(한 수로 끝내기는 혼자 한다)
 *   boards 판의 차례. 판 번호가 달라지면 차례로 돈다. first는 판 번호 1에 내는 판, small은 수준 맞추기가 "작은 판부터"라고 할 때 내는 판
 *   판은 [가로, 세로, 쟁반] 또는 [가로, 세로, 쟁반, 처음부터 놓인 조각]이다. 쟁반은 조각 글자들('*'는 처음부터 놓인 조각을 뺀 모두)
 *   처음부터 놓인 조각은 '글자칸.칸.칸.칸.칸'을 '/'로 이은 글이다.
 *
 * 1단계 번갈아 놓기: 아이가 먼저 둔다. 모두 먼저 두는 사람이 잘 두면 이기는 작은 판이다.
 *   맨 처음 판(판 번호 1)은 가로 5칸 세로 2칸에 두 줄로 들어가는 조각 다섯이다. 어디에 어떻게 놓아도 이긴다(남은 다섯 칸에 다른 조각이 안 들어간다).
 *   그다음은 첫 수 열 가운데 두셋쯤이 이기는 판(5×3, 4×4, 5×4, 4×5에 조각 넷~여섯)이다.
 * 2단계 한 수로 끝내기: 조각 몇 개가 처음부터 놓여 있다. 조각 하나를 놓아 선생님이 어느 조각도 놓을 곳이 없게 한다(혼자 하는 판).
 *   한 수로 끝내는 수는 판마다 1~6가지이고, 놓을 수 있는 수는 14~186가지다. 빈 5×3 판에 열두 조각인 판도 있다(가운데 줄의 막대 등 다섯 가지).
 * 3단계 먼저 할까 나중에 할까: 두기 전에 먼저 둘지 고른다. 먼저 두는 사람이 이기는 판과 나중에 두는 사람이 이기는 판이 섞인다.
 *   4×4에 열두 조각은 나중에 두는 사람이 이긴다(첫 수 244가지가 모두 진다).
 * 4단계 가운데 먼저 놓기: 5×5 판, 아이가 먼저 둔다. 판마다 이기는 첫 수는 가운데 줄에 막대를 놓는 두 가지(가로, 세로)뿐이다.
 *   막대가 판을 2×5 방 둘로 나누고, 방마다 조각이 꼭 하나만 들어가서 그 뒤로 꼭 두 수만 더 둔다.
 * 5단계 큰 판: 6×5, 6×6 판에 조각 한두 개가 처음부터 놓여 있다. 아이가 먼저 두고, 이기는 수가 있는 자리에서 시작한다.
 * 6단계 직접 만들기: 판의 크기, 쓸 조각, 처음부터 놓을 조각을 정하면 선생님이 누가 이기는지 알려 준다.
 */
export const LADDER = [
  {
    level: 1,
    tag: 'basic',
    mode: 'play',
    order: 'first',
    first: [5, 2, 'lpuny'],
    small: [5, 2, 'lpuny'],
    boards: [[5, 3, 'ltyzwf'], [4, 4, 'ivty'], [5, 3, 'ltyf'], [4, 4, 'vyzx'], [5, 4, 'ipuvw'], [5, 3, 'ltynzf'], [4, 4, 'ivtyx'], [4, 5, 'ipuvzw'], [5, 4, 'ipvtw'], [5, 3, 'ltyzwx']],
  },
  {
    level: 2,
    tag: 'basic',
    mode: 'last',
    order: null,
    first: [5, 5, '*', 'l6.11.12.13.14/y16.17.18.19.22'],
    small: [6, 4, '*', 'p1.2.6.7.8/w4.9.10.14.15'],
    boards: [
      [6, 4, '*', 'p1.2.6.7.8/w4.9.10.14.15'],
      [5, 5, '*', 'n5.6.7.12.13/t11.16.20.21.22'],
      [6, 5, '*', 'n8.9.10.16.17/u13.14.20.25.26/w15.21.22.28.29'],
      [6, 4, '*', 'f0.1.7.8.13/n5.10.11.16.22'],
      [5, 5, '*', 'p2.3.4.8.9/y12.16.17.18.19'],
      [6, 4, '*', 'p2.7.8.13.14/u4.5.11.16.17'],
      [6, 6, '*', 'n2.3.4.10.11/p18.19.24.25.26/f21.22.28.29.34'],
      [5, 3, '*'],
      [5, 5, '*', 'z7.8.13.18.19/y17.21.22.23.24'],
      [6, 5, '*', 'y8.13.14.20.26/p15.16.17.22.23'],
      [6, 6, '*', 'w0.6.7.13.14/y1.2.3.4.9/l17.20.21.22.23'],
    ],
  },
  {
    level: 3,
    tag: 'applied',
    mode: 'side',
    order: 'choose',
    small: [5, 3, 'puvx'],
    boards: [[4, 4, '*'], [4, 5, '*'], [5, 3, 'puvx'], [5, 3, 'ltyzwf'], [6, 3, 'ilput'], [4, 4, 'itzf'], [5, 4, 'iltyz'], [6, 3, '*'], [5, 5, 'lputyn'], [5, 4, 'ipuvw']],
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'center',
    order: 'first',
    first: [5, 5, '*'],
    small: [5, 5, 'ilpuvf'],
    boards: [[5, 5, 'ilputyn'], [5, 5, 'ilpuvtynzwf'], [5, 5, 'ilpuvf'], [5, 5, 'ilpuvtnf'], [5, 5, 'iluvtynzwfx'], [5, 5, 'ilputnz'], [5, 5, 'ilpuvtyzwf'], [5, 5, 'ilpuyn'], [5, 5, 'ilpuvtynfx'], [5, 5, '*']],
  },
  {
    level: 5,
    tag: 'challenge',
    mode: 'big',
    order: 'first',
    first: [6, 5, '*', 't2.3.4.9.15/p18.19.20.24.25'],
    small: [5, 5, '*', 't3.6.7.8.13'],
    boards: [
      [6, 5, '*', 'z13.14.19.24.25'],
      [6, 6, '*', 'l2.3.8.14.20'],
      [6, 5, '*', 'n2.3.9.10.11'],
      [6, 6, '*', 'p3.9.10.15.16'],
      [6, 5, '*', 'l4.5.11.17.23/u15.16.21.27.28'],
      [6, 6, '*', 'z11.15.16.17.21'],
      [6, 6, '*', 'n0.1.2.8.9/y12.13.14.15.19'],
      [6, 6, '*', 'l0.6.7.8.9/v21.22.23.29.35'],
      [6, 6, '*', 'f19.24.25.26.30'],
    ],
  },
  { level: 6, tag: 'challenge', mode: 'make', order: 'choose' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 처음부터 놓인 조각의 글 → [{ kind, cells }](맨 앞 칸의 차례대로) */
export function fixedOf(text) {
  if (!text) return [];
  return text
    .split('/')
    .map((part) => ({ kind: part[0], cells: part.slice(1).split('.').map(Number).sort((a, b) => a - b) }))
    .sort((a, b) => a.cells[0] - b.cells[0]);
}

/** 처음부터 놓인 조각 → 글 */
export const fixedText = (fixed) => fixed.map((item) => `${item.kind}${item.cells.join('.')}`).join('/');

/** 목록에 적은 값을 판으로 */
export function boardOf([w, h, tray, fixed = '']) {
  const placed = fixedOf(fixed);
  const used = placed.map((item) => item.kind);
  const pieces = tray === '*' ? KINDS.filter((kind) => !used.includes(kind)) : kindOrder([...tray]);
  return { w, h, pieces, fixed: placed };
}

/**
 * 미리 따져 둔 게임 판의 풀이: 사다리와 작은 판 목록의 게임 판마다 [먼저 두는 사람이 이기면 'first', 아니면 'second', 이기는 첫 수의 수, 첫 수의 수, 이기는 첫 수 하나].
 * 판을 시작할 때 따지지 않아도 되게(6×6 큰 판은 0.25초쯤 걸린다) 이 파일의 solve로 구해 적었다. 테스트가 모두 다시 따진다.
 */
export const GAME_SOLUTIONS = {
'5x2:lpuyn:': ['first', 42, 42, 'l0.1.2.3.5'],
  '5x3:ltyzwf:': ['first', 30, 92, 'l5.6.7.8.10'],
  '4x4:ivty:': ['first', 20, 56, 'v1.5.9.10.11'],
  '5x3:ltyf:': ['first', 22, 68, 'l5.6.7.8.10'],
  '4x4:vyzx:': ['first', 20, 60, 'v1.5.9.10.11'],
  '5x4:ipuvw:': ['first', 28, 154, 'i0.1.2.3.4'],
  '5x3:ltynzf:': ['first', 26, 96, 'l5.6.7.8.10'],
  '4x4:ivtyx:': ['first', 20, 60, 'v1.5.9.10.11'],
  '4x5:ipuvzw:': ['first', 32, 178, 'i0.4.8.12.16'],
  '5x4:ipvtw:': ['first', 22, 144, 'p5.6.7.11.12'],
  '5x3:ltyzwx:': ['first', 23, 71, 'l5.6.7.8.10'],
  '5x3:puvx:': ['second', 0, 75, null],
  '4x4:ilpuvtynzwfx:': ['second', 0, 244, null],
  '4x5:ilpuvtynzwfx:': ['first', 34, 376, 'l8.9.10.11.12'],
  '6x3:ilput:': ['second', 0, 124, null],
  '4x4:itzf:': ['first', 40, 64, 't4.5.6.9.13'],
  '5x4:iltyz:': ['second', 0, 132, null],
  '6x3:ilpuvtynzwfx:': ['first', 14, 256, 'v1.2.3.9.15'],
  '5x5:lputyn:': ['second', 0, 372, null],
  '5x5:ilpuvtynzwfx:': ['first', 2, 571, 'i10.11.12.13.14'],
  '5x5:ilpuvf:': ['first', 2, 326, 'i10.11.12.13.14'],
  '5x5:ilputyn:': ['first', 2, 382, 'i10.11.12.13.14'],
  '5x5:ilpuvtynzwf:': ['first', 2, 562, 'i10.11.12.13.14'],
  '5x5:ilpuvtnf:': ['first', 2, 426, 'i10.11.12.13.14'],
  '5x5:iluvtynzwfx:': ['first', 2, 475, 'i10.11.12.13.14'],
  '5x5:ilputnz:': ['first', 2, 354, 'i10.11.12.13.14'],
  '5x5:ilpuvtyzwf:': ['first', 2, 498, 'i10.11.12.13.14'],
  '5x5:ilpuyn:': ['first', 2, 346, 'i10.11.12.13.14'],
  '5x5:ilpuvtynfx:': ['first', 2, 499, 'i10.11.12.13.14'],
  '6x5:iluvynzwfx:t2.3.4.9.15/p18.19.20.24.25': ['first', 22, 66, 'i5.11.17.23.29'],
  '5x5:ilpuvynzwfx:t3.6.7.8.13': ['first', 40, 140, 'l15.16.17.18.20'],
  '6x5:ilpuvtynwfx:z13.14.19.24.25': ['first', 15, 324, 'i3.9.15.21.27'],
  '6x6:ipuvtynzwfx:l2.3.8.14.20': ['first', 43, 371, 'p21.22.27.28.33'],
  '6x5:ilpuvtyzwfx:n2.3.9.10.11': ['first', 24, 358, 'l8.14.20.26.27'],
  '6x6:iluvtynzwfx:p3.9.10.15.16': ['first', 36, 437, 'i8.14.20.26.32'],
  '6x5:ipvtynzwfx:l4.5.11.17.23/u15.16.21.27.28': ['first', 14, 200, 'p6.7.8.13.14'],
  '6x6:ilpuvtynwfx:z11.15.16.17.21': ['first', 27, 443, 'p18.19.20.25.26'],
  '6x6:ilpuvtzwfx:n0.1.2.8.9/y12.13.14.15.19': ['first', 19, 227, 'l23.26.27.28.29'],
  '6x6:iputynzwfx:l0.6.7.8.9/v21.22.23.29.35': ['first', 23, 198, 'p13.14.19.20.25'],
  '6x6:ilpuvtynzwx:f19.24.25.26.30': ['first', 18, 545, 'i13.14.15.16.17'],
  '4x4:ilpu:': ['second', 0, 96, null],
  '5x3:lpuv:': ['second', 0, 88, null],
  '5x4:ilpf:': ['second', 0, 160, null],
  '6x3:ilpu:': ['second', 0, 108, null],
};

/** 판의 풀이를 적어 둔다(같은 판을 여러 번 따지지 않게) */
const solutionMemo = new Map();

/**
 * 판의 풀이.
 *   게임 판: { possible: true, kind: 'game', winner('first' | 'second' | null), wins(이기는 첫 수의 수), moves(첫 수의 수), move(이기는 첫 수 하나 또는 null) }
 *     미리 따져 둔 판은 그 값이고, 아니면 budget만큼 따진다. 다 따지지 못하면 winner가 null이다(누가 이기는지 말하지 않는다)
 *   한 수로 끝내기: { possible: true, kind: 'last', finish(한 수로 끝내는 수의 수), moves(놓을 수 있는 수의 수), move(한 수로 끝내는 수 하나) }
 */
export function solutionOf(board, mode, { budget = Infinity } = {}) {
  const key = `${mode === 'last' ? 'last' : 'game'}|${budget}|${JSON.stringify(board)}`;
  if (solutionMemo.has(key)) return solutionMemo.get(key);
  let out;
  if (mode === 'last') {
    const finish = finishingMoves(board, []);
    out = { possible: true, kind: 'last', finish: finish.length, moves: movesOf(board, []).length, move: finish[0] ?? null };
  } else if (GAME_SOLUTIONS[boardKey(board)]) {
    const [winner, wins, moves, move] = GAME_SOLUTIONS[boardKey(board)];
    out = { possible: true, kind: 'game', winner, wins, moves, move: move ? fixedOf(move)[0] : null };
  } else {
    const result = solve(board, { budget });
    out = { possible: true, kind: 'game', winner: result.winner, wins: result.wins, moves: result.moves, move: result.move };
  }
  if (solutionMemo.size > 200) solutionMemo.clear();
  solutionMemo.set(key, out);
  return out;
}

function entryOf(rung, seed, small) {
  if (small) return rung.small;
  if (seed === 1 && rung.first) return rung.first;
  const count = rung.boards.length;
  // 판 번호 1에 정해 둔 판이 있으면 2부터 차례의 처음이다.
  const at = seed - (rung.first ? 2 : 1);
  return rung.boards[((at % count) + count) % count];
}

/**
 * 판 하나를 낸다. 풀이(solution)는 처음 읽을 때 따진다(처음 화면이 판을 그릴 때는 따지지 않는다).
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 그 단계의 작은 판을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  const board = boardOf(entryOf(rung, seed, small));
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${JSON.stringify(board)}`);
  return {
    level,
    seed,
    small,
    board,
    get solution() {
      return solutionOf(board, rung.mode);
    },
  };
}

/** 다음 판 번호. 방금 한 판과 똑같은 판이 나오는 번호는 건너뛴다. */
export function nextSeed(level, seed, options = {}) {
  const now = generateBoard(level, seed, options).board;
  for (let next = seed + 1; next < seed + 40; next++) {
    if (!sameBoard(generateBoard(level, next, options).board, now)) return next;
  }
  return seed + 1;
}

// ---- 더 작은 판: 틀의 "더 작은 판으로"가 이 목록을 차례로 낸다(src/core/smaller.js) ----

/**
 * 게임 판의 작은 판으로 쓸 판들. 꼴(먼저 두는 사람이 이기는가)은 여기에 적지 않고 풀이 프로그램이 따진다.
 * 한 수로 끝내기의 작은 판은 SMALL_LAST에 적는다(모두 한 수로 끝내는 수가 있다).
 */
export const SMALL_GAMES = [
  [5, 2, 'lpuny'],
  [5, 3, 'puvx'],
  [4, 4, 'ivty'],
  [5, 3, 'ltyf'],
  [4, 4, 'ilpu'],
  [5, 3, 'lpuv'],
  [4, 4, 'itzf'],
  [5, 3, 'ltyzwf'],
  [4, 4, '*'],
  [5, 4, 'ilpf'],
  [6, 3, 'ilpu'],
  [5, 4, 'ipuvw'],
];

export const SMALL_LAST = [
  [6, 4, '*', 'p1.2.6.7.8/w4.9.10.14.15'],
  [5, 5, '*', 'l6.11.12.13.14/y16.17.18.19.22'],
  [6, 4, '*', 'f0.1.7.8.13/n5.10.11.16.22'],
  [5, 5, '*', 'n5.6.7.12.13/t11.16.20.21.22'],
  [6, 4, '*', 'p2.7.8.13.14/u4.5.11.16.17'],
];

/** 판의 빈칸 수 */
const emptyOf = (board) => replay(board, []).empty;

/**
 * 원래 판보다 작은 판들(빈칸이 더 적거나, 빈칸이 같으면 쟁반의 조각이 더 적다).
 *   게임 판(번갈아 놓기, 먼저 할까 나중에 할까, 가운데 먼저 놓기, 큰 판, 직접 만든 판)은 잘 두면 이기는 쪽(먼저, 나중)이 같은 판이다.
 *   한 수로 끝내기는 한 수로 끝내는 수가 있는 더 작은 판이다.
 * 더 줄일 수 없으면 빈 목록이다.
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  const empty = emptyOf(board);
  const smaller = (small) => {
    const e = emptyOf(small);
    return e < empty || (e === empty && small.pieces.length < board.pieces.length);
  };
  if (mode === 'last') {
    return SMALL_LAST.map(boardOf).filter((small) => !sameBoard(small, board) && smaller(small) && finishingMoves(small, []).length > 0);
  }
  // 직접 만든 판은 판을 두는 동안의 위 끝만큼만 따진다. 다 따지지 못하면 이기는 쪽을 모르니 작은 판을 내지 않는다
  const winner = solutionOf(board, 'game', { budget: PLAY_BUDGET }).winner;
  if (winner === null) return [];
  return SMALL_GAMES.map(boardOf).filter((small) => !sameBoard(small, board) && smaller(small) && movesOf(small, []).length > 0 && solutionOf(small, 'game').winner === winner);
}

export { copyBoard };
