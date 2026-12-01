// 다섯 칸 조각으로 직사각형의 판과 풀이. 순수 함수만 둔다.
// 판: { w: 가로 칸 수, h: 세로 칸 수, pieces: 아이가 놓을 조각의 종류들(쟁반에 놓이는 차례), fixed: 미리 놓아 둔 조각들 [{ kind, cells }] }
//   판은 늘 가로 w칸, 세로 h칸의 직사각형이다. 칸 번호는 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다.
//   조각은 다섯 칸 조각 열두 가지다. 한 판에 같은 종류는 한 번씩만 쓴다(쟁반의 조각과 미리 놓아 둔 조각을 모두 합쳐서).
//   칸 수는 늘 (쟁반의 조각 수 + 미리 놓아 둔 조각 수) × 5다. 조각은 돌리고 뒤집어 놓을 수 있다(놓이는 모양은 모두 63가지).
// 물음: 쟁반의 조각을 모두 한 번씩 놓아 판의 빈칸을 빈틈없이, 겹치지 않게 덮을 수 있을까.
//
// 풀이: 아직 덮지 않은 칸 가운데 맨 앞의 칸(위 줄부터 읽어서)을 덮는 조각을 차례로 놓아 보는 되짚기다.
//   칸마다 "그 칸이 맨 앞 칸인 자리"를 미리 늘어놓아 두고, 남은 종류는 비트로 센다.
//   "끝까지 될까?"는 지금 놓인 조각을 그대로 두고 이 되짚기로 한 가지라도 끝까지 덮이는지 본다.
//
// 끝까지 안 되는 까닭(아이가 볼 수 있는 것부터 차례로 본다):
//   hole   빈칸이 조각에 막혀 갈라진 덩어리 가운데 칸 수가 5로 나누어떨어지지 않는 것이 있다(세어 보면 보인다)
//   nofit  남은 조각 가운데 빈칸 어디에도 들어가지 않는 조각이 있다(조각을 대 보면 보인다)
//   tried  위의 것이 아닌데 안 된다. 모든 경우를 해 보아야 안다

/** 조각의 종류(쟁반에 놓이는 차례). 글자는 코드 안의 이름일 뿐이고 화면에는 대본의 이름이 나온다 */
export const KINDS = ['i', 'l', 'p', 'u', 'v', 't', 'y', 'n', 'z', 'w', 'f', 'x'];

/** 판의 가로와 세로의 위 끝(1180×820 화면에서 칸이 44픽셀을 넘는 크기) */
export const MAX_W = 10;
export const MAX_H = 6;

/** 조각마다 처음 모양(왼쪽 위가 0, 0인 칸들) */
const BASE = {
  i: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  l: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]],
  p: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
  u: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  v: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  t: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
  y: [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1]],
  n: [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1]],
  z: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]],
  w: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]],
  f: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
  x: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
};

