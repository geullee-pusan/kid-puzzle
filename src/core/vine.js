// 숫자 덩굴: 판의 규칙과 풀이 프로그램. 순수 함수만 둔다.
//
// 판(board)은 { w, h, rule, stones, kid, teacher }다.
//   w, h     가로와 세로의 칸 수(2~6칸). 칸 번호는 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다.
//   rule     차례의 규칙: 'one'(한 번씩 번갈아) | 'two'(처음 사람은 한 번, 그다음부터는 한 사람이 두 번씩)
//   stones   돌 칸(아무도 적을 수 없다). 작은 것부터
//   kid      아이의 덩굴: [[칸, 수], …](칸 번호 작은 것부터). 보통은 왼쪽 위 구석의 1 하나다
//   teacher  선생님의 덩굴: 같은 꼴. 보통은 오른쪽 아래 구석의 1 하나다
//   아이의 덩굴은 늘 왼쪽 위에서, 선생님의 덩굴은 늘 오른쪽 아래에서 자란다. 누가 먼저 두는지는 판 밖에서 정한다(first: 'kid' | 'teacher').
//
// 게임의 규칙
//   - 자기 차례에, 내 수가 옆(위, 아래, 왼쪽, 오른쪽)에 있는 빈칸 하나에 수를 적는다.
//     적는 수는 그 빈칸 옆에 있는 내 수 가운데 가장 큰 수보다 1 큰 수다(더 작은 수를 적는 것은 늘 손해라서 고르지 않는다).
//   - 적을 빈칸이 없는 사람은 그 차례를 쉬고, 두 사람 모두 적을 곳이 없으면 끝난다.
//     두 번씩 두는 규칙에서 한 번만 적을 수 있으면 한 번만 적고 차례가 넘어간다.
//   - 끝났을 때 판에서 가장 큰 내 수가 가장 큰 상대 수보다 크면 이기고, 같으면 비긴다.
// 둔 수들(trail)은 처음부터 적은 칸들의 차례다. 누가 적었는지는 차례의 규칙과 쉬는 차례를 따라 다시 두며 정한다.
//
// 풀이 프로그램: 자리마다 "둘 다 잘 두면 아이가 이기는가(1), 비기는가(0), 지는가(-1)"를 끝에서부터 따진다(가장 큰 수 견주기만 본다).
// 한 번 따진 자리는 적어 둔다. 적어 두는 이름에서는 옆에 빈칸이 없는 칸(더는 덩굴이 뻗지 않는 칸)을 돌과 같게 적고,
// 모든 수에서 같은 수를 빼 둔다(모든 수가 똑같이 커지거나 작아져도 누가 이기는지는 같다). 지름길 규칙은 쓰지 않는다.
// 테스트는 다른 방법(적어 두지 않고 모든 갈래를 끝까지 두어 보는 탐색)으로 작은 판을 다시 구해 견준다.
import { latestById } from './level.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 판의 크기(가로와 세로 모두 2~6칸) */
export const LIMITS = { min: 2, max: 6 };

/** 차례의 규칙 */
export const RULES = ['one', 'two'];

/** 칸에 적어 두는 돌의 값(덩굴의 수는 36을 넘지 않는다) */
export const STONE = 100;

/** 끝까지 둔 판이 이만큼 쌓이면 "왜 그럴까?"가 열린다(임시) */
export const WHY_AFTER = 2;

/**
 * 판을 두는 동안 한 번 따질 때(선생님의 수 하나, 끝난 판의 기록, 판을 시작할 때의 판정) 새로 적어 두는 자리의 위 끝.
 * 노트북에서 0.1초쯤(태블릿에서 0.5초쯤)이 되게 잡았다. 넘으면 그때까지 찾은 것과 몇 수 앞을 보는 셈으로 둔다.
 */
export const PLAY_BUDGET = 60000;

/** 직접 만든 판을 따질 때 적어 두는 자리의 위 끝(태블릿에서 몇 초 안) */
export const SOLVE_BUDGET = 250000;

/** 끝까지 따지지 못한 자리에서 선생님이 앞을 내다보는 수(자기 수와 아이의 수를 합쳐) */
export const LOOK_AHEAD = 3;

