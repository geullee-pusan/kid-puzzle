// 번갈아 놓기 게임: 판의 규칙과 풀이 프로그램. 순수 함수만 둔다.
//
// 판(board)은 { w, h, pieces, fixed }다.
//   w, h    가로와 세로의 칸 수(1~6칸, 모두 다섯 칸 이상). 칸 번호는 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다.
//   pieces  쟁반에 놓인 조각의 종류들(다섯 칸 조각 열두 가지 가운데, 차례는 KINDS의 차례). 두 사람이 함께 쓴다
//   fixed   처음부터 판에 놓여 있는 조각들 [{ kind, cells }](회색 줄무늬로 그린다. 한 수로 끝내기와 큰 판의 시작 모습)
//   조각은 다섯 칸 조각으로 직사각형(src/core/pento.js)의 것을 그대로 쓴다. 한 판에 같은 종류는 하나뿐이다(쟁반과 판을 모두 합쳐서).
//
// 게임의 규칙
//   - 두 사람이 번갈아 쟁반의 조각 하나를 판의 빈칸에 놓는다. 조각은 돌리고 뒤집어 놓을 수 있고, 판 밖으로 나가거나 겹칠 수 없다.
//   - 놓은 조각은 쟁반에서 빠진다. 조각마다 한 번만 쓴다.
//   - 자기 차례에 쟁반의 어느 조각도 놓을 곳이 없는 사람이 진다.
// 수(move)는 { kind, cells }다(cells는 작은 것부터). 둔 수들(trail)은 처음부터의 차례이고, 먼저 두는 사람부터 번갈아 둔다.
//
// 풀이 프로그램: 자리(놓인 칸들의 비트, 쟁반에 남은 조각들의 비트)마다 "둘 차례인 사람이 잘 두면 이기는가"를 끝에서부터 따진다.
// 한 번 따진 자리는 적어 둔다. 이기는 수를 하나 찾으면 그 자리는 더 따지지 않는다. 지름길 규칙은 쓰지 않는다.
// 칸이 36개까지라 놓인 칸은 아래 32칸(lo)과 위 4칸(hi)의 두 수로 적는다. 적어 두는 이름은 (hi × 2^32 + lo) × 2^조각 수 + 남은 조각이다.
// 테스트는 다른 방법(그림 글에서 만든 모양으로 자리를 늘어놓고, 글자로 적은 자리마다 모두 따지는 탐색)으로 다시 구해 견준다.
import { latestById } from './level.js';
import { KINDS, isShape, placesOf } from './pento.js';
import { createRng, randInt, seedFrom } from './rng.js';

export { KINDS };

/** 판의 크기(풀이 프로그램이 모든 자리를 따질 수 있는 크기). 가로와 세로 모두 6칸까지 */
export const LIMITS = { min: 1, max: 6 };

/** 끝까지 한 판(게임과 한 수로 끝내기)이 이만큼 쌓이면 "왜 그럴까?"가 열린다(임시) */
export const WHY_AFTER = 2;

/** 직접 만든 판을 따질 때 적어 두는 자리의 위 끝(태블릿에서 몇 초 안. 빈 6×6 판에 열두 조각은 미리 따진 값을 쓴다) */
export const SOLVE_BUDGET = 1500000;

/** 선생님이 질 자리에서 수를 고를 때 아이의 대답을 따져 보는 횟수의 위 끝(같은 자리에서는 늘 같은 수를 고른다) */
export const LOSING_WORK = 6000;

/**
 * 판을 두는 동안 한 번 따질 때(선생님의 수 하나, 끝난 판의 기록, 직접 만든 판을 시작할 때의 판정) 새로 적어 두는 자리의 위 끝.
 * 노트북에서 0.1초 안쪽(태블릿에서 0.5초쯤)이 되게 잡았다(테스트가 큰 판에서 잰다). 넘으면 그때까지 찾은 것으로 둔다.
 */
export const PLAY_BUDGET = 40000;

const P32 = 2 ** 32;
const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

/** 종류들을 KINDS의 차례로 */
export const kindOrder = (kinds) => KINDS.filter((kind) => kinds.includes(kind));

