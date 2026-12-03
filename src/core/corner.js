// 구석으로 가는 말: 판의 규칙과 풀이 프로그램. 순수 함수만 둔다.
//
// 판(board)은 { rows, cols, move, blocked, start, first }다.
//   rows, cols  칸의 세로 줄 수와 가로 칸 수
//   move        말이 가는 법. 'step'(오른쪽이나 위로 한 칸) | 'rook'(오른쪽이나 위로 몇 칸이든 곧게) | 'queen'(거기에 오른쪽 위 비스듬히도 몇 칸이든)
//   blocked     막힌 칸(번호, 작은 것부터). 말은 막힌 칸에 놓일 수도, 막힌 칸을 지나갈 수도 없다
//   start       말이 처음 놓인 칸
//   first       먼저 옮기는 쪽('kid' | 'teacher'). 옮기기 전에 아이가 고르는 판은 null이다(칠하는 판에서는 쓰지 않는다)
//   task        할 일. 'play'(선생님과 두기) | 'paint'(칸마다 이기는 칸인지 지는 칸인지 칠하기)
// 칸 번호: 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다. 위에서 r번째 줄(0부터), 왼쪽에서 c번째 칸(0부터)은 r × cols + c.
//   구석(오른쪽 위 칸)은 cols − 1번이다.
//
// 게임의 규칙
//   - 두 사람이 번갈아 말 하나를 옮긴다. 오른쪽이나 위로만 간다(queen은 오른쪽 위 비스듬히도).
//   - 말을 구석에 놓는 사람이 이긴다.
//   - 판의 모든 칸에서 구석까지 갈 수 있게 판을 만든다(checkBoard의 'cut'). 그래서 말을 옮길 수 없는 칸은 구석뿐이고,
//     "더 옮길 수 없으면 진다"와 "구석에 놓으면 이긴다"가 같은 말이 된다. 옮길 때마다 구석에 가까워지므로 늘 끝난다.
//
// 칸의 두 가지(아이가 칠하는 것)
//   이기는 칸  여기에 말을 놓은 사람이 둘 다 잘 두면 이기는 칸. 구석이 그렇다. 한 번에 가는 칸이 모두 지는 칸인 칸도 그렇다
//   지는 칸    여기에 말을 놓은 사람이 둘 다 잘 두면 지는 칸. 한 번에 가는 칸 가운데 이기는 칸이 하나라도 있는 칸이다
// 처음 칸이 이기는 칸이면 나중에 옮기는 쪽이, 지는 칸이면 먼저 옮기는 쪽이 이긴다.
//
// 풀이 프로그램: 구석에서부터 거꾸로(구석까지 남은 거리가 가까운 칸부터) 칸마다 이기는 칸인지 지는 칸인지 정한다.
// 테스트는 다른 방법(적어 두지 않고 끝까지 두어 보는 탐색, 알려진 무늬)으로 다시 구해 견준다.
import { latestById } from './level.js';
import { createRng, randInt, seedFrom } from './rng.js';

export const SIDES = ['kid', 'teacher'];
export const MOVES = ['step', 'rook', 'queen'];

/** 판의 크기 */
export const LIMITS = { rows: { min: 2, max: 7 }, cols: { min: 2, max: 7 } };

const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export const otherSide = (side) => (side === 'kid' ? 'teacher' : 'kid');

/** 이 크기의 판을 쓸 수 있는가 */
export const sizeOk = (rows, cols) => whole(rows, LIMITS.rows.min, LIMITS.rows.max) && whole(cols, LIMITS.cols.min, LIMITS.cols.max);

/** 구석(오른쪽 위 칸)의 번호 */
export const cornerOf = (board) => board.cols - 1;

/** 칸의 자리 [위에서 몇째 줄, 왼쪽에서 몇째 칸](0부터) */
export const placeOf = (board, cell) => [Math.floor(cell / board.cols), cell % board.cols];

/** 구석까지 남은 거리 [오른쪽으로 갈 칸 수, 위로 갈 칸 수] */
export function gapOf(board, cell) {
  const [r, c] = placeOf(board, cell);
  return [board.cols - 1 - c, r];
}