/** 선생님이 질 자리에서 수를 고를 때 아이의 대답을 따져 보는 횟수의 위 끝 */
export const LOSING_WORK = 400;

const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

/** 다른 사람 */
export const otherSide = (side) => (side === 'kid' ? 'teacher' : 'kid');

/** 한 차례에 적는 수의 수(두 번씩 두는 규칙의 첫 차례는 한 번) */
const fullTurn = (rule) => (rule === 'two' ? 2 : 1);

// ---- 판 ----

/** 옆 칸들(위, 아래, 왼쪽, 오른쪽) */
export function neighborsOf(w, h, cell) {
  const x = cell % w;
  const y = Math.floor(cell / w);
  const out = [];
  if (y > 0) out.push(cell - w);
  if (x > 0) out.push(cell - 1);
  if (x < w - 1) out.push(cell + 1);
  if (y < h - 1) out.push(cell + w);
  return out;
}

const neighborMemo = new Map();
function neighborTable(w, h) {
  const key = `${w}x${h}`;
  if (!neighborMemo.has(key)) neighborMemo.set(key, Array.from({ length: w * h }, (_, cell) => neighborsOf(w, h, cell)));
  return neighborMemo.get(key);
}

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  const { w, h, rule, stones, kid, teacher } = board;
  if (!whole(w, LIMITS.min, LIMITS.max) || !whole(h, LIMITS.min, LIMITS.max)) return 'size';
  if (!RULES.includes(rule)) return 'rule';
  const n = w * h;
  if (!Array.isArray(stones) || !stones.every((cell) => whole(cell, 0, n - 1))) return 'stones';
  if (stones.some((cell, at) => at > 0 && stones[at - 1] >= cell)) return 'stones';
  const used = new Set(stones);
  const vines = {};
  for (const [side, list] of [['kid', kid], ['teacher', teacher]]) {
    if (!Array.isArray(list) || list.length === 0) return side;
    const own = new Map();
    for (const item of list) {
      if (!Array.isArray(item) || item.length !== 2 || !whole(item[0], 0, n - 1) || !whole(item[1], 1, n)) return side;
      if (used.has(item[0])) return side;
      used.add(item[0]);
      own.set(item[0], item[1]);
    }
    if (list.some((item, at) => at > 0 && list[at - 1][0] >= item[0])) return side;
    vines[side] = own;
  }
  // 덩굴은 규칙대로 자란 모습이다: 1이 하나 있고, 1보다 큰 수 옆에는 그보다 1 작은 내 수가 있다
  const nb = neighborTable(w, h);
  for (const own of Object.values(vines)) {
    if ([...own.values()].filter((value) => value === 1).length !== 1) return 'vine';
    for (const [cell, value] of own) {
      if (value > 1 && !nb[cell].some((next) => own.get(next) === value - 1)) return 'vine';
    }
  }
  return null;
}

export function copyBoard(board) {
  return {
    w: board.w,
    h: board.h,
    rule: board.rule,
    stones: board.stones.slice(),
    kid: board.kid.map((item) => item.slice()),
    teacher: board.teacher.map((item) => item.slice()),
  };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 시드와 풀이 기록의 이름에 쓴다) */
