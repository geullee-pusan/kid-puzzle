// 구석으로 가는 말의 사다리(단계)와 판 내기, 더 작은 판, 직접 만들기에서 선생님이 하는 말. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 모두 아래 목록에 적어 두었고, 풀이 프로그램이 판마다 따진다.
// 목록의 판이 단계의 조건(처음 칸의 색, 아이의 자리 등)에 맞는지는 테스트가 다른 방법으로 다시 따진다.
import { LIMITS, checkBoard, copyBoard, cutCells, gapOf, openCells, sameBoard, sizeOk, solve, winningMoves } from './corner.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'walk'(한 칸씩) | 'paint'(이기는 칸 칠하기) | 'rook'(멀리 가는 말) | 'blocked'(막힌 칸이 있는 판) | 'queen'(비스듬히도 가는 말) | 'make'(직접 만들기)
 *   boards   판의 차례. 판 번호가 달라지면 차례로 돈다. first는 판 번호 1에 내는 판, small은 수준 맞추기가 "작은 판부터"라고 할 때 내는 판
 *   판은 [세로 칸 수, 가로 칸 수, 가는 법, 막힌 칸('줄,칸 줄,칸'. 없으면 ''), 처음 칸('줄,칸'), 먼저 옮기는 쪽('kid' | 'teacher' | null), 할 일('play' | 'paint')]이다.
 *   줄은 위에서부터, 칸은 왼쪽에서부터 0으로 센다. 구석은 맨 윗줄의 맨 오른쪽 칸이다.
 *
 * 1단계 한 칸씩: 한 칸씩 가는 말로 선생님과 둔다. 먼저 옮기는 쪽은 판이 정한다. 어떻게 옮겨도 구석까지 옮기는 횟수가 같아서
 *   이기는 쪽이 처음부터 정해져 있다. 맨 처음 판은 3×3 판에 선생님이 먼저 옮겨서 어떻게 옮겨도 아이가 구석에 놓는다.
 *   셋에 하나쯤은 어떻게 옮겨도 선생님이 이기는 판이다(그래야 "어떻게 해도 같네"가 보인다).
 * 2단계 이기는 칸 칠하기: 한 칸씩 가는 말의 판을 칠한다. 이기는 칸과 지는 칸이 바둑판처럼 번갈아 놓인다.
 * 3단계 멀리 가는 말: 몇 칸이든 곧게 가는 말. 둘 판은 옮기기 전에 먼저 옮길지 고른다. 셋에 하나쯤은 칠하는 판이다(비스듬한 줄이 보인다).
 *   둘 판 가운데 셋에 하나쯤은 처음 칸이 이기는 칸(나중에 옮기는 쪽이 이긴다)이다.
 * 4단계 막힌 칸이 있는 판: 막힌 칸이 있는 판을 칠한다(셋째 판마다 둔다). 멀리 가는 말은 비스듬한 줄이 깨지고, 한 칸씩 가는 말은 바둑판 무늬 그대로다.
 * 5단계 비스듬히도 가는 말: 오른쪽 위 비스듬히도 몇 칸이든 가는 말. 칠하는 판과 두는 판이 번갈아 나온다. 이기는 칸이 줄로 서지 않는다.
 * 6단계 직접 만들기: 판의 크기, 가는 법, 막힌 칸, 처음 칸을 정하면 선생님이 판을 칠하고 둘 다 잘 두면 누가 이기는지 말한다.
 */