/** 막힌 칸인가 */
const blockedSet = (board) => new Set(board.blocked);

/**
 * 말이 그 칸에서 한 번에 갈 수 있는 칸들(가까운 것부터. 오른쪽, 위, 비스듬히의 차례).
 * 막힌 칸에서 그 방향은 끝난다(지나갈 수 없다).
 */
export function movesFrom(board, cell, blocked = blockedSet(board)) {
  const [r, c] = placeOf(board, cell);
  const out = [];
  const reach = board.move === 'step' ? 1 : Math.max(board.rows, board.cols);
  const ways = board.move === 'queen' ? [[0, 1], [-1, 0], [-1, 1]] : [[0, 1], [-1, 0]];
  for (const [dr, dc] of ways) {
    for (let k = 1; k <= reach; k++) {
      const nr = r + dr * k;
      const nc = c + dc * k;
      if (nr < 0 || nc >= board.cols) break;
      const next = nr * board.cols + nc;
      if (blocked.has(next)) break;
      out.push(next);
    }
  }
  return out;
}

/** 그 칸에서 한 번에 갈 수 있는가 */
export const canMove = (board, from, to) => movesFrom(board, from).includes(to);

/** 열린 칸(막히지 않은 칸)들 */
export function openCells(board) {
  const blocked = blockedSet(board);
  const out = [];
  for (let cell = 0; cell < board.rows * board.cols; cell++) if (!blocked.has(cell)) out.push(cell);
  return out;
}

/** 구석까지 남은 거리가 가까운 칸부터의 차례(거꾸로 따지는 차례) */
function backOrder(board) {
  const dist = (cell) => gapOf(board, cell).reduce((a, b) => a + b, 0);
  return openCells(board).sort((a, b) => dist(a) - dist(b) || a - b);
}

/** 구석까지 갈 수 없는 열린 칸들(막힌 칸 때문에 갇힌 칸) */
export function cutCells(board) {
  const blocked = blockedSet(board);
  const corner = cornerOf(board);
  if (blocked.has(corner)) return openCells(board);
  const reach = new Set([corner]);
  for (const cell of backOrder(board)) if (movesFrom(board, cell, blocked).some((next) => reach.has(next))) reach.add(cell);
  return openCells(board).filter((cell) => !reach.has(cell));
}

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭('size' | 'move' | 'blocked' | 'start' | 'cut' | 'first') */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'size';
  if (!sizeOk(board.rows, board.cols)) return 'size';
  if (!MOVES.includes(board.move)) return 'move';
  const N = board.rows * board.cols;
  const { blocked } = board;
  if (!Array.isArray(blocked) || !blocked.every((cell, at) => whole(cell, 0, N - 1) && (at === 0 || blocked[at - 1] < cell))) return 'blocked';
  if (blocked.includes(cornerOf(board))) return 'blocked';
  if (!whole(board.start, 0, N - 1) || board.start === cornerOf(board) || blocked.includes(board.start)) return 'start';
  if (cutCells(board).length > 0) return 'cut';
  if (!(board.first === null || board.first === undefined || SIDES.includes(board.first))) return 'first';
  return null;
}

export const copyBoard = (board) => ({ rows: board.rows, cols: board.cols, move: board.move, blocked: [...board.blocked], start: board.start, first: board.first ?? null, task: board.task ?? null });

/** 판을 글자로 적는다(같은 판인지 견주는 데 쓴다) */
export const boardKey = (board) => `${board.rows}x${board.cols}:${board.move}:${board.blocked.join('.')}:${board.start}:${board.first ?? 'choose'}:${board.task ?? ''}`;

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

// ---- 풀이 프로그램 ----

/**
 * 칸마다 이기는 칸('win')인지 지는 칸('lose')인지. 막힌 칸은 null이다.
 * 구석에서부터 거꾸로: 한 번에 가는 칸 가운데 이기는 칸이 있으면 지는 칸, 없으면(구석처럼 갈 곳이 없어도) 이기는 칸이다.
 */
