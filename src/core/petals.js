// 꽃잎 뜯기: 판의 규칙과 풀이 프로그램. 순수 함수만 둔다.
//
// 판(board)은 { shape, n, gone, first }다.
//   shape  꽃잎이 놓인 꼴. 'ring'(꽃: 꽃잎이 동그랗게 둘러 붙어 있다) | 'line'(줄기: 꽃잎이 한 줄로 붙어 있다)
//   n      꽃잎 자리의 수. 자리 번호는 0부터 n − 1까지다. 꽃은 맨 위 자리가 0이고 시계 방향으로 센다. 줄기는 왼쪽부터 센다
//   gone   처음부터 비어 있는 자리(작은 것부터)
//   first  먼저 뜯는 쪽('kid' | 'teacher'). 뜯기 전에 아이가 고르는 판은 null이다
//
// 게임의 규칙
//   - 두 사람이 번갈아 꽃잎을 뜯는다. 한 번에 한 장, 또는 서로 붙어 있는 두 장을 뜯는다.
//   - 붙어 있다: 바로 옆 자리이고 둘 다 남아 있다. 꽃에서는 맨 끝 자리(n − 1)와 0번 자리도 바로 옆이다.
//     사이의 꽃잎이 뜯겨 빈 자리가 생기면 그 양쪽 꽃잎은 붙어 있지 않다(빈 자리를 건너 두 장을 뜯을 수 없다).
//   - 마지막 꽃잎을 뜯는 사람이 이긴다(누가 이길까의 다른 게임처럼 마지막 수를 둔 쪽이 이긴다).
//
// 남은 꽃잎은 "줄"로 나뉜다. 줄은 서로 붙어 이어진 꽃잎들이다. 꽃이 한 장도 뜯기지 않았으면 끝이 없는 한 바퀴(고리)다.
// 꽃잎을 뜯으면 줄 하나가 짧아지거나 둘로 갈라진다. 고리는 처음 뜯을 때 한 줄이 된다.
//
// 풀이 프로그램: 줄 하나의 값(그런디 수)을 짧은 줄부터 차례로 구하고, 남은 줄들의 값을 배타적 논리합으로 모은다.
//   값이 0인 모습에서 차례가 온 쪽은 상대가 잘 두면 진다. 고리의 값은 한 장 뜯은 줄과 두 장 뜯은 줄의 값으로 구한다.
// 테스트는 다른 방법(남은 자리의 모습마다 끝까지 두어 보는 탐색)으로 다시 구해 견준다.
import { latestById } from './level.js';
import { createRng, randInt, seedFrom } from './rng.js';

export const SIDES = ['kid', 'teacher'];
export const SHAPES = ['ring', 'line'];

/** 꽃잎 자리의 수(꽃은 3~16자리, 줄기는 2~9자리. 줄기가 길면 1180×820 화면에서 꽃잎이 44픽셀보다 좁아진다) */
export const LIMITS = { ring: { min: 3, max: 16 }, line: { min: 2, max: 9 } };

const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export const otherSide = (side) => (side === 'kid' ? 'teacher' : 'kid');

/** 이 꼴과 자리 수를 쓸 수 있는가 */
export const sizeOk = (shape, n) => SHAPES.includes(shape) && whole(n, LIMITS[shape].min, LIMITS[shape].max);

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭('shape' | 'size' | 'gone' | 'empty' | 'first') */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'shape';
  if (!SHAPES.includes(board.shape)) return 'shape';
  if (!sizeOk(board.shape, board.n)) return 'size';
  const { gone } = board;
  if (!Array.isArray(gone) || !gone.every((at, i) => whole(at, 0, board.n - 1) && (i === 0 || gone[i - 1] < at))) return 'gone';
  if (gone.length >= board.n) return 'empty';
  if (!(board.first === null || board.first === undefined || SIDES.includes(board.first))) return 'first';
  return null;
}

export const copyBoard = (board) => ({ shape: board.shape, n: board.n, gone: [...board.gone], first: board.first ?? null });