export const LADDER = [
  {
    level: 1,
    tag: 'basic',
    mode: 'walk',
    first: [3, 3, 'step', '', '2,0', 'teacher', 'play'],
    small: [2, 3, 'step', '', '1,0', 'kid', 'play'],
    boards: [
      [3, 4, 'step', '', '2,0', 'kid', 'play'],
      [4, 4, 'step', '', '3,1', 'teacher', 'play'],
      [4, 4, 'step', '', '3,0', 'teacher', 'play'],
      [4, 5, 'step', '', '3,0', 'kid', 'play'],
      [3, 5, 'step', '', '2,1', 'teacher', 'play'],
      [5, 5, 'step', '', '4,0', 'teacher', 'play'],
      [3, 4, 'step', '', '1,0', 'teacher', 'play'],
      [4, 5, 'step', '', '3,1', 'kid', 'play'],
      [5, 4, 'step', '', '4,0', 'kid', 'play'],
    ],
  },
  {
    level: 2,
    tag: 'applied',
    mode: 'paint',
    first: [3, 3, 'step', '', '2,0', null, 'paint'],
    small: [2, 3, 'step', '', '1,0', null, 'paint'],
    boards: [
      [3, 4, 'step', '', '2,0', null, 'paint'],
      [4, 4, 'step', '', '3,0', null, 'paint'],
      [4, 3, 'step', '', '3,0', null, 'paint'],
      [3, 5, 'step', '', '2,0', null, 'paint'],
      [4, 5, 'step', '', '3,0', null, 'paint'],
      [5, 4, 'step', '', '4,1', null, 'paint'],
    ],
  },
  {
    level: 3,
    tag: 'applied',
    mode: 'rook',
    first: [4, 4, 'rook', '', '3,0', null, 'play'],
    small: [3, 3, 'rook', '', '2,0', null, 'play'],
    boards: [
      [4, 5, 'rook', '', '3,0', null, 'play'],
      [4, 4, 'rook', '', '3,0', null, 'paint'],
      [5, 5, 'rook', '', '4,1', null, 'play'],
      [5, 5, 'rook', '', '4,0', null, 'play'],
      [5, 5, 'rook', '', '4,0', null, 'paint'],
      [4, 6, 'rook', '', '3,1', null, 'play'],
      [5, 6, 'rook', '', '4,2', null, 'play'],
      [4, 5, 'rook', '', '3,0', null, 'paint'],
      [6, 6, 'rook', '', '5,0', null, 'play'],
      [5, 4, 'rook', '', '4,0', null, 'play'],
      [6, 5, 'rook', '', '5,0', null, 'paint'],
    ],
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'blocked',
    first: [4, 4, 'rook', '2,1', '3,0', null, 'paint'],
    small: [3, 3, 'rook', '1,1', '2,0', null, 'paint'],
    boards: [
      [5, 5, 'rook', '1,2', '4,0', null, 'paint'],
      [4, 4, 'step', '1,2 2,1', '3,0', null, 'paint'],
      [5, 5, 'rook', '2,2', '4,0', null, 'play'],
      [5, 5, 'rook', '3,3 4,3 3,4 4,4', '4,0', null, 'paint'],
      [4, 5, 'rook', '1,3 2,1', '3,0', null, 'paint'],
      [5, 5, 'rook', '1,1 3,3', '4,0', null, 'play'],
      [5, 5, 'step', '1,2 2,2 3,2', '4,0', null, 'paint'],
      [5, 6, 'rook', '2,3 3,1', '4,0', null, 'paint'],
      [6, 6, 'rook', '2,2 3,4', '5,0', null, 'play'],
    ],
  },
  {
    level: 5,
    tag: 'challenge',
    mode: 'queen',
    first: [4, 4, 'queen', '', '3,0', null, 'paint'],
    small: [3, 3, 'queen', '', '2,0', null, 'paint'],
    boards: [
      [5, 5, 'queen', '', '4,0', null, 'play'],
      [5, 5, 'queen', '', '4,0', null, 'paint'],
      [4, 6, 'queen', '', '3,0', null, 'play'],
      [6, 6, 'queen', '', '5,0', null, 'paint'],
      [6, 6, 'queen', '', '5,1', null, 'play'],
      [5, 6, 'queen', '', '4,0', null, 'paint'],
      [6, 6, 'queen', '', '5,0', null, 'play'],
      [6, 4, 'queen', '', '5,0', null, 'paint'],
    ],
  },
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

/** '줄,칸' → 칸 번호 */
const cellOf = (cols, text) => {
  const [r, c] = text.split(',').map(Number);
  return r * cols + c;
};

/** 목록에 적은 값을 판으로 */
export function boardOf([rows, cols, move, blocked, start, first, task]) {
  return {
    rows,
    cols,
    move,
    blocked: blocked ? blocked.split(' ').map((text) => cellOf(cols, text)).sort((a, b) => a - b) : [],
    start: cellOf(cols, start),
    first,
    task,
  };
}

/** 이 형식의 판을 쓸 수 있는가(할 일까지). 맞으면 null, 아니면 까닭 */
export function checkTask(board) {
  const reason = checkBoard(board);
  if (reason !== null) return reason;
  return board.task === 'play' || board.task === 'paint' ? null : 'task';
}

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
  const at = seed - 2;
  const item = small ? rung.small : at < 0 ? rung.first : rung.boards[at % rung.boards.length];
  const board = boardOf(item);
  if (checkTask(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${JSON.stringify(item)}`);
  return { level, seed, small, board, solution: solve(board) };
}

/** 다음 판 번호. 방금 한 판과 똑같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed, options = {}) {
  const now = generateBoard(level, seed, options).board;
  for (let next = seed + 1; next < seed + 40; next++) {
    if (!sameTask(generateBoard(level, next, options).board, now)) return next;
  }
  return seed + 1;
}

const sameTask = sameBoard;

/** 열린 칸의 수 */
export const cellCount = (board) => openCells(board).length;

/** 직접 만든 판의 더 작은 판에 쓰는 빈 판의 크기(큰 것이 앞에) */
const EMPTY_SIZES = [[5, 5], [4, 5], [4, 4], [3, 4], [3, 3], [2, 3]];

/**
 * 더 작은 판들(칸이 많은 것이 앞에). 같은 단계, 같은 할 일, 같은 가는 법의 판(작은 판 포함) 가운데 칸이 더 적은 판이다.
 * 직접 만든 판은 칸이 더 적은 빈 판(같은 가는 법, 같은 할 일, 왼쪽 아래 칸에서 시작, 두는 판이면 옮기기 전에 고른다)이다.
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  if (!board || checkTask(board) !== null) return [];
  const left = cellCount(board);
  let list;
  if (mode === 'made') {
    list = EMPTY_SIZES.filter(([rows, cols]) => sizeOk(rows, cols)).map(([rows, cols]) => ({ rows, cols, move: board.move, blocked: [], start: (rows - 1) * cols, first: null, task: board.task }));
  } else {
    const rung = LADDER.find((item) => item.mode === mode);
    if (!rung || !rung.boards) return [];
    list = [rung.first, ...rung.boards, rung.small]
      .map(boardOf)
      .filter((item) => item.move === board.move)
      // 할 일은 원래 판을 따른다. 원래 판이 먼저 옮길 쪽을 고르는 판이면 작은 판도 고르는 판이다.
      .map((item) => ({ ...item, task: board.task, first: board.task === 'paint' || board.first === null ? null : (item.first ?? 'teacher') }));
  }
  const out = [];
  for (const item of list) {
    if (cellCount(item) >= left || out.some((other) => sameTask(other, item))) continue;
    out.push(copyBoard(item));
  }
  return out.sort((a, b) => cellCount(b) - cellCount(a));
}

/**
 * 직접 만들기에서 선생님이 하는 말. 대본(src/content/corner.json의 make)의 열쇠와 채울 값의 목록이다.
 * 화면은 이 목록을 그대로 대본에서 채워 말한다. 테스트가 같은 함수를 여러 판에 불러 본다.
 * @returns {{ok: boolean, parts: [string, object][], colors: (string|null)[]|null, cut: number[]}}
 */
export function madeAnswer(board) {
  const reason = checkBoard(board);
  if (reason === 'cut') {
    const cut = cutCells(board);
    return { ok: false, parts: [['cut', { n: cut.length }]], colors: null, cut };
  }
  if (reason !== null) return { ok: false, parts: [['not-yet', {}]], colors: null, cut: [] };
  const result = solve(board);
  const parts = [[result.start === 'win' ? 'start-win' : 'start-lose', {}]];
  if (result.winner === 'first') parts.push(['first-moves', { n: winningMoves(board, board.start, result.colors).length }]);
  parts.push(['wins', { n: result.wins.length }]);
  if (result.moves !== null) parts.push(['steps', { n: result.moves }]);
  return { ok: true, parts, colors: result.colors, cut: [] };
}

/** 처음 칸에서 구석까지 남은 거리의 합(한 칸씩 가는 말이 옮기는 횟수) */
export const stepsLeft = (board, cell = board.start) => gapOf(board, cell).reduce((a, b) => a + b, 0);

export { LIMITS };