export function colorsOf(board) {
  const blocked = blockedSet(board);
  const colors = Array.from({ length: board.rows * board.cols }, () => null);
  for (const cell of backOrder(board)) {
    colors[cell] = movesFrom(board, cell, blocked).some((next) => colors[next] === 'win') ? 'lose' : 'win';
  }
  return colors;
}

/**
 * 판을 푼다.
 * @returns {{possible: true, colors: (string|null)[], wins: number[], start: 'win'|'lose', winner: 'first'|'second', moves: number|null}}
 *   wins    이기는 칸들(구석 포함). start 처음 칸의 색. winner 둘 다 잘 두면 이기는 쪽(먼저 옮기는 쪽 'first', 나중 'second')
 *   moves   한 칸씩 가는 판이면 구석까지 옮기는 횟수(어떻게 옮겨도 같다). 아니면 null
 */
export function solve(board) {
  const colors = colorsOf(board);
  const wins = colors.flatMap((color, cell) => (color === 'win' ? [cell] : []));
  const start = colors[board.start];
  const moves = board.move === 'step' ? gapOf(board, board.start).reduce((a, b) => a + b, 0) : null;
  return { possible: true, colors, wins, start, winner: start === 'win' ? 'second' : 'first', moves };
}

/** 그 칸에서 상대를 지게 하는 칸들(한 번에 가는 칸 가운데 이기는 칸) */
export function winningMoves(board, cell, colors = colorsOf(board)) {
  return movesFrom(board, cell).filter((next) => colors[next] === 'win');
}

// ---- 두기 ----

/**
 * 처음 칸에서 둔 수들을 처음부터 다시 옮긴다.
 * @param {object} board
 * @param {number[]} trail 말을 놓은 칸들(차례대로)
 * @param {'kid'|'teacher'} first 먼저 옮기는 쪽
 * @returns {{ok, at, placed, next, over, winner}}
 *   ok      모두 옮길 수 있는 수였는가(옮길 수 없는 수를 만나면 그 앞까지의 모습이다). at 말이 지금 있는 칸
 *   placed  둔 수들 { from, to, by }. next 둘 차례인 쪽(끝났으면 null). over 끝났는가. winner 말을 구석에 놓은 쪽(끝나지 않았으면 null)
 */
export function replay(board, trail, first = board.first ?? 'kid') {
  let at = board.start;
  let side = SIDES.includes(first) ? first : 'kid';
  const placed = [];
  let ok = Array.isArray(trail);
  const corner = cornerOf(board);
  if (ok) {
    for (const to of trail) {
      if (at === corner || !canMove(board, at, to)) {
        ok = false;
        break;
      }
      placed.push({ from: at, to, by: side });
      at = to;
      side = otherSide(side);
    }
  }
  const over = at === corner;
  return { ok, at, placed, next: over ? null : side, over, winner: over ? (placed.at(-1)?.by ?? null) : null };
}

/** 아이가 먼저 옮기면(first가 'kid') 또는 나중에 옮기면, 둘 다 잘 두면 아이는 어떻게 되는가('win' | 'lose') */
export function seatOutcome(solution, first) {
  if (!solution || !SIDES.includes(first)) return null;
  const firstWins = solution.winner === 'first';
  return (first === 'kid') === firstWins ? 'win' : 'lose';
}

/**
 * 컴퓨터가 놓는 칸. 이길 수 있는 자리에서는 이기는 칸 가운데서, 질 자리에서는 갈 수 있는 칸 가운데서 시드 난수로 고른다.
 * 더 옮길 수 없으면 null.
 */
export function pickMove(board, at, rng, colors = colorsOf(board)) {
  const winning = winningMoves(board, at, colors);
  const list = winning.length > 0 ? winning : movesFrom(board, at);
  return list.length === 0 ? null : list[randInt(rng, 0, list.length - 1)];
}

/**
 * 선생님의 다음 수. 같은 (단계, 판 번호, 먼저 옮기는 쪽, 지금까지 둔 수들)이면 늘 같은 칸에 놓는다.
 * 직접 만든 판과 작은 판은 판 번호가 없으므로 판의 모습을 시드로 쓴다.
 */
