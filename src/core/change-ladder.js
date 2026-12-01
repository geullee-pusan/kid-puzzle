// 거스름돈의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 단계마다 정해 둔 차례로 돈다.
// 풀이 프로그램으로 푼 판만 내보낸다: 게임 판은 아이가 잘 내면 이기는 자리이고(고르는 판은 잘 고르면), 혼자 하는 판은 많아야 몇 번 낼 수 있는지가 붙어 있다.
import { ALL_KINDS, BARE_KINDS, checkBoard, copyBoard, lastOf, solve, sorted, sumOf } from './change.js';

/**
 * 사다리.
 *   tag     'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode    'game'(선생님과 번갈아 내기, 먼저 낼 쪽을 판이 정한다) | 'solo'(혼자 하는 판) | 'side'(먼저 낼지 고르는 판) | 'bare'(1원이 없는 가게) | 'long'(큰 지갑) | 'make'(직접 만들기)
 *   hint    힌트와 처음 화면의 물음을 고르는 이름
 *   boards  판의 차례([가게의 가지, 내 지갑, 선생님 지갑, 먼저 내는 쪽]). 판 번호가 달라지면 차례로 돈다
 *   small   수준 맞추기가 "작은 판부터"라고 할 때 내는 판
 *
 * 1단계 선생님과 내기(기본): 동전 한두 닢씩. 아이가 잘 내면 이기고, 한 번은 덜 받아도 이길 만큼 넉넉하다(아이가 먼저면 앞으로 낼 수 있는 횟수가 둘 이상 많고, 나중이면 하나 이상).
 * 2단계 한 닢으로 몇 번 버틸까?(기본): 혼자 한다. 동전 한 닢으로 지갑이 빌 때까지 몇 번 낼 수 있는지 해 본다. 가장 오래 버티면 끝난다.
 *   1원이 있는 가게라서 많아야 낼 수 있는 횟수가 동전의 금액과 같다(풀이 프로그램과 테스트가 확인한다).
 * 3단계 먼저 낼까, 나중에 낼까?(응용): 내기 전에 고른다. 두 지갑이 앞으로 낼 수 있는 횟수가 같은 판(나중에 내야 이긴다)과
 *   내 쪽이 많은 판(어느 쪽을 골라도 이긴다). 동전의 모양은 달라도 금액이 같은 판이 많다.
 * 4단계 1원이 없는 가게(응용): 2원, 5원, 10원만 있다. 금액을 견주면 아이가 지거나 비길 것 같은데, 낼 수 있는 횟수로는 아이가 이기는 판이다. 실수할 틈이 없다.
 * 5단계 큰 지갑(도전): 동전 서너 닢씩, 가게도 여러 가지다. 아이가 잘 내면 이기지만 실수할 틈이 없다.
 * 6단계 직접 만들기: 가게의 동전, 두 지갑, 먼저 낼 사람을 정하면 둘 다 잘 내면 누가 이기는지와 모두 몇 번 내면 끝나는지 알려 준다.
 */