/** 판에 쓰이는 모든 종류(처음부터 놓인 조각과 쟁반의 조각) */
export const allKinds = (board) => [...board.fixed.map((item) => item.kind), ...board.pieces];

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  const { w, h, pieces, fixed } = board;
  if (!whole(w, LIMITS.min, LIMITS.max) || !whole(h, LIMITS.min, LIMITS.max) || w * h < 5) return 'size';
  if (!Array.isArray(pieces) || pieces.length < 1 || !pieces.every((kind) => KINDS.includes(kind))) return 'pieces';
  if (pieces.some((kind, at) => at > 0 && KINDS.indexOf(pieces[at - 1]) >= KINDS.indexOf(kind))) return 'pieces';
  if (!Array.isArray(fixed)) return 'fixed';
  const busy = new Set();
  for (const item of fixed) {
    if (!item || typeof item !== 'object' || !Array.isArray(item.cells) || !isShape(item.kind, w, item.cells)) return 'fixed';
    if (!item.cells.every((cell) => cell < w * h) || item.cells.some((cell, at) => at > 0 && item.cells[at - 1] >= cell)) return 'fixed';
    for (const cell of item.cells) {
      if (busy.has(cell)) return 'fixed';
      busy.add(cell);
    }
  }
  const kinds = allKinds(board);
  if (new Set(kinds).size !== kinds.length) return 'pieces';
  return null;
}

export function copyBoard(board) {
  return { w: board.w, h: board.h, pieces: board.pieces.slice(), fixed: board.fixed.map((item) => ({ kind: item.kind, cells: item.cells.slice() })) };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 시드와 풀이 기록의 이름에 쓴다) */
