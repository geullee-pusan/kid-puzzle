// 숫자 덩굴의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 모두 아래 목록에 적어 두었고, 풀이 프로그램이 판마다 따진다.
// 목록의 판은 풀이 프로그램(src/core/vine.js)으로 골랐고, 테스트가 다른 방법으로 다시 따진다.
//
// 1단계 덩굴 키우기: 아이가 먼저 둔다(한 번씩). 모두 둘 다 잘 두면 먼저 두는 사람이 이기는 판이다.
//   맨 처음 판(판 번호 1)은 가로 4칸 세로 3칸에 돌이 셋이다. 아이가 어디에 적어도 이긴다(선생님이 끝까지 잘 두어도).
// 2단계 어디로 뻗을까: 실제 판에서 나온 자리(덩굴이 이미 자라 있다). 아이 차례이고, 이기는 칸은 꼭 하나다(적을 수 있는 칸은 3~4개).
//   그 칸에 적은 뒤에도 끝까지 둔다.
// 3단계 반 바퀴 돌려 보기: 반 바퀴 돌려도 같은 판(한가운데 칸이 없거나 돌로 막힌 판). 선생님이 먼저 둔다.
//   둘 다 잘 두면 비긴다. "반 바퀴 돌린 칸 보기"가 선생님이 방금 적은 칸을 반 바퀴 돌린 칸을 짚는다.
// 4단계 두 번씩 두기: 처음 사람은 한 번, 그다음부터는 한 사람이 두 번씩 적는다. 두기 전에 먼저 둘지 고른다.
//   먼저 두는 사람이 이기는 판과 나중에 두는 사람이 이기는 판(모두 가로 3칸 세로 3칸)이 섞인다. 비기는 판은 없다.
// 5단계 큰 판: 가로 5~6칸, 세로 4~6칸. 아이가 먼저 둔다. 선생님은 끝까지 따지지 못하는 동안 몇 수 앞만 보고 둔다.
//   누가 이기는 판인지는 말하지 않는다(따지지 못했다).
// 6단계 직접 만들기: 판의 크기, 돌, 차례의 규칙을 정하면 선생님이 먼저 둘 때와 나중에 둘 때 어떻게 되는지 알려 준다.
import { PLAY_BUDGET, boardKey, checkBoard, copyBoard, halfTurnOf, moveValues, plainBoard, sameBoard, seatValues, solve } from './vine.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'play'(덩굴 키우기) | 'grow'(어디로 뻗을까) | 'mirror'(반 바퀴 돌려 보기) | 'twice'(두 번씩 두기) | 'big'(큰 판) | 'make'(직접 만들기)
 *   order  아이가 먼저 두는가: 'first' | 'second' | 'choose'(두기 전에 고른다)
 *   boards 판의 차례. 판 번호가 달라지면 차례로 돈다. first는 판 번호 1에 내는 판, small은 수준 맞추기가 "작은 판부터"라고 할 때 내는 판
 *   판은 [가로, 세로, 돌, 규칙] 또는 [가로, 세로, 돌, 규칙, 아이의 덩굴, 선생님의 덩굴]이다. 덩굴은 '칸:수'를 '.'로 이은 글이다.
 */