/** 판을 글자로 적는다(같은 판인지 견주는 데 쓴다) */
export const boardKey = (board) => `${board.shape}:${board.n}:${board.gone.join('.')}:${board.first ?? 'choose'}`;

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 처음에 남아 있는 자리들 */
export function startPresent(board) {
  const gone = new Set(board.gone);
  const out = [];
  for (let at = 0; at < board.n; at++) if (!gone.has(at)) out.push(at);
  return out;
}

/** 두 자리가 바로 옆인가(꽃은 맨 끝과 0번도 옆이다). 남아 있는지는 따로 본다 */
export function besideOf(board, a, b) {
  if (a === b) return false;
  if (Math.abs(a - b) === 1) return true;
  return board.shape === 'ring' && Math.min(a, b) === 0 && Math.max(a, b) === board.n - 1;
}

/**
 * 남은 꽃잎을 줄로 나눈다. 줄마다 꽃잎 자리를 이어진 차례로 적는다.
 * 한 장도 뜯기지 않은 꽃은 고리 하나다({ closed: true }).
 * @param {object} board
 * @param {number[]} present 남은 자리들
 * @returns {{closed: boolean, rows: number[][]}}
 */
export function rowsOf(board, present) {
  const left = new Set(present);
  const { n } = board;
  if (board.shape === 'ring' && left.size === n) return { closed: true, rows: [Array.from({ length: n }, (_, at) => at)] };
  const rows = [];
  if (board.shape === 'line') {
    let run = [];
    for (let at = 0; at < n; at++) {
      if (left.has(at)) run.push(at);
      else if (run.length > 0) {
        rows.push(run);
        run = [];
      }
    }
    if (run.length > 0) rows.push(run);
    return { closed: false, rows };
  }
  // 꽃: 빈 자리 하나에서 시작해 시계 방향으로 한 바퀴 돈다
  let start = 0;
  while (left.has(start)) start += 1;
  let run = [];
  for (let step = 1; step <= n; step++) {
    const at = (start + step) % n;
    if (left.has(at)) run.push(at);
    else if (run.length > 0) {
      rows.push(run);
      run = [];
    }
  }
  if (run.length > 0) rows.push(run);
  // 맨 위(0번 자리)에 가까운 줄이 앞에 오도록 줄의 첫 자리로 줄 세운다
  rows.sort((a, b) => a[0] - b[0]);
  return { closed: false, rows };
}

/** 남은 줄의 길이들(줄의 차례대로). 고리면 [n]이다 */
export const lengthsOf = (board, present) => rowsOf(board, present).rows.map((row) => row.length);

// ---- 풀이 프로그램 ----

const KAYLES = [0];

/** 줄 하나(꽃잎 k장이 한 줄로 붙어 있다)의 값. 짧은 줄부터 차례로 구해 적어 둔다 */
export function rowValue(k) {
  for (let len = KAYLES.length; len <= k; len++) {
    const seen = new Set();
    // 한 장 뜯기: 왼쪽에 a장, 오른쪽에 len − 1 − a장이 남는다. 두 장 뜯기: len − 2 − a장
    for (let a = 0; a <= len - 1; a++) seen.add(KAYLES[a] ^ KAYLES[len - 1 - a]);
    for (let a = 0; a <= len - 2; a++) seen.add(KAYLES[a] ^ KAYLES[len - 2 - a]);
    let mex = 0;
    while (seen.has(mex)) mex += 1;
    KAYLES.push(mex);
  }
  return KAYLES[k];
}

/** 고리(꽃잎 n장이 동그랗게 붙어 있다)의 값: 한 장 뜯으면 n − 1장, 두 장 뜯으면 n − 2장의 줄이 된다 */
export function ringValue(n) {
  const seen = new Set([rowValue(n - 1)]);
  if (n >= 2) seen.add(rowValue(n - 2));
  let mex = 0;
  while (seen.has(mex)) mex += 1;
  return mex;
}

/** 남은 꽃잎의 값. 0이면 차례가 온 쪽은 상대가 잘 두면 진다 */
export function valueOf(board, present) {
  const { closed, rows } = rowsOf(board, present);
  if (closed) return ringValue(board.n);
  return rows.reduce((acc, row) => acc ^ rowValue(row.length), 0);
}

