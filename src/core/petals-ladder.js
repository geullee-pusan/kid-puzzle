// 꽃잎 뜯기의 사다리(단계)와 판 내기, 더 작은 판, 직접 만들기에서 선생님이 하는 말. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 모두 아래 목록에 적어 두었고, 풀이 프로그램이 판마다 따진다.
// 목록의 판이 단계의 조건(누가 이기는지, 똑같은 두 줄인지 등)에 맞는지는 테스트가 다른 방법으로 다시 따진다.
import { LIMITS, checkBoard, copyBoard, lengthsOf, normalTake, sameBoard, sizeOk, solve, startPresent, twinRows } from './petals.js';

/**
 * 줄 길이들로 꽃을 만든다: 맨 위(0번) 자리를 비우고, 줄마다 꽃잎을 붙여 놓은 뒤 빈 자리 하나를 둔다.
 * 예: [3, 5] → 꽃잎 자리 10개, 빈 자리 0번과 4번(줄은 1~3번, 5~9번).
 */
export function splitRing(rows, first = null) {
  const gone = [];
  let at = 0;
  for (const length of rows) {
    gone.push(at);
    at += length + 1;
  }
  return { shape: 'ring', n: at, gone, first };
}

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'flower'(작은 꽃) | 'copy'(똑같은 두 줄) | 'circle'(둥근 꽃) | 'line'(한 줄로 붙은 꽃잎) | 'uneven'(길이가 다른 줄) | 'make'(직접 만들기)
 *   teacher  'simple'(쉬운 선생님: 남은 꽃잎이 넉 장 이하일 때만 잘 둔다) | 'good'(잘 두는 선생님)
 *   boards   판의 차례. 판 번호가 달라지면 차례로 돈다. first는 판 번호 1에 내는 판, small은 수준 맞추기가 "작은 판부터"라고 할 때 내는 판
 *
 * 1단계 작은 꽃: 꽃잎 4~7장의 꽃을 쉬운 선생님과 뜯는다. 먼저 뜯는 쪽은 판이 정한다. 맨 처음 판은 떨어진 꽃잎 석 장이라
 *   한 번에 한 장씩만 뜯을 수 있고, 먼저 뜯는 아이가 어떻게 해도 마지막 꽃잎을 뜯는다.
 * 2단계 똑같은 두 줄: 빈 자리 둘로 나뉜 똑같은 두 줄(꽃 또는 줄기). 선생님이 먼저 뜯고, 잘 두는 선생님이다.
 *   선생님이 한 줄에서 뜯은 만큼 다른 줄에서 똑같이 뜯으면 늘 아이가 마지막 꽃잎을 뜯는다.
 * 3단계 둥근 꽃: 한 장도 뜯기지 않은 꽃. 뜯기 전에 먼저 뜯을지 고른다. 늘 나중에 뜯는 쪽이 이긴다(꽃잎 3장 이상).
 * 4단계 한 줄로 붙은 꽃잎: 줄기에 한 줄로 붙은 꽃잎. 뜯기 전에 고른다. 늘 먼저 뜯는 쪽이 이긴다(가운데 한 장이나 두 장을 뜯고 따라 한다).
 * 5단계 길이가 다른 줄: 빈 자리로 나뉜 길이가 다른 줄들. 뜯기 전에 고른다. 먼저 뜯는 쪽이 이기는 판과 나중 쪽이 이기는 판이 섞여 있다.
 * 6단계 직접 만들기: 꽃이나 줄기, 꽃잎 자리의 수, 빈 자리를 정하면 선생님이 둘 다 잘 두면 누가 이기는지와 이기는 첫 수 하나를 말한다.
 */
