// 뛰어넘어 없애기: 판(구멍이 뚫린 모눈 모양), 뛰어넘기, 세 가지 무늬의 말 수, 풀이 프로그램. 순수 함수만 둔다.
//
// 판은 { rows, target, pick }이다.
//   rows    줄마다의 글자. 'o'는 말이 꽂힌 구멍, '_'는 빈 구멍, '.'는 구멍이 없는 자리다. 줄의 길이는 모두 같다(1~8줄, 1~8칸).
//   target  마지막 말이 남아야 하는 구멍 [줄, 칸]. 없으면 null(어디에 남아도 된다)
//   pick    처음 빈칸을 아이가 고르는 판인가. 그러면 rows에 빈 구멍이 없고, 처음에 구멍 하나를 눌러 말을 뺀다
// 뛰어넘기: 말 하나가 가로나 세로로 바로 옆의 말을 뛰어넘어 그 건너편의 빈 구멍으로 간다. 뛰어넘긴 말은 판에서 빠진다.
//   대각선으로는 뛰지 않는다. 그래서 한 번 뛸 때마다 말이 하나씩 줄어든다.
// 끝: 말이 하나만 남는다(target이 있으면 그 구멍에).
//
// 지금 모습은 말이 꽂힌 구멍의 묶음(비트)으로 적는다. 구멍은 위에서 아래로, 왼쪽에서 오른쪽으로 0번부터 센다(MAX_HOLES개까지).
//
// 세 가지 무늬: 구멍마다 (줄 + 칸)을 3으로 나눈 나머지로 무늬를 정한다(0 동그라미, 1 세모, 2 네모).
//   한 줄로 붙은 세 구멍은 무늬가 셋 다 다르다. 그래서 한 번 뛸 때마다 세 무늬의 말 수가 모두 하나씩 바뀐다(둘은 하나 줄고 하나는 하나 는다).
//   세 수가 짝수인지 홀수인지가 늘 함께 바뀌므로, 끝에 말 하나가 남을 수 있는 무늬가 처음부터 정해진다(blockOf).
//   이 까닭으로 안 되는 판만 사다리에 안 되는 판으로 낸다. 까닭은 "왜 그럴까?"에서만 말한다.

/** 판의 줄과 칸의 위 끝 */
export const MAX_SIDE = 8;
/** 구멍 수의 위 끝(사다리의 판). 비트 묶음이 32비트 정수에 들어간다 */
export const MAX_HOLES = 30;
/** 직접 만들기의 모눈과 구멍 수의 위 끝 */
export const MAKE_ROWS = 6;
export const MAKE_COLS = 6;
export const MAKE_MAX = 20;
/** 무늬의 수 */
export const PATTERNS = 3;