/** 칸들을 왼쪽 위로 붙이고 읽는 차례(위 줄부터)로 줄 세운다 */
export function normalize(cells) {
  const mx = Math.min(...cells.map(([x]) => x));
  const my = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** 시계 방향으로 90도 돌린 모양 */
export const rotate = (cells) => normalize(cells.map(([x, y]) => [-y, x]));
/** 좌우로 뒤집은 모양 */
export const mirror = (cells) => normalize(cells.map(([x, y]) => [-x, y]));

const keyOf = (cells) => cells.map(([x, y]) => `${x},${y}`).join(' ');

/** 쟁반의 조각 하나가 지금 놓인 모양: 뒤집고(flip) 시계 방향으로 turn번 돌린 것 */
export function shapeOf(kind, turn = 0, flip = false) {
  let cells = normalize(BASE[kind]);
  if (flip) cells = mirror(cells);
  for (let i = 0; i < ((turn % 4) + 4) % 4; i++) cells = rotate(cells);
  return cells;
}

/** 종류마다 놓일 수 있는 서로 다른 모양들 */
export const ORIENTS = Object.fromEntries(
  KINDS.map((kind) => {
    const seen = new Map();
    for (const flip of [false, true]) for (let turn = 0; turn < 4; turn++) {
      const cells = shapeOf(kind, turn, flip);
      if (!seen.has(keyOf(cells))) seen.set(keyOf(cells), cells);
    }
    return [kind, [...seen.values()]];
  }),
);

/** 칸 번호들이 그 종류의 조각 모양인가 */
export function isShape(kind, w, cells) {
  if (!KINDS.includes(kind) || !Array.isArray(cells) || cells.length !== 5) return false;
  if (!cells.every((cell) => Number.isInteger(cell) && cell >= 0)) return false;
  const key = keyOf(normalize(cells.map((cell) => [cell % w, Math.floor(cell / w)])));
  return ORIENTS[kind].some((shape) => keyOf(shape) === key);
}

/** 판에 쓰이는 모든 종류(쟁반의 조각과 미리 놓아 둔 조각) */
export const allKinds = (board) => [...board.fixed.map((item) => item.kind), ...board.pieces];

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { w, h, pieces, fixed } = board;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > MAX_W || h > MAX_H) return 'size';
  if (!Array.isArray(pieces) || pieces.length < 1 || !pieces.every((kind) => KINDS.includes(kind))) return 'pieces';
  if (!Array.isArray(fixed)) return 'fixed';
  const busy = new Set();
  for (const item of fixed) {
    if (!item || typeof item !== 'object' || !isShape(item.kind, w, item.cells)) return 'fixed';
    if (!item.cells.every((cell) => cell < w * h) || item.cells.some((cell, at) => at > 0 && item.cells[at - 1] >= cell)) return 'fixed';
    for (const cell of item.cells) {
      if (busy.has(cell)) return 'fixed';
      busy.add(cell);
    }
  }
  const kinds = allKinds(board);
  if (new Set(kinds).size !== kinds.length) return 'pieces';
  if (w * h !== 5 * kinds.length) return 'size';
  return null;
}