export const LADDER = [
  {
    level: 1,
    tag: 'basic',
    mode: 'flower',
    teacher: 'simple',
    first: { shape: 'ring', n: 6, gone: [1, 3, 5], first: 'kid' },
    small: { shape: 'ring', n: 4, gone: [], first: 'teacher' },
    boards: [
      { shape: 'ring', n: 5, gone: [], first: 'teacher' },
      { shape: 'ring', n: 6, gone: [], first: 'kid' },
      { shape: 'ring', n: 7, gone: [], first: 'teacher' },
      { shape: 'ring', n: 6, gone: [], first: 'teacher' },
      { shape: 'ring', n: 5, gone: [], first: 'kid' },
      { shape: 'ring', n: 7, gone: [], first: 'kid' },
    ],
  },
  {
    level: 2,
    tag: 'basic',
    mode: 'copy',
    teacher: 'good',
    first: splitRing([2, 2], 'teacher'),
    small: splitRing([1, 1], 'teacher'),
    boards: [
      splitRing([3, 3], 'teacher'),
      { shape: 'line', n: 7, gone: [3], first: 'teacher' },
      splitRing([4, 4], 'teacher'),
      splitRing([2, 2], 'teacher'),
      splitRing([5, 5], 'teacher'),
      { shape: 'line', n: 9, gone: [4], first: 'teacher' },
      splitRing([6, 6], 'teacher'),
    ],
  },
  {
    level: 3,
    tag: 'applied',
    mode: 'circle',
    teacher: 'good',
    first: { shape: 'ring', n: 6, gone: [], first: null },
    small: { shape: 'ring', n: 4, gone: [], first: null },
    boards: [7, 8, 10, 9, 12, 11, 14, 16].map((n) => ({ shape: 'ring', n, gone: [], first: null })),
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'line',
    teacher: 'good',
    first: { shape: 'line', n: 5, gone: [], first: null },
    small: { shape: 'line', n: 3, gone: [], first: null },
    boards: [6, 8, 7, 9].map((n) => ({ shape: 'line', n, gone: [], first: null })),
  },
  {
    level: 5,
    tag: 'challenge',
    mode: 'uneven',
    teacher: 'good',
    first: splitRing([2, 3]),
    small: splitRing([1, 2]),
    boards: [[1, 4], [3, 5], [3, 6], [2, 4], [1, 2, 3], [4, 6], [2, 7], [1, 3]].map((rows) => splitRing(rows)),
  },
  { level: 6, tag: 'challenge', mode: 'make', teacher: 'good' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 이 단계(직접 만든 판은 MAKE_LEVEL)의 선생님이 쉬운 선생님인가 */
export const simpleTeacher = (level) => LADDER.some((rung) => rung.level === level && rung.teacher === 'simple');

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
  const board = copyBoard(item);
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

/** 처음 꽃잎의 수 */
export const petalCount = (board) => board.n - board.gone.length;

/** 직접 만든 판의 더 작은 판에 쓰는 빈 판의 자리 수(큰 것이 앞에) */
const EMPTY_SIZES = { ring: [12, 10, 8, 7, 6, 5, 4, 3], line: [8, 7, 6, 5, 4, 3, 2] };

/**
 * 더 작은 판들(꽃잎이 많은 것이 앞에). 같은 단계, 같은 꼴(꽃, 줄기)의 판(작은 판 포함) 가운데 꽃잎이 더 적은 판이다.
 * 직접 만든 판은 꽃잎이 더 적은 빈 자리 없는 판(같은 꼴, 뜯기 전에 고른다)이다.
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  if (!board || checkBoard(board) !== null) return [];
  const left = petalCount(board);
  let list;
  if (mode === 'made') {
    list = EMPTY_SIZES[board.shape].filter((n) => sizeOk(board.shape, n)).map((n) => ({ shape: board.shape, n, gone: [], first: null }));
  } else {
    const rung = LADDER.find((item) => item.mode === mode);
    if (!rung || !rung.boards) return [];
    list = [rung.first, ...rung.boards, rung.small]
      .filter((item) => item.shape === board.shape)
      // 원래 판이 먼저 뜯을 쪽을 고르는 판이면 작은 판도 고르는 판이다.
      .map((item) => ({ ...copyBoard(item), first: board.first === null ? null : (item.first ?? 'teacher') }));
  }
  const out = [];
  for (const item of list) {
    if (petalCount(item) >= left || out.some((other) => sameBoard(other, item))) continue;
    out.push(copyBoard(item));
  }
  return out.sort((a, b) => petalCount(b) - petalCount(a));
}

/**
 * 먼저 뜯는 쪽이 이기는 첫 수 가운데 하나. 뜯고 나서 똑같은 두 줄이 남는 수가 있으면 그것을, 없으면 자리 번호가 가장 작은 수를 고른다.
 * 나중 쪽이 이기는 판이면 null.
 */
export function oneWinningMove(board, result = solve(board)) {
  if (result.wins.length === 0) return null;
  const present = startPresent(board);
  const twin = result.wins.find((take) => twinRows(board, present.filter((at) => !take.includes(at))));
  return normalTake(board, twin ?? result.wins[0]);
}

/**
 * 직접 만들기에서 선생님이 하는 말. 대본(src/content/petals.json의 make)의 열쇠와 채울 값의 목록이다.
 * 화면은 이 목록을 그대로 대본에서 채워 말한다. 테스트가 같은 함수를 여러 판에 불러 본다.
 * @returns {{ok: boolean, parts: [string, object][], move: number[]|null, winner: 'first'|'second'|null}}
 *   move  선생님이 그림에 표시할 이기는 첫 수(먼저 뜯는 쪽이 이기는 판에만)
 */
export function madeAnswer(board) {
  const reason = checkBoard(board);
  if (reason === 'empty') return { ok: false, parts: [['empty', {}]], move: null, winner: null };
  if (reason !== null) return { ok: false, parts: [['not-yet', {}]], move: null, winner: null };
  const result = solve(board);
  const parts = [['count', { n: result.count, k: result.closed ? 0 : result.rows.length }]];
  if (result.closed) parts[0] = ['count-ring', { n: result.count }];
  if (result.winner === 'second') {
    parts.push(['second-wins', {}]);
    if (!result.closed && result.rows.length === 2 && result.rows[0] === result.rows[1]) parts.push(['twin-now', { n: result.rows[0] }]);
    return { ok: true, parts, move: null, winner: 'second' };
  }
  const move = oneWinningMove(board, result);
  const after = lengthsOf(board, startPresent(board).filter((at) => !move.includes(at)));
  // 이기는 첫 수가 하나뿐이면 "그 가운데 하나"라고 하지 않는다.
  const only = result.wins.length === 1;
  parts.push(only ? ['first-only', {}] : ['first-wins', { n: result.wins.length }]);
  parts.push([`${only ? 'only' : 'move'}-${move.length === 1 ? 'one' : 'two'}`, {}]);
  if (after.length === 0) parts.push(['after-none', {}]);
  else if (after.length === 2 && after[0] === after[1]) parts.push(['after-twin', { n: after[0] }]);
  else parts.push(['after-rows', { n: after.length }]);
  return { ok: true, parts, move, winner: 'first' };
}

export { LIMITS };