const DIRS = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export const copyBoard = (board) => ({ rows: board.rows.slice(), target: board.target ? [...board.target] : null, pick: board.pick === true });
export const boardKey = (board) => `${board.rows.join('/')}|${board.target ? board.target.join(',') : '-'}|${board.pick ? 1 : 0}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 구멍의 무늬(0 동그라미, 1 세모, 2 네모) */
export const patternAt = (r, c) => (r + c) % PATTERNS;

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !Array.isArray(board.rows)) return 'shape';
  const { rows } = board;
  if (rows.length < 1 || rows.length > MAX_SIDE) return 'shape';
  const width = rows[0]?.length;
  if (typeof width !== 'number' || width < 1 || width > MAX_SIDE) return 'shape';
  if (!rows.every((row) => typeof row === 'string' && row.length === width && /^[o_.]+$/.test(row))) return 'shape';
  const holes = rows.join('').replace(/\./g, '').length;
  const pegs = rows.join('').replace(/[^o]/g, '').length;
  if (holes < 2 || holes > MAX_HOLES) return 'holes';
  if (typeof board.pick !== 'boolean' && board.pick !== undefined) return 'shape';
  if (board.pick === true) {
    if (pegs !== holes) return 'pick';
  } else if (pegs < 1 || pegs === holes) return 'empty';
  if (board.target !== null && board.target !== undefined) {
    const t = board.target;
    if (!Array.isArray(t) || t.length !== 2 || !t.every(Number.isInteger)) return 'target';
    if (rows[t[0]]?.[t[1]] === undefined || rows[t[0]][t[1]] === '.') return 'target';
  }
  return null;
}

const cache = new Map();
/**
 * 판의 생김새: 구멍의 자리, 자리 → 구멍 번호, 뛰어넘기 목록(어디서, 무엇을 넘어, 어디로).
 * 같은 생김새는 한 번만 따진다.
 */
export function layout(board) {
  const shapeKey = board.rows.map((row) => row.replace(/[o_]/g, 'x')).join('/');
  if (!cache.has(shapeKey)) {
    if (cache.size > 400) cache.clear();
    const rows = board.rows.length;
    const cols = board.rows[0].length;
    const cells = [];
    const index = board.rows.map(() => new Array(cols).fill(-1));
    board.rows.forEach((row, r) => {
      for (let c = 0; c < cols; c++) {
        if (row[c] === '.') continue;
        index[r][c] = cells.length;
        cells.push([r, c]);
      }
    });
    const jumps = [];
    cells.forEach(([r, c], from) => {
      for (const [dr, dc] of DIRS) {
        const over = index[r + dr]?.[c + dc] ?? -1;
        const to = index[r + 2 * dr]?.[c + 2 * dc] ?? -1;
        if (over >= 0 && to >= 0) jumps.push({ from, over, to });
      }
    });
    cache.set(shapeKey, { rows, cols, cells, index, jumps, patterns: cells.map(([r, c]) => patternAt(r, c)) });
  }
  return cache.get(shapeKey);
}

// 구멍이 MAX_HOLES(30)개까지라 묶음은 늘 0 이상 2의 30제곱 미만이다. 비트 연산을 그대로 쓴다.
const bit = (at) => 1 << at;
/** 묶음에 그 구멍이 있는가 */
export const has = (state, at) => ((state >> at) & 1) === 1;
/** 말의 수 */
export function pegCount(state) {
  let s = state - ((state >> 1) & 0x55555555);
  s = (s & 0x33333333) + ((s >> 2) & 0x33333333);
  return Math.imul((s + (s >> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** 판의 처음 모습(말이 꽂힌 구멍의 묶음). 고르는 판은 모든 구멍에 말이 있다 */
export function startState(board) {
  const { cells } = layout(board);
  let state = 0;
  cells.forEach(([r, c], at) => {
    if (board.rows[r][c] === 'o') state += bit(at);
  });
  return state;
}

/** 구멍 번호의 목록 → 묶음 */
export const stateOf = (list) => list.reduce((total, at) => total + bit(at), 0);
/** 묶음 → 구멍 번호의 목록 */
export function holesIn(state, count) {
  const list = [];
  for (let at = 0; at < count; at++) if (has(state, at)) list.push(at);
  return list;
}

/** 지금 모습에서 할 수 있는 뛰어넘기 */
export const movesFrom = (board, state) => layout(board).jumps.filter((jump) => has(state, jump.from) && has(state, jump.over) && !has(state, jump.to));
/** 뛰어넘은 뒤의 모습 */
export const applyJump = (state, jump) => (state & ~(bit(jump.from) | bit(jump.over))) | bit(jump.to);

/** 구멍 번호(줄, 칸에서) */
export const holeAt = (board, r, c) => layout(board).index[r]?.[c] ?? -1;
/** 마지막 말이 남아야 하는 구멍의 번호. 없으면 -1 */
export const targetHole = (board) => (board.target ? holeAt(board, board.target[0], board.target[1]) : -1);

/**
 * 아이가 고른 말(from)을 고른 구멍(to)으로 뛰게 해 본다.
 * 되면 { jump }, 안 되면 { why }:
 *   'no-peg'(고른 구멍에 말이 없다) 'same'(같은 구멍) 'not-empty'(가려는 구멍에 말이 있다) 'not-line'(가로나 세로로 두 칸 떨어진 구멍이 아니다)
 *   'no-over'(사이에 뛰어넘을 말이 없다)
 */
export function tryJump(board, state, from, to) {
  const { cells } = layout(board);
  if (!has(state, from)) return { why: 'no-peg' };
  if (from === to) return { why: 'same' };
  if (has(state, to)) return { why: 'not-empty' };
  const [r1, c1] = cells[from];
  const [r2, c2] = cells[to];
  const lined = (r1 === r2 && Math.abs(c1 - c2) === 2) || (c1 === c2 && Math.abs(r1 - r2) === 2);
  if (!lined) return { why: 'not-line' };
  const over = holeAt(board, (r1 + r2) / 2, (c1 + c2) / 2);
  if (over < 0 || !has(state, over)) return { why: 'no-over' };
  return { jump: { from, over, to } };
}

/** 무늬마다의 말 수 [동그라미, 세모, 네모] */
export function patternCounts(board, state) {
  const { patterns } = layout(board);
  const counts = [0, 0, 0];
  patterns.forEach((pattern, at) => {
    if (has(state, at)) counts[pattern] += 1;
  });
  return counts;
}

/**
 * 세 가지 무늬로 보아 끝에 말 하나가 남을 수 없는가.
 * 한 번 뛸 때마다 세 수가 모두 하나씩 바뀌므로, 세 수의 짝홀 차이는 그대로다.
 * 끝(말 하나가 무늬 k에)의 수는 k만 1이고 나머지는 0이다. 그래서 (지금 수 − 끝의 수)의 짝홀이 셋 다 같아야 닿을 수 있다.
 * @returns {null | 'all'(어디에도 하나만 남지 않는다) | 'target'(표시한 구멍에는 남지 않는다)}
 */
export function blockOf(board, state) {
  const counts = patternCounts(board, state);
  const allowed = allowedPatterns(counts);
  if (allowed.length === 0) return 'all';
  const goal = targetHole(board);
  if (goal >= 0 && !allowed.includes(layout(board).patterns[goal])) return 'target';
  return null;
}

/** 무늬마다의 말 수로 보아 마지막 말 하나가 남을 수 있는 무늬들 */
export function allowedPatterns(counts) {
  const list = [];
  for (let k = 0; k < PATTERNS; k++) {
    const rest = counts.map((value, at) => Math.abs(value - (at === k ? 1 : 0)) % 2);
    if (rest.every((value) => value === rest[0])) list.push(k);
  }
  return list;
}

/** 끝났는가: 말이 하나이고, 표시한 구멍이 있으면 그 구멍에 있다 */
export function isGoal(board, state) {
  if (pegCount(state) !== 1) return false;
  const goal = targetHole(board);
  return goal < 0 || has(state, goal);
}

/**
 * 한 모습에서 끝까지 갈 수 있는지 찾는다(깊이 우선, 막힌 모습은 적어 둔다).
 * @returns {{ path: object[] | null, seen: number }} path는 뛰어넘기의 차례, 안 되면 null. seen은 막혔다고 적은 모습의 수
 */
export function searchFrom(board, state) {
  const { jumps } = layout(board);
  const goal = targetHole(board);
  const dead = new Set();
  const path = [];
  const deep = (s) => {
    if (pegCount(s) === 1) return goal < 0 || has(s, goal);
    if (dead.has(s)) return false;
    for (const jump of jumps) {
      if (!has(s, jump.from) || !has(s, jump.over) || has(s, jump.to)) continue;
      path.push(jump);
      if (deep(applyJump(s, jump))) return true;
      path.pop();
    }
    dead.add(s);
    return false;
  };
  const found = deep(state);
  return { path: found ? path.slice() : null, seen: dead.size };
}

/**
 * 한 모습에서 갈 수 있는 모든 모습을 차례로 펼친다(말 수가 하나씩 줄어드는 층마다).
 * @returns {{ states: number, finals: number[], fewest: number }} 모습의 수(처음 모습 포함), 말 하나가 남을 수 있는 구멍들, 가장 적게 남는 말 수
 */
export function explore(board, state) {
  const { jumps, cells } = layout(board);
  let layer = new Set([state]);
  let states = 1;
  let fewest = pegCount(state);
  const finals = new Set();
  while (layer.size > 0) {
    const next = new Set();
    for (const s of layer) {
      let moved = false;
      for (const jump of jumps) {
        if (!has(s, jump.from) || !has(s, jump.over) || has(s, jump.to)) continue;
        moved = true;
        next.add(applyJump(s, jump));
      }
      if (!moved) {
        const n = pegCount(s);
        if (n < fewest) fewest = n;
        if (n === 1) finals.add(holesIn(s, cells.length)[0]);
      }
    }
    states += next.size;
    layer = next;
  }
  return { states, finals: [...finals].sort((a, b) => a - b), fewest };
}

/**
 * 판을 푼다.
 *   고르는 판: 구멍마다 그 구멍을 빈칸으로 시작해 보고, 끝까지 갈 수 있는 구멍들(starts)을 모은다.
 *   다른 판: 세 가지 무늬로 막혀 있으면 찾지 않고 그 까닭('all' | 'target')을 낸다. 아니면 깊이 우선으로 찾는다.
 * @returns {{ possible: boolean, path: object[] | null, block: null | 'all' | 'target', starts: number[] | null, start: number | null }}
 *   path: 끝까지 가는 뛰어넘기의 차례(고르는 판은 start를 빈칸으로 한 뒤의 것), block: 무늬로 안 되는 까닭(안 되는데 null이면 모두 해 보아야 아는 판)
 */
export function solve(board) {
  if (board.pick) {
    const full = startState(board);
    const { cells } = layout(board);
    const starts = [];
    let first = null;
    cells.forEach((_, at) => {
      const s = full - bit(at);
      if (blockOf(board, s) !== null) return;
      const found = searchFrom(board, s);
      if (found.path) {
        starts.push(at);
        if (first === null) first = { start: at, path: found.path };
      }
    });
    return { possible: starts.length > 0, path: first ? first.path : null, block: null, starts, start: first ? first.start : null };
  }
  const state = startState(board);
  const block = blockOf(board, state);
  if (block) return { possible: false, path: null, block, starts: null, start: null };
  const found = searchFrom(board, state);
  return { possible: found.path !== null, path: found.path, block: null, starts: null, start: null };
}

/** 뛰어넘기를 차례로 한 뒤의 모습들(처음 모습 포함) */
export function replay(board, state, jumps) {
  const list = [state];
  let s = state;
  for (const jump of jumps) {
    s = applyJump(s, jump);
    list.push(s);
  }
  return list;
}

/** 묶음을 판의 글자로(풀이 그림과 테스트에서 쓴다) */
export function rowsOf(board, state) {
  const { cells } = layout(board);
  const grid = board.rows.map((row) => row.split('').map((ch) => (ch === '.' ? '.' : '_')));
  cells.forEach(([r, c], at) => {
    if (has(state, at)) grid[r][c] = 'o';
  });
  return grid.map((row) => row.join(''));
}

/** 구멍 수 */
export const holeCount = (board) => layout(board).cells.length;