/** 남은 자리에서 뜯을 수 있는 수들(한 장, 붙어 있는 두 장). 두 장은 [앞 자리, 시계 방향으로 다음 자리]로 적는다 */
export function movesOf(board, present) {
  const left = new Set(present);
  const out = [];
  for (const at of [...present].sort((a, b) => a - b)) {
    out.push([at]);
    const next = board.shape === 'ring' ? (at + 1) % board.n : at + 1;
    if (next !== at && left.has(next) && besideOf(board, at, next) && !(board.shape === 'ring' && board.n < 3)) out.push([at, next]);
  }
  return out;
}

/** 뜯는 수가 그 모습에서 할 수 있는 수인가 */
export function moveOk(board, present, take) {
  if (!Array.isArray(take) || take.length < 1 || take.length > 2) return false;
  const left = new Set(present);
  if (!take.every((at) => Number.isInteger(at) && left.has(at))) return false;
  if (take.length === 2 && !besideOf(board, take[0], take[1])) return false;
  return true;
}

/** 두 장을 [앞 자리, 다음 자리]의 차례로 맞춘다 */
export function normalTake(board, take) {
  if (take.length < 2) return [...take];
  const [a, b] = take;
  if (board.shape === 'ring' && Math.min(a, b) === 0 && Math.max(a, b) === board.n - 1 && board.n > 2) return [board.n - 1, 0];
  return [Math.min(a, b), Math.max(a, b)];
}

const without = (present, take) => present.filter((at) => !take.includes(at));

/** 지금 모습에서 상대를 지게 하는 수들(뜯은 뒤의 값이 0인 수) */
export function winningMoves(board, present) {
  return movesOf(board, present).filter((take) => valueOf(board, without(present, take)) === 0);
}

/**
 * 판을 푼다.
 * @returns {{possible: true, value: number, winner: 'first'|'second', wins: number[][], rows: number[], closed: boolean, count: number}}
 *   value  처음 모습의 값. winner 둘 다 잘 두면 이기는 쪽(먼저 뜯는 쪽 'first' | 나중 'second')
 *   wins   먼저 뜯는 쪽이 이기는 첫 수들(나중 쪽이 이기는 판이면 빈 목록). rows 처음 줄의 길이들. count 처음 꽃잎의 수
 */
export function solve(board) {
  const present = startPresent(board);
  const value = valueOf(board, present);
  const { closed, rows } = rowsOf(board, present);
  return { possible: true, value, winner: value === 0 ? 'second' : 'first', wins: winningMoves(board, present), rows: rows.map((row) => row.length), closed, count: present.length };
}

// ---- 두기 ----

/**
 * 처음 모습에서 뜯은 수들을 처음부터 다시 뜯는다.
 * @param {object} board
 * @param {number[][]} trail 뜯은 수들(차례대로). 수마다 자리 한두 개
 * @param {'kid'|'teacher'} first 먼저 뜯는 쪽
 * @returns {{ok, present, placed, next, over, winner}}
 *   ok      모두 할 수 있는 수였는가(할 수 없는 수를 만나면 그 앞까지의 모습이다). present 남은 자리들
 *   placed  뜯은 수들 { take, by }. next 뜯을 차례인 쪽(끝났으면 null). over 끝났는가. winner 마지막 꽃잎을 뜯은 쪽
 */
export function replay(board, trail, first = board.first ?? 'kid') {
  let present = startPresent(board);
  let side = SIDES.includes(first) ? first : 'kid';
  const placed = [];
  let ok = Array.isArray(trail);
  if (ok) {
    for (const take of trail) {
      if (present.length === 0 || !moveOk(board, present, take)) {
        ok = false;
        break;
      }
      placed.push({ take: normalTake(board, take), by: side });
      present = without(present, take);
      side = otherSide(side);
    }
  }
  const over = present.length === 0;
  return { ok, present, placed, next: over ? null : side, over, winner: over ? (placed.at(-1)?.by ?? null) : null };
}