export const LADDER = [
  {
    level: 1,
    tag: 'basic',
    mode: 'play',
    order: 'first',
    first: [4, 3, [2, 8, 10], 'one'],
    small: [3, 3, [2, 7], 'one'],
    boards: [[3, 3, [], 'one'], [4, 3, [4, 7, 8], 'one'], [5, 3, [2, 7, 8], 'one'], [3, 3, [2, 7], 'one'], [4, 4, [4, 8, 10], 'one'], [4, 3, [1, 3, 7], 'one'], [5, 3, [4, 8, 10], 'one'], [4, 4, [6, 11], 'one'], [6, 3, [9, 11, 12], 'one']],
  },
  {
    level: 2,
    tag: 'applied',
    mode: 'grow',
    order: 'first',
    first: [4, 3, [7, 8], 'one', '0:1.1:2.2:3', '6:3.10:2.11:1'],
    small: [4, 3, [8, 10], 'one', '0:1.1:2.5:3', '3:3.7:2.11:1'],
    boards: [
      [4, 3, [8, 10], 'one', '0:1.1:2.5:3', '3:3.7:2.11:1'],
      [5, 3, [4], 'one', '0:1.1:4.5:2.6:3.7:4', '3:4.8:3.9:2.13:4.14:1'],
      [4, 4, [3, 7], 'one', '0:1.1:2.5:3.8:5.9:4', '10:3.11:2.13:5.14:4.15:1'],
      [4, 3, [7, 8], 'one', '0:1.1:2.5:3', '6:3.10:2.11:1'],
      [5, 3, [9, 11], 'one', '0:1.5:2.6:3.7:4', '3:4.8:3.13:2.14:1'],
      [4, 4, [3, 11], 'one', '0:1.1:2.5:3.6:4.9:4', '10:3.12:4.13:3.14:2.15:1'],
      [5, 3, [1, 4], 'one', '0:1.5:2.6:3.7:4', '8:3.9:2.13:4.14:1'],
      [4, 4, [12, 14], 'one', '0:1.1:2.2:3.5:3.9:4', '6:4.7:5.10:3.11:2.15:1'],
      [4, 3, [8, 10], 'one', '0:1.1:2.2:3', '6:3.7:2.11:1'],
      [5, 3, [11, 13], 'one', '0:1.5:2.6:3.7:4', '3:4.8:3.9:2.14:1'],
      [4, 4, [3, 7], 'one', '0:1.4:2.8:3.9:4.13:5', '2:5.6:4.10:3.11:2.15:1'],
    ],
  },
  {
    level: 3,
    tag: 'applied',
    mode: 'mirror',
    order: 'second',
    first: [4, 3, [], 'one'],
    small: [3, 3, [4], 'one'],
    boards: [[4, 4, [5, 10], 'one'], [3, 3, [4], 'one'], [5, 3, [7], 'one'], [4, 3, [5, 6], 'one'], [4, 4, [], 'one'], [4, 3, [2, 9], 'one'], [5, 3, [4, 7, 10], 'one'], [4, 4, [6, 9], 'one'], [4, 3, [], 'one'], [4, 4, [3, 12], 'one']],
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'twice',
    order: 'choose',
    first: [3, 3, [], 'two'],
    small: [3, 3, [2], 'two'],
    boards: [[4, 3, [1, 3], 'two'], [3, 3, [2, 6], 'two'], [5, 3, [3], 'two'], [3, 3, [4, 6], 'two'], [4, 4, [3, 6], 'two'], [3, 3, [2], 'two'], [5, 3, [4, 5], 'two'], [3, 3, [6], 'two'], [4, 3, [7, 8], 'two'], [3, 3, [], 'two']],
  },
  {
    level: 5,
    tag: 'challenge',
    mode: 'big',
    order: 'first',
    first: [5, 4, [], 'one'],
    small: [4, 4, [6, 11], 'one'],
    boards: [[5, 5, [], 'one'], [6, 4, [9, 14], 'one'], [5, 5, [6, 18], 'one'], [6, 5, [], 'one'], [5, 5, [12], 'one'], [6, 6, [], 'one'], [6, 4, [], 'one'], [6, 6, [14, 21], 'one'], [6, 5, [8, 21], 'one']],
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

/** 덩굴의 글('칸:수'를 '.'로 이은 것) → [[칸, 수], …] */
export function vineOf(text) {
  return text
    .split('.')
    .map((part) => part.split(':').map(Number))
    .sort((a, b) => a[0] - b[0]);
}

/** 덩굴 → 글 */
export const vineText = (list) => list.map(([cell, value]) => `${cell}:${value}`).join('.');

/** 목록에 적은 값을 판으로 */
export function boardOf([w, h, stones, rule, kid = null, teacher = null]) {
  const board = plainBoard(w, h, { rule, stones });
  if (kid !== null) board.kid = vineOf(kid);
  if (teacher !== null) board.teacher = vineOf(teacher);
  return board;
}

/** 판의 풀이를 적어 둔다(같은 판을 여러 번 따지지 않게) */
const solutionMemo = new Map();

/**
 * 판의 풀이: { possible: true, seats: { first, second }(아이가 먼저 둘 때와 나중에 둘 때 둘 다 잘 두면 아이 쪽에서 본 값 1, 0, -1. 모르면 null),
 *   moves(아이의 첫 수의 수), keeps(아이가 먼저 둘 때 그 값을 지키는 첫 수의 수), move(그 가운데 하나), complete(둘 다 다 따졌는가) }
 * budget만큼 따진다. 다 따지지 못한 쪽은 null이다(누가 이기는지 말하지 않는다).
 */
export function solutionOf(board, { budget = PLAY_BUDGET } = {}) {
  const key = `${budget}|${boardKey(board)}`;
  if (solutionMemo.has(key)) return solutionMemo.get(key);
  const kidFirst = solve(board, 'kid', { budget });
  // 먼저 둘 때를 다 따지지 못했으면 나중에 둘 때도 따지지 않는다(큰 판에서 판을 여는 시간을 줄인다)
  const kidSecond = kidFirst.complete ? solve(board, 'teacher', { budget }) : { value: null, complete: false };
  const out = {
    possible: true,
    seats: { first: kidFirst.value, second: kidSecond.value },
    moves: kidFirst.moves,
    keeps: kidFirst.keeps,
    move: kidFirst.move,
    complete: kidFirst.complete && kidSecond.complete,
  };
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
      return solutionOf(board);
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

/** 직접 만든 판(만들던 판을 그대로 쓴다) */
export const madeBoard = (draft) => copyBoard(draft);

// ---- 더 작은 판: 틀의 "더 작은 판으로"가 이 목록을 차례로 낸다(src/core/smaller.js) ----

/** 게임 판의 작은 판으로 쓸 판들(작은 것부터). 꼴(누가 이기는가)은 여기에 적지 않고 풀이 프로그램이 따진다 */
export const SMALL_GAMES = [
  [3, 2, [], 'one'],
  [3, 3, [2, 7], 'one'],
  [3, 3, [4], 'one'],
  [3, 3, [], 'one'],
  [4, 3, [2, 8, 10], 'one'],
  [4, 3, [5, 6], 'one'],
  [4, 3, [], 'one'],
  [4, 3, [5, 10], 'one'],
  [3, 3, [2, 6], 'two'],
  [3, 3, [2], 'two'],
  [3, 3, [], 'two'],
  [4, 3, [1, 3, 7], 'two'],
  [4, 3, [4, 7, 8], 'two'],
  [4, 3, [7, 8], 'two'],
  [4, 3, [1, 3], 'two'],
  [4, 3, [], 'two'],
  [5, 3, [3], 'two'],
];

/** 빈칸의 수 */
const emptyOf = (board) => board.w * board.h - board.stones.length - board.kid.length - board.teacher.length;

/** 2단계(어디로 뻗을까)의 판: 아이 차례에 이기는 칸이 꼭 하나인가 */
function oneWinner(board) {
  const values = moveValues(board, 'kid', [], { budget: PLAY_BUDGET });
  return values !== null && values.length >= 2 && values.filter((item) => item.value === 1).length === 1;
}

/**
 * 원래 판보다 작은 판들(빈칸이 더 적다). 차례의 규칙은 같다.
 *   덩굴 키우기와 큰 판: 아이가 먼저 두어 둘 다 잘 두면 아이가 이기는 판
 *   어디로 뻗을까: 이기는 칸이 꼭 하나인 더 작은 자리(사다리의 자리 가운데서)
 *   반 바퀴 돌려 보기: 반 바퀴 돌려도 같고 한가운데 칸이 열려 있지 않은 판
 *   두 번씩 두기와 직접 만든 판: 먼저 둘 때와 나중에 둘 때의 값이 원래 판과 같은 판(원래 판을 다 따지지 못했으면 없다)
 * 더 줄일 수 없으면 빈 목록이다.
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  const empty = emptyOf(board);
  const smaller = (small) => emptyOf(small) < empty && small.rule === board.rule && !sameBoard(small, board);
  if (mode === 'grow') {
    const seen = new Set();
    return [...LADDER[1].boards, LADDER[1].first, LADDER[1].small]
      .map(boardOf)
      .filter((small) => {
        const key = boardKey(small);
        if (seen.has(key)) return false;
        seen.add(key);
        return smaller(small) && oneWinner(small);
      })
      .sort((a, b) => emptyOf(a) - emptyOf(b));
  }
  const games = SMALL_GAMES.map(boardOf).filter(smaller);
  if (mode === 'mirror') return games.filter((small) => halfTurnOf(small).same && !halfTurnOf(small).openCenter);
  if (mode === 'play' || mode === 'big') return games.filter((small) => solve(small, 'kid').value === 1);
  const seats = seatValues(board, { budget: PLAY_BUDGET });
  if (seats.first === null || seats.second === null) return [];
  return games.filter((small) => {
    const values = seatValues(small);
    return values.first === seats.first && values.second === seats.second;
  });
}