const A = ALL_KINDS;
const B = BARE_KINDS;
export const LADDER = [
  {
    level: 1,
    tag: 'basic',
    mode: 'game',
    hint: 'game',
    small: [A, [2, 1], [1], 'kid'],
    boards: [
      [A, [5, 1], [2, 2], 'kid'],
      [A, [5], [2, 2], 'teacher'],
      [A, [5, 2], [5], 'kid'],
      [A, [2, 2, 1], [2, 1], 'teacher'],
      [A, [10], [5, 2], 'kid'],
      [A, [5, 2, 1], [5, 1], 'teacher'],
    ],
  },
  {
    level: 2,
    tag: 'basic',
    mode: 'solo',
    hint: 'solo',
    small: [A, [2], [], 'kid'],
    boards: [
      [A, [5], [], 'kid'],
      [A, [10], [], 'kid'],
      [[1, 5, 10], [10], [], 'kid'],
      [[1, 5], [5], [], 'kid'],
    ],
  },
  {
    level: 3,
    tag: 'applied',
    mode: 'side',
    hint: 'side',
    small: [A, [2], [1, 1], null],
    boards: [
      [A, [5, 5], [10], null],
      [A, [10, 1], [5, 5], null],
      [A, [2, 2, 2], [5, 1], null],
      [A, [10], [5, 2, 2, 1], null],
      [A, [5, 2, 2], [2, 2, 2, 2], null],
      [A, [5, 2, 1], [2, 2, 2, 2], null],
      [A, [2, 2, 2, 1], [5, 2], null],
      [A, [5, 1, 1, 1], [5, 2, 1], null],
    ],
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'bare',
    hint: 'bare',
    small: [B, [5], [2, 2, 2], 'teacher'],
    boards: [
      [B, [5], [2, 2, 2], 'teacher'],
      [B, [5, 5], [2, 2, 2, 2, 2], 'kid'],
      [B, [10], [5, 2, 2, 2], 'teacher'],
      [B, [5, 2], [2, 2, 2, 2], 'teacher'],
      [B, [10, 2], [2, 2, 2, 2, 2, 2], 'kid'],
      [B, [5, 2, 2], [2, 2, 2, 2, 2], 'teacher'],
    ],
  },
  {
    level: 5,
    tag: 'challenge',
    mode: 'long',
    hint: 'long',
    small: [A, [5, 2], [5, 1], 'teacher'],
    boards: [
      [A, [10, 5, 1], [10, 2, 2, 2], 'teacher'],
      [B, [10, 10], [10, 5, 2, 2], 'kid'],
      [A, [10, 2], [5, 5, 1], 'kid'],
      [B, [10, 5], [5, 5, 5], 'teacher'],
      [[1, 5, 10], [10, 1, 1], [5, 5, 1, 1], 'teacher'],
      [B, [10, 5, 2], [10, 2, 2, 2, 2], 'teacher'],
    ],
  },
  { level: 6, tag: 'challenge', mode: 'make', hint: 'made' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 차례에 적은 값을 판으로 */
export const boardOf = ([kinds, kid, teacher, first]) => ({ kinds: [...kinds], kid: [...kid], teacher: [...teacher], first, solo: teacher.length === 0 });

/** 판의 풀이 */
export const solutionOf = (board) => solve(board);

function entryOf(rung, seed, small) {
  if (small) return rung.small;
  const count = rung.boards.length;
  const at = seed - 1;
  return rung.boards[((at % count) + count) % count];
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
  const board = boardOf(entryOf(rung, seed, small));
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${JSON.stringify(board)}`);
  return { level, seed, small, board, solution: solutionOf(board) };
}

/** 다음 판 번호: 방금 한 판과 똑같은 판이 나오는 번호를 건너뛴다 */
export function nextSeed(level, seed, options = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make' || options.small) return seed + 1;
  const now = JSON.stringify(generateBoard(level, seed, options).board);
  for (let next = seed + 1; next < seed + 40; next++) {
    if (JSON.stringify(generateBoard(level, next, options).board) !== now) return next;
  }
  return seed + 1;
}

/** 판의 모양(판 고르기와 기록에 쓴다): 'solo' | 'choose' | 'kid'(아이가 먼저) | 'teacher'(선생님이 먼저) */
export const kindOf = (board) => (board.solo ? 'solo' : board.first === null ? 'choose' : board.first);

// ---- 더 작은 판: 틀의 "더 작은 판으로"가 이 목록을 차례로 낸다(src/core/smaller.js) ----

/** 아이 자리에서 본 끝의 모양: 정해진 쪽이 먼저 내면 그 끝, 고르는 판이면 두 끝 */
function seatsOf(board) {
  const solved = solve(board);
  return board.first === null ? `${solved.kid}/${solved.teacher}` : solved.value;
}

/** 동전 하나를 빼거나 더 작은 동전 하나로 바꾼 지갑들(큰 것부터 늘어놓는다. 같은 동전을 고치면 같은 지갑이라 한 번만) */
function fewer(purse, kinds) {
  const list = [];
  for (const coin of new Set(purse)) {
    const at = purse.indexOf(coin);
    const rest = [...purse.slice(0, at), ...purse.slice(at + 1)];
    list.push(rest);
    for (const kind of kinds) if (kind < coin) list.push(sorted([...rest, kind]));
  }
  return list;
}

/** 지갑 둘이 앞으로 낼 수 있는 횟수의 합(판의 크기) */
const sizeOf = (board) => lastOf(board.kid, board.kinds) + lastOf(board.teacher, board.kinds);

/**
 * 원래 판보다 작은 판들(많아야 셋).
 *   혼자 하는 판: 같은 가게에서 더 작은 동전 한 닢(한 번에 끝나는 동전은 빼고). 큰 것부터
 *   게임: 같은 가게, 같은 먼저 내는 쪽에서 내 지갑이나 선생님 지갑(또는 둘 다)의 동전 하나를 빼거나 더 작은 동전 하나로 바꾼 판.
 *         아이 자리에서 본 끝이 원래 판과 같은 판만 두고, 큰 판부터(앞으로 낼 수 있는 횟수의 합이 큰 것부터)
 */
export function smallBoards(board) {
  if (checkBoard(board) !== null) return [];
  if (board.solo) {
    const coin = board.kid[0];
    return board.kinds
      .filter((kind) => kind < coin && lastOf([kind], board.kinds) >= 2)
      .sort((a, b) => b - a)
      .map((kind) => ({ ...copyBoard(board), kid: [kind] }))
      .slice(0, 3);
  }
  const want = seatsOf(board);
  const seen = new Set();
  const list = [];
  const kids = [board.kid, ...fewer(board.kid, board.kinds)];
  const teachers = [board.teacher, ...fewer(board.teacher, board.kinds)];
  for (const kid of kids) {
    for (const teacher of teachers) {
      if (kid === board.kid && teacher === board.teacher) continue;
      const small = { ...copyBoard(board), kid: [...kid], teacher: [...teacher] };
      if (checkBoard(small) !== null) continue;
      const key = JSON.stringify(small);
      if (seen.has(key) || seatsOf(small) !== want) continue;
      seen.add(key);
      list.push(small);
    }
  }
  list.sort((a, b) => sizeOf(b) - sizeOf(a) || sumOf(b.kid) + sumOf(b.teacher) - (sumOf(a.kid) + sumOf(a.teacher)) || JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return list.slice(0, 3);
}