/** 아이가 먼저 뜯으면(first가 'kid') 또는 나중에 뜯으면, 둘 다 잘 두면 아이는 어떻게 되는가('win' | 'lose') */
export function seatOutcome(solution, first) {
  if (!solution || !SIDES.includes(first)) return null;
  const firstWins = solution.winner === 'first';
  return (first === 'kid') === firstWins ? 'win' : 'lose';
}

/** 쉬운 선생님이 끝까지 따져 보는 남은 꽃잎의 수(이보다 많으면 아무 수나 뜯는다) */
export const SIMPLE_LOOK = 4;

/**
 * 선생님이 뜯는 수. 잘 두는 선생님은 이길 수 있는 모습에서는 이기는 수 가운데서, 아니면 할 수 있는 수 가운데서 시드 난수로 고른다.
 * 쉬운 선생님(simple)은 남은 꽃잎이 SIMPLE_LOOK장 이하일 때만 잘 두고, 그보다 많으면 할 수 있는 수 가운데 아무것이나 고른다.
 * 뜯을 꽃잎이 없으면 null.
 */
export function pickMove(board, present, rng, { simple = false } = {}) {
  const all = movesOf(board, present);
  if (all.length === 0) return null;
  const careful = !simple || present.length <= SIMPLE_LOOK;
  const winning = careful ? winningMoves(board, present) : [];
  const list = winning.length > 0 ? winning : all;
  return list[randInt(rng, 0, list.length - 1)];
}

/**
 * 선생님의 다음 수. 같은 (단계, 판 번호, 먼저 뜯는 쪽, 지금까지 뜯은 수들)이면 늘 같은 수를 둔다.
 * 직접 만든 판과 작은 판은 판 번호가 없으므로 판의 모습을 시드로 쓴다.
 */
export function teacherMove(board, trail, { level = null, seed = null, first = 'kid', simple = false } = {}) {
  const now = replay(board, trail, first);
  if (!now.ok || now.over || now.next !== 'teacher') return null;
  const rng = createRng(seedFrom('petals-move', level ?? 'make', seed ?? boardKey(board), first, trail.map((take) => take.join('-')).join(',')));
  return pickMove(board, now.present, rng, { simple });
}

/** 아이가 이길 수 있는 모습에서 상대가 이길 수 있는 모습으로 넘긴 수(몇 번째 수인지, 1부터) */
export function slipsOf(board, trail, first) {
  const slips = [];
  let present = startPresent(board);
  replay(board, trail, first).placed.forEach((move, index) => {
    const before = valueOf(board, present);
    present = without(present, move.take);
    if (move.by === 'kid' && before !== 0 && present.length > 0 && valueOf(board, present) !== 0) slips.push(index + 1);
  });
  return slips;
}

/** 두 줄이 똑같은 모습인가(줄이 둘이고 길이가 같다) */
export function twinRows(board, present) {
  const { closed, rows } = rowsOf(board, present);
  return !closed && rows.length === 2 && rows[0].length === rows[1].length;
}

// ---- 지난 기록: "왜 그럴까?"가 열리는 때, 연달아 진 판 ----

const mine = (records) =>
  Array.isArray(records) ? latestById(records).filter((record) => record.kind === 'round' && record.format === 'petals' && record.side !== true && record.outcome === 'solved') : [];

/** "왜 그럴까?"를 열어도 되는가: 똑같은 두 줄이 있는 판이나 그 위 단계의 판을 한 번 끝까지 둔 뒤에 열린다(임시) */
export function whyOpen(records) {
  return mine(records).some((record) => record.mode !== 'flower');
}

/** 맨 뒤에서부터 연달아 진 게임의 수. 화면에 보여 주지 않는다. 자리를 바꿔 보기를 권할 때만 쓴다 */
export function lostStreak(records) {
  const games = mine(records).filter((record) => SIDES.includes(record.winner));
  let streak = 0;
  while (streak < games.length && games[games.length - 1 - streak].winner === 'teacher') streak += 1;
  return streak;
}