export function copyBoard(board) {
  return { w: board.w, h: board.h, pieces: board.pieces.slice(), fixed: board.fixed.map((item) => ({ kind: item.kind, cells: item.cells.slice() })) };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  const fixed = board.fixed.map((item) => `${item.kind}${item.cells.join('.')}`).join('/');
  return `${board.w}x${board.h}:${board.pieces.join('.')}:${fixed}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/**
 * 줄마다 한 글 → 판. '#'은 빈칸, 영어 글자는 미리 놓아 둔 조각(글자가 종류. 대문자든 소문자든 같다)이다.
 * @param {string[]} rows
 * @param {string[]} pieces 쟁반의 조각
 */
export function boardOfRows(rows, pieces) {
  const w = rows[0].length;
  const groups = new Map();
  rows.forEach((row, y) =>
    [...row].forEach((mark, x) => {
      if (mark === '#' || mark === '.') return;
      const kind = mark.toLowerCase();
      if (!groups.has(kind)) groups.set(kind, []);
      groups.get(kind).push(y * w + x);
    }),
  );
  const fixed = [...groups.entries()].map(([kind, cells]) => ({ kind, cells: cells.sort((a, b) => a - b) }));
  fixed.sort((a, b) => a.cells[0] - b.cells[0]);
  return { w, h: rows.length, pieces: pieces.slice(), fixed };
}

/** 판 → 줄마다 한 글(미리 놓아 둔 조각은 대문자, 빈칸은 '#') */
export function rowsOfBoard(board) {
  const marks = Array(board.w * board.h).fill('#');
  for (const item of board.fixed) for (const cell of item.cells) marks[cell] = item.kind.toUpperCase();
  return Array.from({ length: board.h }, (_, y) => marks.slice(y * board.w, (y + 1) * board.w).join(''));
}

/** 직사각형 판(미리 놓아 둔 조각 없이) */
export const rectBoard = (w, h, pieces) => ({ w, h, pieces: pieces.slice(), fixed: [] });

/** 판을 다른 모습으로: 좌우 뒤집기(mx), 위아래 뒤집기(my), 가로세로 바꾸기(tr) */
export function transformBoard(board, { mx = false, my = false, tr = false } = {}) {
  const w = tr ? board.h : board.w;
  const h = tr ? board.w : board.h;
  const move = (cell) => {
    let x = cell % board.w;
    let y = Math.floor(cell / board.w);
    if (mx) x = board.w - 1 - x;
    if (my) y = board.h - 1 - y;
    return tr ? x * w + y : y * w + x;
  };
  const fixed = board.fixed.map((item) => ({ kind: item.kind, cells: item.cells.map(move).sort((a, b) => a - b) }));
  fixed.sort((a, b) => a.cells[0] - b.cells[0]);
  return { w, h, pieces: board.pieces.slice(), fixed };
}

// ---- 놓을 수 있는 자리 ----

const placeMemo = new Map();

/**
 * 가로 w칸, 세로 h칸 판에 놓일 수 있는 모든 자리.
 * @returns {{all: Object<string, number[][]>, first: Object<string, number[][]>[]}}
 *   all[종류]는 그 종류의 모든 자리(칸 번호들, 작은 것부터), first[칸][종류]는 그 칸이 맨 앞 칸인 자리들
 */
export function placesOf(w, h) {
  const key = `${w}x${h}`;
  if (placeMemo.has(key)) return placeMemo.get(key);
  const all = {};
  const first = Array.from({ length: w * h }, () => ({}));
  for (const kind of KINDS) {
    all[kind] = [];
    for (const shape of ORIENTS[kind]) {
      const sw = Math.max(...shape.map(([x]) => x)) + 1;
      const sh = Math.max(...shape.map(([, y]) => y)) + 1;
      for (let oy = 0; oy + sh <= h; oy++) {
        for (let ox = 0; ox + sw <= w; ox++) {
          const cells = shape.map(([x, y]) => (oy + y) * w + ox + x).sort((a, b) => a - b);
          all[kind].push(cells);
          (first[cells[0]][kind] ??= []).push(cells);
        }
      }
    }
  }
  const out = { all, first };
  placeMemo.set(key, out);
  return out;
}

/** 놓인 칸들(미리 놓아 둔 조각과 아이가 놓은 조각) */
export function usedOf(board, placed = []) {
  const used = new Set(board.fixed.flatMap((item) => item.cells));
  for (const cells of placed) if (cells) for (const cell of cells) used.add(cell);
  return used;
}

/** 빈칸들이 조각에 막혀 갈라진 덩어리들(덩어리마다 칸 번호들, 맨 앞 칸의 차례대로) */
export function regionsOf(board, used) {
  const { w, h } = board;
  const seen = new Set();
  const out = [];
  for (let start = 0; start < w * h; start++) {
    if (used.has(start) || seen.has(start)) continue;
    const region = [start];
    seen.add(start);
    for (let at = 0; at < region.length; at++) {
      const cell = region[at];
      const x = cell % w;
      for (const next of [x > 0 ? cell - 1 : -1, x < w - 1 ? cell + 1 : -1, cell >= w ? cell - w : -1, cell + w < w * h ? cell + w : -1]) {
        if (next >= 0 && !used.has(next) && !seen.has(next)) {
          seen.add(next);
          region.push(next);
        }
      }
    }
    out.push(region.sort((a, b) => a - b));
  }
  return out;
}

/** 칸 수가 5로 나누어떨어지지 않는 덩어리들(작은 것부터. 빈칸이 모두 5칸의 몇 배라서 이런 덩어리는 늘 둘 이상이다) */
export const badRegions = (board, used) =>
  regionsOf(board, used)
    .filter((region) => region.length % 5 !== 0)
    .sort((a, b) => a.length - b.length || a[0] - b[0]);

/** 남은 종류 가운데 빈칸 어디에도 들어가지 않는 것들 */
export function unfitKinds(board, used, kinds) {
  const { all } = placesOf(board.w, board.h);
  return kinds.filter((kind) => !all[kind].some((cells) => cells.every((cell) => !used.has(cell))));
}

/**
 * 끝까지 덮는 방법을 센다(되짚기). 아직 덮지 않은 맨 앞의 칸을 덮는 자리를 남은 종류마다 차례로 놓아 본다.
 * 가로가 세로보다 길면 가로세로를 바꾼 판에서 센다(짧은 쪽으로 읽어 가야 빨리 막힌다. 가로 10칸 세로 6칸 판을 다 세는 데 열 배 넘게 빠르다).
 * @param {object} board 판(w, h만 본다)
 * @param {Set<number>} used 이미 덮인 칸들
 * @param {string[]} kinds 남은 조각의 종류들(서로 다르다)
 * @param {{limit?: number, budget?: number}} options limit만큼 찾으면 멈춘다. budget은 놓아 보는 횟수의 위 끝(넘으면 다 세지 못한 채 멈춘다)
 * @returns {{count: number, first: {kind: string, cells: number[]}[] | null, complete: boolean, steps: number}}
 *   complete가 거짓이면 budget을 넘어 다 세지 못했다
 */
export function countCompletions(board, used, kinds, { limit = Infinity, budget = Infinity } = {}) {
  const { w, h } = board;
  const size = w * h;
  if (size - used.size !== 5 * kinds.length) return { count: 0, first: null, complete: true, steps: 0 };
  // 가로세로를 바꾼 판에서 셀 때 칸 번호를 오가는 법
  const flip = w > h;
  const W = flip ? h : w;
  const H = flip ? w : h;
  const toInner = (cell) => (flip ? (cell % w) * W + Math.floor(cell / w) : cell);
  const toOuter = (cell) => (flip ? (cell % W) * w + Math.floor(cell / W) : cell);
  const { first: places } = placesOf(W, H);
  const busy = new Uint8Array(size);
  for (const cell of used) busy[toInner(cell)] = 1;
  const list = kinds.slice();
  const place = [];
  let count = 0;
  let found = null;
  let steps = 0;
  let stopped = false;
  const walk = (from, left) => {
    let cell = from;
    while (cell < size && busy[cell]) cell += 1;
    if (cell === size) {
      count += 1;
      if (!found) found = place.map((item) => ({ kind: item.kind, cells: item.cells.map(toOuter).sort((a, b) => a - b) }));
      return;
    }
    const here = places[cell];
    for (let k = 0; k < list.length; k++) {
      if (!(left & (1 << k))) continue;
      const kind = list[k];
      const options = here[kind];
      if (!options) continue;
      for (const cells of options) {
        if (busy[cells[1]] || busy[cells[2]] || busy[cells[3]] || busy[cells[4]]) continue;
        steps += 1;
        if (steps > budget) {
          stopped = true;
          return;
        }
        for (const c of cells) busy[c] = 1;
        place.push({ kind, cells });
        walk(cell + 1, left & ~(1 << k));
        place.pop();
        for (const c of cells) busy[c] = 0;
        if (stopped || count >= limit) return;
      }
    }
  };
  walk(0, (1 << list.length) - 1);
  return { count, first: found, complete: !stopped, steps };
}

/** 지금 놓인 대로 끝까지 덮을 수 있는가 */
export function canFinish(board, placed, kinds) {
  return countCompletions(board, usedOf(board, placed), kinds, { limit: 1 }).count > 0;
}

/**
 * 지금 놓인 대로는 끝까지 안 되는 까닭(되면 null). 아이가 볼 수 있는 것부터 차례로 본다.
 * @returns {null | {reason: 'hole', regions: number[][]} | {reason: 'nofit', kinds: string[]} | {reason: 'tried'}}
 */
export function stuckReason(board, placed, kinds) {
  if (canFinish(board, placed, kinds)) return null;
  const used = usedOf(board, placed);
  const regions = badRegions(board, used);
  if (regions.length > 0) return { reason: 'hole', regions };
  const unfit = unfitKinds(board, used, kinds);
  if (unfit.length > 0) return { reason: 'nofit', kinds: unfit };
  return { reason: 'tried' };
}

/** 아이가 판에서 볼 수 있는 까닭인가(사다리에 낼 수 있는가) */
export const visibleReason = (reason) => reason === 'hole' || reason === 'nofit';

/**
 * 미리 셈해 둔 수: 빈 직사각형을 열두 조각으로 덮는 방법의 수(돌리거나 뒤집어 같은 것도 따로 센다).
 * 테스트가 3×20은 그 자리에서, 6×10은 십자 조각을 판의 한 귀퉁이 쪽에 묶어 다시 센다(돌리고 뒤집어 같은 것을 하나로 치면 이 수의 4분의 1).
 */
export const FULL_COUNTS = { '6x10': 9356, '10x6': 9356, '5x12': 4040, '12x5': 4040, '4x15': 1472, '15x4': 1472, '3x20': 8, '20x3': 8 };

/** 직접 만든 판을 셀 때 놓아 보는 횟수의 위 끝(태블릿에서 몇 초 안) */
export const COUNT_BUDGET = 4000000;

/**
 * 판을 푼다: { possible, count(처음 모습에서 끝까지 덮는 방법의 수), complete(다 세었는가), cover(한 가지 덮는 법, 안 되면 빈 목록), reason(안 되는 까닭 또는 null) }
 * @param {object} board
 * @param {{budget?: number}} options
 */
export function solve(board, { budget = Infinity } = {}) {
  const used = usedOf(board);
  const known = board.fixed.length === 0 && board.pieces.length === KINDS.length ? FULL_COUNTS[`${board.w}x${board.h}`] : undefined;
  const one = countCompletions(board, used, board.pieces, { limit: 1 });
  if (one.count === 0) {
    const why = stuckReason(board, [], board.pieces);
    return { possible: false, count: 0, complete: true, cover: [], reason: why.reason, detail: why };
  }
  if (known !== undefined) return { possible: true, count: known, complete: true, cover: one.first, reason: null, detail: null };
  const all = countCompletions(board, used, board.pieces, { budget });
  return { possible: true, count: all.count, complete: all.complete, cover: one.first, reason: null, detail: null };
}

// ---- 놓고 빼기 ----
// 아이가 한 일(trail)은 차례대로 적은 것들이다.
//   { t: 'put', slot, cells }   쟁반의 slot번째 조각을 그 칸들에 놓는다(그 조각의 모양이어야 하고, 판 안의 빈칸이어야 한다)
//   { t: 'move', slot, cells }  판에 놓인 slot번째 조각을 다른 칸들로 옮긴다
//   { t: 'take', slot }         놓인 조각을 쟁반으로 돌려보낸다

/**
 * 처음 모습(쟁반의 조각을 하나도 놓지 않았다)에서 차례대로 한 뒤의 모습.
 * @returns {{ok: boolean, placed: (number[]|null)[]}} placed는 쟁반의 조각마다 놓인 칸들(쟁반에 있으면 null). 할 수 없는 일이 있으면 ok가 거짓이다
 */
export function replay(board, trail) {
  const placed = board.pieces.map(() => null);
  const fail = () => ({ ok: false, placed });
  if (!Array.isArray(trail)) return fail();
  const fixedCells = usedOf(board);
  for (const step of trail) {
    if (!step || typeof step !== 'object') return fail();
    if (step.t === 'put' || step.t === 'move') {
      const { slot, cells } = step;
      if (!Number.isInteger(slot) || slot < 0 || slot >= placed.length) return fail();
      if (step.t === 'put' ? placed[slot] !== null : placed[slot] === null) return fail();
      if (!fits(board, placed.map((item, at) => (at === slot ? null : item)), cells) || !isShape(board.pieces[slot], board.w, cells)) return fail();
      if (cells.some((cell) => fixedCells.has(cell))) return fail();
      placed[slot] = cells.slice().sort((a, b) => a - b);
    } else if (step.t === 'take') {
      if (!Number.isInteger(step.slot) || step.slot < 0 || step.slot >= placed.length || placed[step.slot] === null) return fail();
      placed[step.slot] = null;
    } else return fail();
  }
  return { ok: true, placed };
}

/** 다 덮었는가(쟁반의 조각이 모두 놓였다) */
export const isCovered = (board, placed) => placed.every((item) => item !== null) && usedOf(board, placed).size === board.w * board.h;

/** 아직 쟁반에 있는 조각의 종류들 */
export const leftKinds = (board, placed) => board.pieces.filter((_, slot) => placed[slot] === null);

/**
 * 쟁반의 조각을 판에 놓을 자리. 모양의 칸 grab을 판의 칸 (x, y)에 맞춘다.
 * @returns {number[]|null} 덮는 칸 번호들(판 밖으로 나가면 null)
 */
export function cellsAt(board, shape, grab, x, y) {
  const [gx, gy] = shape[grab];
  const out = [];
  for (const [sx, sy] of shape) {
    const cx = x + sx - gx;
    const cy = y + sy - gy;
    if (cx < 0 || cy < 0 || cx >= board.w || cy >= board.h) return null;
    out.push(cy * board.w + cx);
  }
  return out.sort((a, b) => a - b);
}

/** 그 칸들에 놓을 수 있는가(판 안이고, 미리 놓아 둔 조각이나 놓인 조각과 겹치지 않는다) */
export function fits(board, placed, cells) {
  if (!Array.isArray(cells) || cells.length !== 5) return false;
  const used = usedOf(board, placed);
  return cells.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < board.w * board.h && !used.has(cell));
}