export function boardKey(board) {
  const vine = (list) => list.map(([cell, value]) => `${cell}:${value}`).join('.');
  return `${board.w}x${board.h}:${board.rule}:${board.stones.join('.')}:${vine(board.kid)}:${vine(board.teacher)}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 빈 판: 아이의 1은 왼쪽 위 구석, 선생님의 1은 오른쪽 아래 구석 */
export function plainBoard(w, h, { rule = 'one', stones = [] } = {}) {
  return { w, h, rule, stones: stones.slice().sort((a, b) => a - b), kid: [[0, 1]], teacher: [[w * h - 1, 1]] };
}

/** 처음 모습이 빈 판(두 구석의 1만 있는 판)인가 */
export const isPlain = (board) => board.kid.length === 1 && board.teacher.length === 1 && board.kid[0][0] === 0 && board.kid[0][1] === 1 && board.teacher[0][0] === board.w * board.h - 1 && board.teacher[0][1] === 1;

/** 반 바퀴 돌린 칸(판의 한가운데를 중심으로 180도 돌린 자리) */
export const mirrorOf = (board, cell) => board.w * board.h - 1 - cell;

/** 반 바퀴 돌려도 제자리인 칸(가로와 세로가 모두 홀수인 판의 한가운데). 없으면 null */
export const centerOf = (board) => (board.w % 2 === 1 && board.h % 2 === 1 ? (board.w * board.h - 1) / 2 : null);

/**
 * 반 바퀴 돌려도 같은 판인가: 돌은 돌로, 아이의 수는 같은 선생님의 수로 간다.
 * center: 한가운데 칸이 있으면 그 칸이 비어 있는가(비어 있으면 따라 두기가 그 칸에서 막힌다)
 */
export function halfTurnOf(board) {
  const stones = new Set(board.stones);
  const kid = new Map(board.kid);
  const teacher = new Map(board.teacher);
  const same = board.stones.every((cell) => stones.has(mirrorOf(board, cell))) && board.kid.length === board.teacher.length && board.kid.every(([cell, value]) => teacher.get(mirrorOf(board, cell)) === value) && board.teacher.every(([cell, value]) => kid.get(mirrorOf(board, cell)) === value);
  const center = centerOf(board);
  return { same, openCenter: center !== null && !stones.has(center) && !kid.has(center) && !teacher.has(center) };
}

// ---- 두기 ----

/** 처음 모습의 칸들: 0 빈칸, STONE 돌, 아이의 수는 양수, 선생님의 수는 음수 */
function startCells(board) {
  const cells = new Array(board.w * board.h).fill(0);
  for (const cell of board.stones) cells[cell] = STONE;
  for (const [cell, value] of board.kid) cells[cell] = value;
  for (const [cell, value] of board.teacher) cells[cell] = -value;
  return cells;
}

/** p(1 아이, -1 선생님)가 적을 수 있는 칸과 적힐 수: [칸, 수, 칸, 수, …] */
function movesFor(cells, nb, p) {
  const out = [];
  for (let cell = 0; cell < cells.length; cell++) {
    if (cells[cell] !== 0) continue;
    let best = 0;
    for (const next of nb[cell]) {
      const v = cells[next];
      if (v === STONE) continue;
      const own = v * p;
      if (own > best) best = own;
    }
    if (best > 0) out.push(cell, best + 1);
  }
  return out;
}

function hasMove(cells, nb, p) {
  for (let cell = 0; cell < cells.length; cell++) {
    if (cells[cell] !== 0) continue;
    for (const next of nb[cell]) {
      const v = cells[next];
      if (v !== STONE && v * p > 0) return true;
    }
  }
  return false;
}

const sideOf = (p) => (p === 1 ? 'kid' : 'teacher');
const signOf = (side) => (side === 'kid' ? 1 : -1);

function maxOf(cells, p) {
  let best = 0;
  for (const v of cells) if (v !== STONE && v * p > best) best = v * p;
  return best;
}

/**
 * 둔 수들을 처음부터 다시 둔다.
 * @param {object} board
 * @param {'kid'|'teacher'} first 먼저 두는 사람
 * @param {number[]} trail 적은 칸들의 차례
 * @returns {{ok: boolean, cells: number[], grown: {cell: number, value: number, by: string, from: (number|null)}[], mover: (string|null), left: number,
 *   over: boolean, kidMax: number, teacherMax: number, skipped: (string|null), stuck: {kid: boolean, teacher: boolean}, turns: number}}
 *   ok      모두 둘 수 있는 수였는가(둘 수 없는 수를 만나면 그 앞까지의 모습이다)
 *   cells   칸마다의 값(0 빈칸, STONE 돌, 아이의 수는 양수, 선생님의 수는 음수)
 *   grown   적은 수들(적은 차례대로. by 누가, from 덩굴이 뻗어 나온 칸: 옆의 내 수 가운데 가장 큰 수가 있는 칸)
 *   mover   지금 적을 사람(끝났으면 null), left 그 사람이 이번 차례에 더 적을 수
 *   skipped 방금 적을 곳이 없어 차례를 쉰 사람(없으면 null). stuck 사람마다 지금 적을 곳이 없는가
 */
export function replay(board, first, trail) {
  const { w, h, rule } = board;
  const nb = neighborTable(w, h);
  const cells = startCells(board);
  let p = signOf(first);
  let left = 1;
  let skipped = null;
  let over = false;
  const settle = () => {
    skipped = null;
    if (hasMove(cells, nb, p)) return;
    if (!hasMove(cells, nb, -p)) {
      over = true;
      return;
    }
    skipped = sideOf(p);
    p = -p;
    left = fullTurn(rule);
  };
  settle();
  const grown = [];
  let ok = Array.isArray(trail);
  if (ok) {
    for (const cell of trail) {
      if (over || !Number.isInteger(cell) || cell < 0 || cell >= cells.length || cells[cell] !== 0) {
        ok = false;
        break;
      }
      let best = 0;
      let from = null;
      for (const next of nb[cell]) {
        const v = cells[next];
        if (v !== STONE && v * p > best) {
          best = v * p;
          from = next;
        }
      }
      if (best === 0) {
        ok = false;
        break;
      }
      cells[cell] = (best + 1) * p;
      grown.push({ cell, value: best + 1, by: sideOf(p), from });
      left -= 1;
      if (left === 0) {
        p = -p;
        left = fullTurn(rule);
      }
      settle();
    }
  }
  return {
    ok,
    cells,
    grown,
    mover: over ? null : sideOf(p),
    left: over ? 0 : left,
    over,
    kidMax: maxOf(cells, 1),
    teacherMax: maxOf(cells, -1),
    skipped,
    stuck: { kid: !hasMove(cells, nb, 1), teacher: !hasMove(cells, nb, -1) },
    turns: grown.length,
  };
}

/** 끝난 판에서 누가 이겼는가: 'kid' | 'teacher' | 'tie'(비김) */
export const winnerOf = (now) => (now.kidMax > now.teacherMax ? 'kid' : now.kidMax < now.teacherMax ? 'teacher' : 'tie');

/** 지금 적을 사람이 적을 수 있는 칸들(칸 번호 작은 것부터). 끝났으면 빈 목록 */
export function movesOf(board, first, trail) {
  const now = replay(board, first, trail);
  if (!now.ok || now.over) return [];
  const list = movesFor(now.cells, neighborTable(board.w, board.h), signOf(now.mover));
  return list.filter((_, at) => at % 2 === 0);
}

/** 그 칸에 지금 적을 수 있는가 */
export function canGrow(board, first, trail, cell) {
  return movesOf(board, first, trail).includes(cell);
}

/** 덩굴마다 뻗어 나온 칸(처음 모습의 수는 옆의 1 작은 수가 있는 칸 가운데 번호가 작은 것, 구석의 1은 null) */
export function stemsOf(board) {
  const nb = neighborTable(board.w, board.h);
  const out = [];
  for (const side of ['kid', 'teacher']) {
    const own = new Map(board[side]);
    for (const [cell, value] of board[side]) {
      const from = value > 1 ? (nb[cell].filter((next) => own.get(next) === value - 1).sort((a, b) => a - b)[0] ?? null) : null;
      out.push({ cell, value, by: side, from });
    }
  }
  return out;
}

// ---- 풀이 프로그램 ----

/** 따지는 자리가 위 끝을 넘었다 */
class OverBudget extends Error {}

/**
 * 판 하나의 풀이 프로그램. value(cells, kidMax, teacherMax, p, left)는 그 자리에서 둘 다 잘 두면 아이가 이기는지(1), 비기는지(0), 지는지(-1)다.
 * budget을 넘게 자리를 새로 적으면 OverBudget을 던진다.
 */
function makeSolver(board, budget = Infinity) {
  const { w, h, rule } = board;
  const n = w * h;
  const nb = neighborTable(w, h);
  const full = fullTurn(rule);
  const memo = new Map();

  function keyOf(cells, kidMax, teacherMax, p, left) {
    let lo = Math.min(kidMax, teacherMax);
    const live = new Array(n);
    for (let cell = 0; cell < n; cell++) {
      const v = cells[cell];
      if (v === 0 || v === STONE) {
        live[cell] = v;
        continue;
      }
      let open = false;
      for (const next of nb[cell]) {
        if (cells[next] === 0) {
          open = true;
          break;
        }
      }
      if (!open) {
        live[cell] = STONE;
        continue;
      }
      live[cell] = v;
      const a = v > 0 ? v : -v;
      if (a < lo) lo = a;
    }
    let key = '';
    for (let cell = 0; cell < n; cell++) {
      const v = live[cell];
      if (v === 0) key += '.';
      else if (v === STONE) key += '#';
      else key += String.fromCharCode(v > 0 ? 64 + v - lo : 128 - v - lo);
    }
    return `${key}|${kidMax - lo},${teacherMax - lo},${p},${left}`;
  }

  function value(cells, kidMax, teacherMax, p, left) {
    const key = keyOf(cells, kidMax, teacherMax, p, left);
    const known = memo.get(key);
    if (known !== undefined) return known;
    const moves = movesFor(cells, nb, p);
    let result;
    if (moves.length === 0) {
      if (!hasMove(cells, nb, -p)) result = Math.sign(kidMax - teacherMax);
      else result = value(cells, kidMax, teacherMax, -p, full);
    } else {
      result = -2 * p;
      for (let at = 0; at < moves.length; at += 2) {
        const cell = moves[at];
        const v = moves[at + 1];
        cells[cell] = v * p;
        const k = p === 1 && v > kidMax ? v : kidMax;
        const t = p === -1 && v > teacherMax ? v : teacherMax;
        const r = left > 1 ? value(cells, k, t, p, left - 1) : value(cells, k, t, -p, full);
        cells[cell] = 0;
        if (p === 1 ? r > result : r < result) result = r;
        if (result === p) break;
      }
    }
    memo.set(key, result);
    if (memo.size > budget) throw new OverBudget();
    return result;
  }

  /** replay의 모습에서 따진다(끝났으면 누가 이겼는지) */
  function at(now) {
    if (now.over) return Math.sign(now.kidMax - now.teacherMax);
    return value(now.cells.slice(), now.kidMax, now.teacherMax, signOf(now.mover), now.left);
  }
  return { at, size: () => memo.size };
}

/** 판마다의 풀이 기록(끝까지 따져도 되는 판에서 쓴다). 판이 바뀌면 앞의 것은 버린다(기억을 아낀다) */
const solvers = new Map();

function solverOf(board) {
  const key = boardKey(board);
  if (!solvers.has(key)) {
    if (solvers.size >= 2) solvers.delete(solvers.keys().next().value);
    solvers.set(key, makeSolver(board));
  }
  return solvers.get(key);
}

/** 한 수 적은 뒤의 모습(replay의 값을 고치지 않고 새로 만든다) */
function afterMove(board, now, cell) {
  return replayFrom(board, now, cell);
}

/** now에서 cell에 적은 뒤의 모습. replay와 같은 셈을 한 수만 한다 */
function replayFrom(board, now, cell) {
  const { w, h, rule } = board;
  const nb = neighborTable(w, h);
  const cells = now.cells.slice();
  let p = signOf(now.mover);
  let left = now.left;
  let best = 0;
  for (const next of nb[cell]) {
    const v = cells[next];
    if (v !== STONE && v * p > best) best = v * p;
  }
  cells[cell] = (best + 1) * p;
  left -= 1;
  if (left === 0) {
    p = -p;
    left = fullTurn(rule);
  }
  let over = false;
  if (!hasMove(cells, nb, p)) {
    if (!hasMove(cells, nb, -p)) over = true;
    else {
      p = -p;
      left = fullTurn(rule);
    }
  }
  return { cells, mover: over ? null : sideOf(p), left: over ? 0 : left, over, kidMax: maxOf(cells, 1), teacherMax: maxOf(cells, -1) };
}

/**
 * 이 자리에서 둘 다 잘 두면 아이가 이기는가(1), 비기는가(0), 지는가(-1). 끝난 자리면 그 판의 결과다.
 * budget을 주면 새 풀이 기록으로 그만큼만 따지고, 넘으면 null(모른다)을 돌려준다.
 */
export function valueAt(board, first, trail, { budget = Infinity } = {}) {
  const now = replay(board, first, trail);
  if (!now.ok) return null;
  if (budget === Infinity) return solverOf(board).at(now);
  try {
    return makeSolver(board, budget).at(now);
  } catch (error) {
    if (error instanceof OverBudget) return null;
    throw error;
  }
}

/**
 * 지금 적을 사람의 수마다, 적은 뒤에 둘 다 잘 두면 아이가 이기는지(1, 0, -1). [{ cell, value }](칸 번호 작은 것부터)
 * budget을 넘으면 null이다.
 */
export function moveValues(board, first, trail, { budget = Infinity } = {}) {
  const now = replay(board, first, trail);
  if (!now.ok || now.over) return [];
  const solver = budget === Infinity ? solverOf(board) : makeSolver(board, budget);
  try {
    return movesOf(board, first, trail).map((cell) => ({ cell, value: solver.at(afterMove(board, now, cell)) }));
  } catch (error) {
    if (error instanceof OverBudget) return null;
    throw error;
  }
}

/**
 * 판을 푼다: 먼저 두는 사람(first)을 정했을 때 둘 다 잘 두면 아이가 이기는가(1), 비기는가(0), 지는가(-1)와
 * 먼저 두는 사람의 첫 수 가운데 그 결과를 지키는 수의 수와 하나.
 * @returns {{complete: boolean, value: (number|null), moves: number, keeps: (number|null), move: (number|null), positions: number}}
 *   complete가 거짓이면 위 끝을 넘어 다 따지지 못했다(value가 null)
 */
export function solve(board, first, { budget = Infinity } = {}) {
  const now = replay(board, first, []);
  const moves = now.over ? [] : movesOf(board, first, []);
  const solver = budget === Infinity ? solverOf(board) : makeSolver(board, budget);
  try {
    const value = solver.at(now);
    let keeps = 0;
    let move = null;
    for (const cell of moves) {
      if (solver.at(afterMove(board, now, cell)) === value) {
        keeps += 1;
        if (move === null) move = cell;
      }
    }
    return { complete: true, value, moves: moves.length, keeps, move, positions: solver.size() };
  } catch (error) {
    if (!(error instanceof OverBudget)) throw error;
    return { complete: false, value: null, moves: moves.length, keeps: null, move: null, positions: solver.size() };
  }
}

/**
 * 자리마다 둘 다 잘 두면 어떻게 되는가: 아이가 먼저 둘 때(first)와 나중에 둘 때(second), 아이 쪽에서 본 값(1, 0, -1).
 * 다 따지지 못한 쪽은 null이다. 먼저 둘 때를 다 따지지 못했으면 나중에 둘 때는 따지지 않는다(기다리는 시간을 줄인다).
 */
export function seatValues(board, { budget = Infinity } = {}) {
  const first = solve(board, 'kid', { budget }).value;
  return { first, second: first === null ? null : solve(board, 'teacher', { budget }).value };
}

/**
 * 아이가 먼저 둘지(order: 'first' | 'second')로, 둘 다 잘 두면 아이가 어떻게 되는가: 'win' | 'tie' | 'lose' | null(모른다)
 */
export function seatOutcome(seats, order) {
  const value = seats ? seats[order] : null;
  if (value === null || value === undefined) return null;
  return value > 0 ? 'win' : value < 0 ? 'lose' : 'tie';
}

// ---- 선생님(컴퓨터)과 두기 ----

/**
 * 몇 수 앞을 보는 셈에 쓰는 어림값(아이 쪽에서 본 값, 클수록 아이에게 좋다).
 * 빈칸마다 어느 덩굴이 먼저 닿는지(옆으로 몇 칸 가야 하는지) 세어, 먼저 닿는 빈칸의 수를 그 덩굴이 더 키울 수 있는 길이로 친다.
 * 이것은 어림이다. 이 값으로 둔 수가 가장 좋은 수라고 말하지 않는다.
 */
function guess(board, state) {
  const { w, h } = board;
  const nb = neighborTable(w, h);
  const { cells } = state;
  const n = cells.length;
  const reach = (p) => {
    const dist = new Array(n).fill(Infinity);
    const queue = [];
    for (let cell = 0; cell < n; cell++) {
      const v = cells[cell];
      if (v !== STONE && v * p > 0) {
        dist[cell] = 0;
        queue.push(cell);
      }
    }
    for (let at = 0; at < queue.length; at++) {
      const cell = queue[at];
      for (const next of nb[cell]) {
        if (cells[next] !== 0 || dist[next] !== Infinity) continue;
        dist[next] = dist[cell] + 1;
        queue.push(next);
      }
    }
    return dist;
  };
  const kid = reach(1);
  const teacher = reach(-1);
  let kidRoom = 0;
  let teacherRoom = 0;
  for (let cell = 0; cell < n; cell++) {
    if (cells[cell] !== 0) continue;
    if (kid[cell] < teacher[cell]) kidRoom += 1;
    else if (teacher[cell] < kid[cell]) teacherRoom += 1;
  }
  // 옆에 빈칸이 있는 내 수 가운데 가장 큰 수(덩굴이 거기서부터 뻗는다)
  const liveMax = (p) => {
    let best = 0;
    for (let cell = 0; cell < n; cell++) {
      const v = cells[cell] * p;
      if (cells[cell] === STONE || v <= best) continue;
      if (nb[cell].some((next) => cells[next] === 0)) best = v;
    }
    return best;
  };
  const kidGuess = Math.max(state.kidMax, liveMax(1) + kidRoom);
  const teacherGuess = Math.max(state.teacherMax, liveMax(-1) + teacherRoom);
  if (state.over) return 1000 * Math.sign(state.kidMax - state.teacherMax) + (state.kidMax - state.teacherMax);
  return kidGuess - teacherGuess + (kidRoom - teacherRoom) / 100;
}

/** 몇 수 앞까지 두어 보고 어림값으로 견준다(아이 쪽에서 본 값) */
function lookAhead(board, state, depth) {
  if (state.over || depth === 0) return guess(board, state);
  const nb = neighborTable(board.w, board.h);
  const p = signOf(state.mover);
  const moves = movesFor(state.cells, nb, p);
  let best = -Infinity * p;
  for (let at = 0; at < moves.length; at += 2) {
    const r = lookAhead(board, replayFrom(board, state, moves[at]), depth - 1);
    if (p === 1 ? r > best : r < best) best = r;
  }
  return best;
}

/**
 * 컴퓨터(선생님)가 적을 칸. 따질 때마다 새 풀이 기록을 쓰고 새로 적는 자리를 budget개까지만 둔다(같은 자리에서는 늘 같은 수가 나온다).
 *   - 다 따졌으면: 가장 좋은 결과(선생님이 이기는 수, 없으면 비기는 수)를 지키는 수 가운데서 시드 난수로 고른다.
 *     모든 수가 지는 수면(질 자리) 아이의 이기는 대답이 가장 적게 남는 수(대답은 LOSING_WORK번까지)
 *   - 다 따지지 못했으면: 지는 수로 밝혀진 것을 빼고 LOOK_AHEAD수 앞을 보는 어림값이 가장 좋은 수. 이때는 가장 좋은 수라고 말하지 않는다
 * 더 둘 수 없거나 선생님 차례가 아니면 null.
 */
export function pickMove(board, first, trail, rng, { budget = PLAY_BUDGET } = {}) {
  const now = replay(board, first, trail);
  if (!now.ok || now.over || now.mover !== 'teacher') return null;
  const cells = movesOf(board, first, trail);
  const solver = makeSolver(board, budget);
  const entries = cells.map((cell) => ({ cell, next: afterMove(board, now, cell), value: null }));
  let stopped = false;
  try {
    for (const entry of entries) entry.value = solver.at(entry.next);
  } catch (error) {
    if (!(error instanceof OverBudget)) throw error;
    stopped = true;
  }
  const pick = (list) => list[randInt(rng, 0, list.length - 1)].cell;
  if (!stopped) {
    const best = Math.min(...entries.map((entry) => entry.value));
    const keep = entries.filter((entry) => entry.value === best);
    if (best < 1) return pick(keep);
    // 질 자리: 아이의 이기는 대답이 가장 적게 남는 수
    let chosen = null;
    let fewest = Infinity;
    let work = 0;
    for (const entry of entries) {
      if (work >= LOSING_WORK) break;
      const replies = entry.next.over || entry.next.mover !== 'kid' ? [] : movesFor(entry.next.cells, neighborTable(board.w, board.h), 1).filter((_, at) => at % 2 === 0);
      let count = 0;
      try {
        for (const reply of replies) {
          work += 1;
          if (solver.at(replayFrom(board, entry.next, reply)) === 1) count += 1;
        }
      } catch (error) {
        if (!(error instanceof OverBudget)) throw error;
        break;
      }
      if (count < fewest) {
        fewest = count;
        chosen = entry.cell;
      }
    }
    return chosen ?? pick(entries);
  }
  // 다 따지지 못했다: 지는 수로 밝혀진 것을 빼고 몇 수 앞을 보는 어림값으로 고른다
  const known = entries.filter((entry) => entry.value !== null);
  const winning = known.filter((entry) => entry.value === -1);
  if (winning.length > 0) return pick(winning);
  const open = entries.filter((entry) => entry.value === null || entry.value < 1);
  const list = open.length > 0 ? open : entries;
  let best = Infinity;
  let keep = [];
  for (const entry of list) {
    const score = entry.value === 0 ? -0.5 : lookAhead(board, entry.next, LOOK_AHEAD - 1);
    if (score < best - 1e-9) {
      best = score;
      keep = [entry];
    } else if (Math.abs(score - best) <= 1e-9) keep.push(entry);
  }
  return pick(keep);
}

/**
 * 선생님의 다음 칸. 같은 (단계, 판 번호, 먼저 두는 사람, 지금까지 둔 수들)이면 늘 같은 칸에 적는다.
 * 직접 만든 판과 작은 판은 판 번호가 없으므로 판의 모습을 시드로 쓴다.
 */
export function teacherMove(board, first, trail, { level = null, seed = null } = {}) {
  const rng = createRng(seedFrom('vine-move', level ?? 'make', seed ?? boardKey(board), first, trail.join(',')));
  return pickMove(board, first, trail, rng);
}

/**
 * 아이가 지킬 수 있던 결과를 놓친 수. 몇 번째 수인지(1부터)의 목록이다(그 수 앞의 값보다 뒤의 값이 나빠진 수).
 * budget을 주면 새 풀이 기록 하나로 그만큼만 따지고, 넘으면 null(모른다. 기록에 적지 않는다)을 돌려준다.
 */
export function slipsOf(board, first, trail, { budget = Infinity } = {}) {
  const solver = budget === Infinity ? solverOf(board) : makeSolver(board, budget);
  const slips = [];
  try {
    for (let index = 0; index < trail.length; index++) {
      const before = replay(board, first, trail.slice(0, index));
      if (!before.ok || before.over) break;
      if (before.mover !== 'kid') continue;
      const after = replay(board, first, trail.slice(0, index + 1));
      if (!after.ok) break;
      if (solver.at(after) < solver.at(before)) slips.push(index + 1);
    }
  } catch (error) {
    if (error instanceof OverBudget) return null;
    throw error;
  }
  return slips;
}

// ---- 지난 기록: "왜 그럴까?"가 열리는 때, 연달아 진 판 ----

/** 끝까지 둔 판들(오래된 것부터). 이긴 판, 진 판, 비긴 판이 모두 들어간다. 작은 판(곁판)은 세지 않는다 */
function finishedRounds(records) {
  if (!Array.isArray(records)) return [];
  return latestById(records).filter((record) => record.kind === 'round' && record.format === 'vine' && record.side !== true && record.outcome === 'solved');
}

/** 끝까지 둔 판의 수 */
export function finishedCount(records) {
  return finishedRounds(records).length;
}

/** "왜 그럴까?"를 열어도 되는가: 판을 WHY_AFTER판 끝까지 둔 뒤에 열린다(임시) */
export function whyOpen(records) {
  return finishedCount(records) >= WHY_AFTER;
}

/** 맨 뒤에서부터 연달아 진 판의 수. 화면에 보여 주지 않는다. 자리를 바꿔 보기를 권할 때만 쓴다 */
export function lostStreak(records) {
  const games = finishedRounds(records);
  let streak = 0;
  while (streak < games.length && games[games.length - 1 - streak].winner === 'teacher') streak += 1;
  return streak;
}