export function teacherMove(board, trail, { level = null, seed = null, first = 'kid' } = {}) {
  const now = replay(board, trail, first);
  if (!now.ok || now.over || now.next !== 'teacher') return null;
  const rng = createRng(seedFrom('corner-move', level ?? 'make', seed ?? boardKey(board), first, trail.join(',')));
  return pickMove(board, now.at, rng);
}

/**
 * 아이가 이기는 자리에서 상대를 이기는 자리로 보낸 수(지는 칸에 말을 놓은 수). 몇 번째 수인지(1부터)의 목록이다.
 */
export function slipsOf(board, trail, first) {
  const colors = colorsOf(board);
  const slips = [];
  const now = replay(board, trail, first);
  now.placed.forEach((move, index) => {
    if (move.by !== 'kid') return;
    if (colors[move.from] === 'lose' && colors[move.to] === 'lose') slips.push(index + 1);
  });
  return slips;
}

// ---- 칠하기 ----

/** 칠할 칸들: 구석과 막힌 칸을 뺀 칸 */
export function paintCells(board) {
  const corner = cornerOf(board);
  return openCells(board).filter((cell) => cell !== corner);
}

/** 칠한 것(칸 번호 → 'win' | 'lose')이 쓸 수 있는 값인가 */
export function marksOk(board, marks) {
  if (!marks || typeof marks !== 'object' || Array.isArray(marks)) return false;
  const cells = new Set(paintCells(board));
  return Object.entries(marks).every(([key, value]) => cells.has(Number(key)) && String(Number(key)) === key && (value === 'win' || value === 'lose'));
}

/**
 * 다 칠한 것을 풀이 프로그램과 견준다.
 * @returns {{full: boolean, wrong: number[], pick: number|null, fact: 'has-win'|'all-lose'|null}}
 *   full  칠할 칸을 다 칠했는가. wrong 풀이와 다르게 칠한 칸들
 *   pick  다르게 칠한 칸 가운데 구석에 가장 가까운 칸(그 칸에서 한 번에 가는 칸은 모두 풀이와 같게 칠해져 있다)
 *   fact  그 칸에 대해 말할 사실: 'has-win'(한 번에 가는 칸 가운데 이기는 칸이 있다) | 'all-lose'(한 번에 가는 칸이 모두 지는 칸이다)
 */
export function paintCheck(board, marks, colors = colorsOf(board)) {
  const cells = paintCells(board);
  const full = cells.every((cell) => marks[cell] === 'win' || marks[cell] === 'lose');
  const wrong = cells.filter((cell) => marks[cell] !== undefined && marks[cell] !== colors[cell]);
  const dist = (cell) => gapOf(board, cell).reduce((a, b) => a + b, 0);
  const pick = wrong.length === 0 ? null : wrong.slice().sort((a, b) => dist(a) - dist(b) || a - b)[0];
  const fact = pick === null ? null : colors[pick] === 'lose' ? 'has-win' : 'all-lose';
  return { full, wrong, pick, fact };
}

// ---- 지난 기록: "왜 그럴까?"가 열리는 때, 연달아 진 판 ----

const mine = (records) =>
  Array.isArray(records) ? latestById(records).filter((record) => record.kind === 'round' && record.format === 'corner' && record.side !== true && record.outcome === 'solved') : [];

/** 끝까지 칠한 판의 수(작은 판은 세지 않는다) */
export function paintedCount(records) {
  return mine(records).filter((record) => record.task === 'paint').length;
}

/** "왜 그럴까?"를 열어도 되는가: 판 하나를 끝까지 칠한 뒤에 열린다(임시) */
export function whyOpen(records) {
  return paintedCount(records) >= 1;
}

/** 맨 뒤에서부터 연달아 진 게임의 수. 화면에 보여 주지 않는다. 자리를 바꿔 보기를 권할 때만 쓴다 */
export function lostStreak(records) {
  const games = mine(records).filter((record) => record.task === 'play' && SIDES.includes(record.winner));
  let streak = 0;
  while (streak < games.length && games[games.length - 1 - streak].winner === 'teacher') streak += 1;
  return streak;
}