export function boardKey(board) {
  const fixed = board.fixed.map((item) => `${item.kind}${item.cells.join('.')}`).join('/');
  return `${board.w}x${board.h}:${board.pieces.join('')}:${fixed}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 직사각형 판(처음부터 놓인 조각 없이) */
export const rectBoard = (w, h, pieces = KINDS) => ({ w, h, pieces: kindOrder(pieces), fixed: [] });

/** 수를 글자로 */
export const moveKey = (move) => `${move.kind}${move.cells.join('.')}`;

/** 다른 사람 */
export const otherSide = (side) => (side === 'kid' ? 'teacher' : 'kid');

// ---- 자리와 비트 ----

const bitsOfCells = (cells) => {
  let lo = 0;
  let hi = 0;
  for (const cell of cells) {
    if (cell < 32) lo |= 1 << cell;
    else hi |= 1 << (cell - 32);
  }
  return [lo >>> 0, hi];
};

const placeMemo = new Map();

/**
 * 판마다 쟁반의 조각(차례 k)이 놓일 수 있는 자리들(처음부터 놓인 조각과 겹치지 않는 것). 자리마다 { cells, lo, hi }.
 * 한 번 만든 것은 적어 둔다.
 */
function spotsOf(board) {
  const key = boardKey(board);
  if (placeMemo.has(key)) return placeMemo.get(key);
  const { all } = placesOf(board.w, board.h);
  const [flo, fhi] = bitsOfCells(board.fixed.flatMap((item) => item.cells));
  const spots = board.pieces.map((kind) =>
    all[kind]
      .map((cells) => {
        const [lo, hi] = bitsOfCells(cells);
        return { cells, lo, hi };
      })
      .filter((spot) => (spot.lo & flo) === 0 && (spot.hi & fhi) === 0),
  );
  const out = { spots, flo, fhi, full: (1 << board.pieces.length) - 1 };
  if (placeMemo.size > 64) placeMemo.clear();
  placeMemo.set(key, out);
  return out;
}

// ---- 두기 ----

/**
 * 둔 수들을 처음부터 다시 둔다.
 * @returns {{ok: boolean, placed: {kind: string, cells: number[]}[], lo: number, hi: number, left: number, kinds: string[], empty: number, over: boolean, turns: number}}
 *   ok      모두 둘 수 있는 수였는가(둘 수 없는 수를 만나면 그 앞까지의 모습이다)
 *   placed  둔 조각(둔 차례대로)
 *   lo, hi  처음부터 놓인 조각과 둔 조각이 덮은 칸의 비트. left 쟁반에 남은 조각의 비트(차례 k가 1이면 남아 있다)
 *   kinds   쟁반에 남은 조각의 종류들. empty 남은 빈칸의 수
 *   over    다음에 둘 사람이 놓을 곳이 없다(끝났다). turns 둔 수의 수
 */
export function replay(board, trail) {
  const { spots, flo, fhi, full } = spotsOf(board);
  let lo = flo;
  let hi = fhi;
  let left = full;
  const placed = [];
  let ok = Array.isArray(trail);
  if (ok) {
    for (const move of trail) {
      const k = move && typeof move === 'object' ? board.pieces.indexOf(move.kind) : -1;
      if (k < 0 || !(left & (1 << k)) || !Array.isArray(move.cells)) {
        ok = false;
        break;
      }
      const name = move.cells.join('.');
      const spot = spots[k].find((item) => item.cells.join('.') === name);
      if (!spot || (spot.lo & lo) !== 0 || (spot.hi & hi) !== 0) {
        ok = false;
        break;
      }
      lo = (lo | spot.lo) >>> 0;
      hi |= spot.hi;
      left &= ~(1 << k);
      placed.push({ kind: move.kind, cells: spot.cells.slice() });
    }
  }
  const kinds = board.pieces.filter((_, k) => left & (1 << k));
  const empty = board.w * board.h - popCount(lo) - popCount(hi);
  return { ok, placed, lo, hi, left, kinds, empty, over: !hasMove(spots, lo, hi, left), turns: placed.length };
}

function popCount(value) {
  let n = 0;
  for (let v = value >>> 0; v; v &= v - 1) n += 1;
  return n;
}

function hasMove(spots, lo, hi, left) {
  for (let k = 0; k < spots.length; k++) {
    if (!(left & (1 << k))) continue;
    for (const spot of spots[k]) if ((spot.lo & lo) === 0 && (spot.hi & hi) === 0) return true;
  }
  return false;
}

/** 이 자리에서 둘 수 있는 수 모두(쟁반의 차례, 칸 번호 작은 것부터). 끝났으면 빈 목록 */
function freeMoves(board, now) {
  const { spots } = spotsOf(board);
  const out = [];
  for (let k = 0; k < spots.length; k++) {
    if (!(now.left & (1 << k))) continue;
    for (const spot of spots[k]) if ((spot.lo & now.lo) === 0 && (spot.hi & now.hi) === 0) out.push({ kind: board.pieces[k], cells: spot.cells.slice(), k, spot });
  }
  return out;
}

/** 지금 둘 차례인 사람이 둘 수 있는 수 모두 */
export function movesOf(board, trail) {
  const now = replay(board, trail);
  if (!now.ok) return [];
  return freeMoves(board, now).map(({ kind, cells }) => ({ kind, cells }));
}

/** 그 칸들에 그 조각을 지금 놓을 수 있는가(쟁반에 남아 있고, 그 조각의 모양이고, 판 안의 빈칸이다) */
export function canPlace(board, trail, move) {
  const now = replay(board, trail);
  if (!now.ok || !move || !Array.isArray(move.cells)) return false;
  const cells = move.cells.slice().sort((a, b) => a - b);
  return replay(board, [...trail, { kind: move.kind, cells }]).ok;
}

/**
 * 남은 자리 수 보기: 쟁반에 남은 조각마다 지금 놓을 수 있는 자리의 수(쟁반의 차례대로). 쟁반에 없는 조각은 null
 * 어느 조각을 어디에 놓으라는 말이 아니다. 지금 판의 사실이다.
 */
export function roomCounts(board, trail) {
  const now = replay(board, trail);
  const { spots } = spotsOf(board);
  return board.pieces.map((_, k) => {
    if (!(now.left & (1 << k))) return null;
    return spots[k].filter((spot) => (spot.lo & now.lo) === 0 && (spot.hi & now.hi) === 0).length;
  });
}

/** 한 수로 끝내기: 두고 나면 다음 사람이 어느 조각도 놓을 곳이 없는 수들 */
export function finishingMoves(board, trail) {
  const now = replay(board, trail);
  if (!now.ok || now.over) return [];
  const { spots } = spotsOf(board);
  return freeMoves(board, now)
    .filter(({ k, spot }) => !hasMove(spots, (now.lo | spot.lo) >>> 0, now.hi | spot.hi, now.left & ~(1 << k)))
    .map(({ kind, cells }) => ({ kind, cells }));
}

// ---- 풀이 프로그램 ----

/** 따지는 자리가 위 끝을 넘었다 */
class OverBudget extends Error {}

/**
 * 판 하나의 풀이 프로그램. win(lo, hi, left)는 그 자리에서 둘 차례인 사람이 잘 두면 이기는지를 돌려준다.
 * budget을 넘게 자리를 적으면 OverBudget을 던진다.
 */
function makeSolver(board, budget = Infinity) {
  const { spots } = spotsOf(board);
  const n = spots.length;
  const scale = 2 ** n;
  const memo = new Map();
  function win(lo, hi, left) {
    const key = (hi * P32 + lo) * scale + left;
    const known = memo.get(key);
    if (known !== undefined) return known;
    let result = false;
    outer: for (let k = 0; k < n; k++) {
      if (!(left & (1 << k))) continue;
      const list = spots[k];
      const rest = left & ~(1 << k);
      for (let i = 0; i < list.length; i++) {
        const spot = list[i];
        if ((spot.lo & lo) !== 0 || (spot.hi & hi) !== 0) continue;
        if (!win((lo | spot.lo) >>> 0, hi | spot.hi, rest)) {
          result = true;
          break outer;
        }
      }
    }
    memo.set(key, result);
    if (memo.size > budget) throw new OverBudget();
    return result;
  }
  return { win, size: () => memo.size };
}

/** 판마다의 풀이 기록(게임 화면이 쓴다). 판이 바뀌면 앞의 것은 버린다(기억을 아낀다) */
const solvers = new Map();

function solverOf(board) {
  const key = boardKey(board);
  if (!solvers.has(key)) {
    if (solvers.size >= 2) solvers.delete(solvers.keys().next().value);
    solvers.set(key, makeSolver(board));
  }
  return solvers.get(key);
}

/**
 * 이 자리에서 둘 차례인 사람이 잘 두면 이기는가(끝난 자리면 거짓: 둘 차례인 사람이 졌다).
 * budget을 주면 새 풀이 기록으로 그만큼만 따지고, 넘으면 null(모른다)을 돌려준다.
 */
export function moverWins(board, trail, { budget = Infinity } = {}) {
  const now = replay(board, trail);
  if (!now.ok) return false;
  if (now.over) return false;
  const start = tableStart(board, trail);
  if (start !== null) return start.winner === 'first';
  if (budget === Infinity) return solverOf(board).win(now.lo, now.hi, now.left);
  try {
    return makeSolver(board, budget).win(now.lo, now.hi, now.left);
  } catch (error) {
    if (error instanceof OverBudget) return null;
    throw error;
  }
}

/** 둘 차례인 사람의 이기는 수: 두고 나서 상대가 잘 두어도 지는 수들. 질 자리에서는 빈 목록이다 */
export function winningMoves(board, trail) {
  const now = replay(board, trail);
  if (!now.ok || now.over) return [];
  const solver = solverOf(board);
  return freeMoves(board, now)
    .filter(({ k, spot }) => !solver.win((now.lo | spot.lo) >>> 0, now.hi | spot.hi, now.left & ~(1 << k)))
    .map(({ kind, cells }) => ({ kind, cells }));
}

// ---- 미리 따져 둔 값: 빈 직사각형 판에 열두 조각 ----

/**
 * 빈 직사각형 판(가로 × 세로, 처음부터 놓인 조각 없이)에 열두 조각을 모두 쟁반에 둘 때 먼저 두는 사람이 이기는가와 이기는 첫 수의 수, 그 가운데 하나.
 * 가로가 세로보다 긴 판은 가로세로를 바꾼 판과 같다(이름은 짧은 쪽부터). 첫 수는 '종류:칸.칸.칸.칸.칸'(짧은 쪽이 가로인 판의 칸 번호).
 * 이 파일의 solve(board, { table: false })로 구해 적었다(6×6은 첫 수 1,024가지를 모두 따지는 데 18초쯤, 자리 1,341만 개).
 * 테스트가 5×5까지는 모두 다시 따지고, 5×6과 6×6은 적어 둔 이기는 첫 수가 이기는 수인지와 지는 첫 수 몇 개를 다시 따진다.
 */
export const FULL_TABLE = {
  '1x5': { winner: 'first', wins: 1, moves: 1, move: 'i:0.1.2.3.4' },
  '1x6': { winner: 'first', wins: 2, moves: 2, move: 'i:0.1.2.3.4' },
  '2x3': { winner: 'first', wins: 6, moves: 6, move: 'p:0.1.2.3.4' },
  '2x4': { winner: 'first', wins: 24, moves: 24, move: 'l:0.2.4.6.7' },
  '2x5': { winner: 'first', wins: 44, moves: 44, move: 'i:0.2.4.6.8' },
  '2x6': { winner: 'first', wins: 28, moves: 64, move: 'l:0.2.4.6.7' },
  '3x3': { winner: 'first', wins: 49, moves: 49, move: 'p:0.1.3.4.6' },
  '3x4': { winner: 'first', wins: 28, moves: 116, move: 'l:1.4.7.10.11' },
  '3x5': { winner: 'first', wins: 5, moves: 186, move: 'i:1.4.7.10.13' },
  '3x6': { winner: 'first', wins: 14, moves: 256, move: 'v:3.6.9.10.11' },
  '4x4': { winner: 'second', wins: 0, moves: 244, move: null },
  '4x5': { winner: 'first', wins: 34, moves: 376, move: 'l:8.9.10.11.12' },
  '4x6': { winner: 'first', wins: 8, moves: 508, move: 'y:16.17.18.19.21' },
  '5x5': { winner: 'first', wins: 2, moves: 571, move: 'i:10.11.12.13.14' },
  '5x6': { winner: 'first', wins: 28, moves: 766, move: 'l:0.1.2.3.5' },
  '6x6': { winner: 'first', wins: 8, moves: 1024, move: 'l:4.10.16.22.23' },
};

/** 빈 직사각형 판에 열두 조각인가 */
const isFullRect = (board) => board.fixed.length === 0 && board.pieces.length === KINDS.length;

/** 표의 이름(짧은 쪽부터) */
const tableKey = (w, h) => `${Math.min(w, h)}x${Math.max(w, h)}`;

/** 표에 있는 판의 처음 자리(둔 수가 없을 때)면 그 값, 아니면 null */
function tableStart(board, trail) {
  if (trail.length > 0 || !isFullRect(board)) return null;
  return FULL_TABLE[tableKey(board.w, board.h)] ?? null;
}

/** 표의 첫 수를 이 판의 칸 번호로(가로가 세로보다 길면 가로세로를 바꾼다) */
function tableMove(board, text) {
  const [kind, list] = text.split(':');
  const cells = list.split('.').map(Number);
  if (board.w <= board.h) return { kind, cells };
  const W = board.h;
  return { kind, cells: cells.map((cell) => (cell % W) * board.w + Math.floor(cell / W)).sort((a, b) => a - b) };
}

/**
 * 판을 푼다: 먼저 두는 사람이 잘 두면 이기는가, 이기는 첫 수의 수와 하나.
 * @param {object} board
 * @param {{budget?: number, count?: boolean}} options budget: 적어 두는 자리의 위 끝, count: 이기는 첫 수를 모두 센다
 * @returns {{complete: boolean, winner: 'first'|'second'|null, wins: number|null, moves: number, move: object|null, positions: number}}
 *   complete가 거짓이면 위 끝을 넘어 다 따지지 못했다(winner가 null). wins는 세지 않았거나 다 세지 못했으면 null
 */
export function solve(board, { budget = Infinity, count = true, table = true } = {}) {
  const now = replay(board, []);
  const moves = freeMoves(board, now);
  if (table && isFullRect(board)) {
    const known = FULL_TABLE[tableKey(board.w, board.h)];
    if (known) {
      return { complete: true, winner: known.winner, wins: known.wins, moves: known.moves, move: known.move ? tableMove(board, known.move) : null, positions: 0 };
    }
  }
  const solver = makeSolver(board, budget);
  try {
    if (moves.length === 0) return { complete: true, winner: 'second', wins: 0, moves: 0, move: null, positions: 0 };
    const firstWins = solver.win(now.lo, now.hi, now.left);
    let wins = null;
    let move = null;
    if (firstWins || count) {
      wins = 0;
      for (const item of moves) {
        if (!solver.win((now.lo | item.spot.lo) >>> 0, now.hi | item.spot.hi, now.left & ~(1 << item.k))) {
          wins += 1;
          if (!move) move = { kind: item.kind, cells: item.cells.slice() };
          if (!count) break;
        }
      }
      if (!count) wins = null;
    }
    return { complete: true, winner: firstWins ? 'first' : 'second', wins, moves: moves.length, move, positions: solver.size() };
  } catch (error) {
    if (!(error instanceof OverBudget)) throw error;
    return { complete: false, winner: null, wins: null, moves: moves.length, move: null, positions: solver.size() };
  }
}

/** 아이가 먼저 둘지(order: 'first' | 'second')로, 잘 두면 아이가 이기는가 */
export const seatWins = (solution, order) => solution.winner !== null && solution.winner === order;

// ---- 선생님(컴퓨터)과 두기 ----

/**
 * 컴퓨터가 두는 수. 따질 때마다 새 풀이 기록을 쓰고 새로 적는 자리를 budget개까지만 둔다(같은 자리에서는 늘 같은 수가 나온다).
 * 둘 수 있는 수는 두고 나서 아이가 놓을 수 있는 수가 적은 것부터 따진다(빨리 끝나는 수가 먼저다).
 *   - 이기는 수(두고 나면 아이가 잘 두어도 지는 수)를 찾았으면 찾은 것 가운데서 시드 난수로 고른다(다 따졌으면 모든 이기는 수 가운데서)
 *   - 다 따지지 못했고 이기는 수를 아직 못 찾았으면, 지는 수로 밝혀진 것을 빼고 아이가 놓을 수 있는 수가 가장 적게 남는 수
 *   - 모든 수가 지는 수면(질 자리) 아이의 이기는 대답이 가장 적게 남는 수(대답은 LOSING_WORK번까지, 위 끝을 넘으면 그때까지 가장 적은 것,
 *     하나도 못 따졌으면 아이가 놓을 수 있는 수가 가장 적게 남는 수)
 * 빈 직사각형에 열두 조각인 판의 첫 수는 미리 따진 표의 수다. 더 둘 수 없으면 null.
 */
export function pickMove(board, trail, rng, { budget = PLAY_BUDGET } = {}) {
  const now = replay(board, trail);
  if (!now.ok || now.over) return null;
  const start = tableStart(board, trail);
  if (start && start.move) return tableMove(board, start.move);
  const { spots } = spotsOf(board);
  const solver = makeSolver(board, budget);
  const after = (state, item) => ({ lo: (state.lo | item.spot.lo) >>> 0, hi: state.hi | item.spot.hi, left: state.left & ~(1 << item.k) });
  const roomAfter = (state) => {
    let n = 0;
    for (let k = 0; k < spots.length; k++) {
      if (!(state.left & (1 << k))) continue;
      for (const spot of spots[k]) if ((spot.lo & state.lo) === 0 && (spot.hi & state.hi) === 0) n += 1;
    }
    return n;
  };
  const ranked = freeMoves(board, now)
    .map((item, at) => {
      const next = after(now, item);
      return { item, at, next, rooms: roomAfter(next), value: null };
    })
    .sort((a, b) => a.rooms - b.rooms || a.at - b.at);
  const pick = (list) => list[randInt(rng, 0, list.length - 1)];
  const plain = (entry) => ({ kind: entry.item.kind, cells: entry.item.cells.slice() });
  let stopped = false;
  try {
    for (const entry of ranked) entry.value = solver.win(entry.next.lo, entry.next.hi, entry.next.left) ? 'lose' : 'win';
  } catch (error) {
    if (!(error instanceof OverBudget)) throw error;
    stopped = true;
  }
  const winning = ranked.filter((entry) => entry.value === 'win');
  if (winning.length > 0) return plain(pick(winning));
  if (stopped) return plain(ranked.find((entry) => entry.value !== 'lose'));
  // 질 자리: 시드 난수로 섞은 차례대로 아이의 이기는 대답을 세어 본다
  const order = ranked.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  let best = null;
  let bestCount = Infinity;
  let work = 0;
  try {
    for (const entry of order) {
      if (work >= LOSING_WORK) break;
      const replies = freeMoves(board, entry.next);
      let count = 0;
      for (const reply of replies) {
        work += 1;
        const then = after(entry.next, reply);
        if (!solver.win(then.lo, then.hi, then.left)) {
          count += 1;
          if (count >= bestCount) break;
        }
      }
      if (count < bestCount) {
        best = entry;
        bestCount = count;
      }
    }
  } catch (error) {
    if (!(error instanceof OverBudget)) throw error;
  }
  return plain(best ?? ranked[0]);
}

/**
 * 선생님의 다음 수. 같은 (단계, 판 번호, 먼저 두는 사람, 지금까지 둔 수들)이면 늘 같은 수를 둔다.
 * 직접 만든 판과 작은 판은 판 번호가 없으므로 판의 모습을 시드로 쓴다.
 */
export function teacherMove(board, trail, { level = null, seed = null, first = 'kid' } = {}) {
  const now = replay(board, trail);
  if (!now.ok || now.over) return null;
  const rng = createRng(seedFrom('pentogame-move', level ?? 'make', seed ?? boardKey(board), first, trail.map(moveKey).join(',')));
  return pickMove(board, trail, rng);
}

/**
 * 아이가 이기는 자리에서 지는 자리로 보낸 수. 몇 번째 수인지(1부터)의 목록이다.
 * budget을 주면 새 풀이 기록 하나로 그만큼만 따지고, 넘으면 null(모른다. 기록에 적지 않는다)을 돌려준다.
 * @param {'kid'|'teacher'} first 먼저 둔 사람
 */
export function slipsOf(board, trail, first, { budget = Infinity } = {}) {
  const solver = budget === Infinity ? solverOf(board) : makeSolver(board, budget);
  const wins = (moves) => {
    const now = replay(board, moves);
    if (now.over) return false;
    const start = tableStart(board, moves);
    if (start !== null) return start.winner === 'first';
    return solver.win(now.lo, now.hi, now.left);
  };
  const slips = [];
  try {
    for (let index = 0; index < trail.length; index++) {
      const mover = index % 2 === 0 ? first : otherSide(first);
      if (mover !== 'kid') continue;
      const before = trail.slice(0, index);
      const after = [...before, trail[index]];
      if (!replay(board, after).ok) break;
      if (wins(before) && wins(after)) slips.push(index + 1);
    }
  } catch (error) {
    if (error instanceof OverBudget) return null;
    throw error;
  }
  return slips;
}

/** 둔 차례(0부터)의 수를 둔 사람 */
export const moverOf = (index, first) => (index % 2 === 0 ? first : otherSide(first));

// ---- 방 나누기: 빈칸이 조각과 판 끝에 막혀 갈라진 덩어리들 ----

/** 빈칸 덩어리들(덩어리마다 칸 번호들, 맨 앞 칸의 차례대로) */
export function roomsOf(board, trail) {
  const now = replay(board, trail);
  const used = new Set([...board.fixed.flatMap((item) => item.cells), ...now.placed.flatMap((item) => item.cells)]);
  const { w, h } = board;
  const seen = new Set();
  const out = [];
  for (let start = 0; start < w * h; start++) {
    if (used.has(start) || seen.has(start)) continue;
    const room = [start];
    seen.add(start);
    for (let at = 0; at < room.length; at++) {
      const cell = room[at];
      const x = cell % w;
      for (const next of [x > 0 ? cell - 1 : -1, x < w - 1 ? cell + 1 : -1, cell >= w ? cell - w : -1, cell + w < w * h ? cell + w : -1]) {
        if (next >= 0 && !used.has(next) && !seen.has(next)) {
          seen.add(next);
          room.push(next);
        }
      }
    }
    out.push(room.sort((a, b) => a - b));
  }
  return out;
}

// ---- 지난 기록: "왜 그럴까?"가 열리는 때, 연달아 진 판 ----

/** 끝까지 한 판들(오래된 것부터). 게임은 이긴 판도 진 판도, 한 수로 끝내기는 끝낸 판이 들어간다. 작은 판(곁판)은 세지 않는다 */
function finishedRounds(records) {
  if (!Array.isArray(records)) return [];
  return latestById(records).filter((record) => record.kind === 'round' && record.format === 'pentogame' && record.side !== true && record.outcome === 'solved');
}

/** 끝까지 한 판의 수 */
export function finishedCount(records) {
  return finishedRounds(records).length;
}

/** "왜 그럴까?"를 열어도 되는가: 판을 WHY_AFTER판 끝까지 한 뒤에 열린다(임시) */
export function whyOpen(records) {
  return finishedCount(records) >= WHY_AFTER;
}

/** 맨 뒤에서부터 연달아 진 게임의 수. 화면에 보여 주지 않는다. 자리를 바꿔 보기를 권할 때만 쓴다 */
export function lostStreak(records) {
  const games = finishedRounds(records).filter((record) => record.winner === 'kid' || record.winner === 'teacher');
  let streak = 0;
  while (streak < games.length && games[games.length - 1 - streak].winner === 'teacher') streak += 1;
  return streak;
}
