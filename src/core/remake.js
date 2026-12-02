// 같은 모양 다시 만들기의 판과 풀이. 순수 함수만 둔다.
// 판: { w, h, cells, origin, pieces, must, goal }
//   w, h    가로와 세로의 칸 수. 칸 번호는 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다(가로 w칸)
//   cells   모양의 칸 번호들(작은 것부터). 늘 10칸이고 한 덩어리로 이어져 있다
//   origin  모양을 만든 처음 두 조각 [{ kind, cells }, { kind, cells }]. 종류가 서로 다르고, 두 조각이 모양을 빈틈없이 겹치지 않게 덮는다
//   pieces  쟁반의 조각 종류들(쟁반에 놓이는 차례). 서로 다르고, 처음 두 조각의 종류는 없다
//   must    꼭 쓸 조각의 종류(쟁반에 있다) 또는 null
//   goal    'cover'(쟁반의 조각 둘로 모양을 덮는다) | 'maybe'(쟁반의 두 조각으로 될까요?) | 'all'(쟁반에서 덮는 짝을 모두 찾는다)
// 조각은 다섯 칸 조각 열두 가지다(다섯 칸 조각으로 직사각형의 조각과 같다. 돌리고 뒤집어 놓을 수 있다).
// 규칙: 처음 두 조각과 다른 조각 둘(서로도 다른 종류)로 같은 모양을 빈틈없이, 겹치지 않게, 밖으로 나가지 않게 덮는다. 다 덮었는지만 본다.
//
// 풀이: 짝 (c, d)마다 c를 모양 안에 놓는 자리를 모두 늘어놓고, 남은 다섯 칸이 d의 모양인지 본다(모양을 한 줄의 글로 바꿔 견준다).
//   10칸이라 조각 둘이 놓이면 남는 칸이 없으므로, c의 자리 하나가 덮는 법 하나다.
//
// 안 되는 까닭(아이가 볼 수 있는 것부터 차례로 본다):
//   nofit  두 조각 가운데 모양 어디에도 들어가지 않는 조각이 있다(대 보면 보인다)
//   dead   두 조각 어느 것도 닿지 못하는 칸이 있다("덮을 수 있는 칸 보기"로 조각마다 보면 보인다)
//   tried  위의 것이 아닌데 안 된다. 사다리에는 내지 않는다
import { KINDS, ORIENTS, normalize } from './pento.js';

export { KINDS };

/** 모양의 칸 수 */
export const SIZE = 10;
/** 판의 가로와 세로의 위 끝 */
export const MAX_W = 8;
export const MAX_H = 6;

const keyOf = (points) =>
  normalize(points)
    .map(([x, y]) => `${x},${y}`)
    .join(' ');

/** 조각 모양의 글 → 종류(돌리고 뒤집은 모양 모두) */
const KIND_OF = new Map(KINDS.flatMap((kind) => ORIENTS[kind].map((shape) => [keyOf(shape), kind])));

const pointsOf = (w, cells) => cells.map((cell) => [cell % w, Math.floor(cell / w)]);

/** 칸 번호들(다섯 칸)이 어느 조각의 모양인가. 아니면 null */
export function kindOfCells(w, cells) {
  if (!Array.isArray(cells) || cells.length !== 5) return null;
  return KIND_OF.get(keyOf(pointsOf(w, cells))) ?? null;
}

/** 칸 번호들이 그 종류의 조각 모양인가 */
export const isShape = (kind, w, cells) => KINDS.includes(kind) && kindOfCells(w, cells) === kind;

/** 칸들이 한 덩어리로 이어져 있는가 */
export function isConnected(w, cells) {
  if (cells.length === 0) return false;
  const set = new Set(cells);
  const seen = new Set([cells[0]]);
  const todo = [cells[0]];
  while (todo.length > 0) {
    const cell = todo.pop();
    const x = cell % w;
    for (const next of [x > 0 ? cell - 1 : -1, x < w - 1 ? cell + 1 : -1, cell - w, cell + w]) {
      if (set.has(next) && !seen.has(next)) {
        seen.add(next);
        todo.push(next);
      }
    }
  }
  return seen.size === set.size;
}

const GOALS = ['cover', 'maybe', 'all'];
const sorted = (list) => list.every((cell, at) => Number.isInteger(cell) && cell >= 0 && (at === 0 || list[at - 1] < cell));

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { w, h, cells, origin, pieces, must, goal } = board;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > MAX_W || h > MAX_H) return 'size';
  if (!Array.isArray(cells) || cells.length !== SIZE || !sorted(cells) || cells.at(-1) >= w * h || !isConnected(w, cells)) return 'cells';
  if (!Array.isArray(origin) || origin.length !== 2) return 'origin';
  for (const item of origin) if (!item || typeof item !== 'object' || !Array.isArray(item.cells) || !sorted(item.cells) || !isShape(item.kind, w, item.cells)) return 'origin';
  if (origin[0].kind === origin[1].kind) return 'origin';
  const union = [...origin[0].cells, ...origin[1].cells].sort((a, b) => a - b);
  if (union.join() !== cells.join()) return 'origin';
  if (!GOALS.includes(goal)) return 'goal';
  if (!Array.isArray(pieces) || pieces.length < 2 || !pieces.every((kind) => KINDS.includes(kind)) || new Set(pieces).size !== pieces.length) return 'pieces';
  if (pieces.some((kind) => kind === origin[0].kind || kind === origin[1].kind)) return 'pieces';
  if (goal === 'maybe' && pieces.length !== 2) return 'pieces';
  if (!(must === null || (goal === 'cover' && pieces.includes(must)))) return 'must';
  return null;
}

export function copyBoard(board) {
  return {
    w: board.w,
    h: board.h,
    cells: board.cells.slice(),
    origin: board.origin.map((item) => ({ kind: item.kind, cells: item.cells.slice() })),
    pieces: board.pieces.slice(),
    must: board.must,
    goal: board.goal,
  };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  const origin = board.origin.map((item) => `${item.kind}${item.cells.join('.')}`).join('/');
  return `${board.w}x${board.h}:${origin}:${board.pieces.join('.')}:${board.must ?? '-'}:${board.goal}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/**
 * 줄마다 한 글 → 판. 영어 글자는 처음 두 조각(글자가 종류), '.'은 판 밖이다.
 * @param {string[]} rows
 * @param {string[]} pieces 쟁반의 조각
 * @param {{must?: string|null, goal?: string}} options
 */
export function boardOfRows(rows, pieces, { must = null, goal = 'cover' } = {}) {
  const w = rows[0].length;
  const groups = new Map();
  rows.forEach((row, y) =>
    [...row].forEach((mark, x) => {
      if (mark === '.') return;
      if (!groups.has(mark)) groups.set(mark, []);
      groups.get(mark).push(y * w + x);
    }),
  );
  const origin = [...groups.entries()].map(([kind, list]) => ({ kind, cells: list.sort((a, b) => a - b) })).sort((a, b) => a.cells[0] - b.cells[0]);
  const cells = origin.flatMap((item) => item.cells).sort((a, b) => a - b);
  return { w, h: rows.length, cells, origin, pieces: pieces.slice(), must, goal };
}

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
  const origin = board.origin.map((item) => ({ kind: item.kind, cells: item.cells.map(move).sort((a, b) => a - b) })).sort((a, b) => a.cells[0] - b.cells[0]);
  return { ...copyBoard(board), w, h, cells: board.cells.map(move).sort((a, b) => a - b), origin };
}

// ---- 놓을 수 있는 자리 ----

const placeMemo = new Map();

/** 모양 안에 놓일 수 있는 그 종류의 모든 자리(칸 번호들, 작은 것부터) */
export function placementsOf(board, kind) {
  const key = `${board.w}:${board.cells.join('.')}:${kind}`;
  if (placeMemo.has(key)) return placeMemo.get(key);
  const set = new Set(board.cells);
  const out = [];
  for (const shape of ORIENTS[kind]) {
    const sw = Math.max(...shape.map(([x]) => x)) + 1;
    const sh = Math.max(...shape.map(([, y]) => y)) + 1;
    for (let oy = 0; oy + sh <= board.h; oy++) {
      for (let ox = 0; ox + sw <= board.w; ox++) {
        const cells = shape.map(([x, y]) => (oy + y) * board.w + ox + x);
        if (cells.every((cell) => set.has(cell))) out.push(cells.sort((a, b) => a - b));
      }
    }
  }
  placeMemo.set(key, out);
  return out;
}

/** 덮인 칸들(used)과 겹치지 않고 그 종류가 닿을 수 있는 모양의 빈칸들("덮을 수 있는 칸 보기"가 칠하는 칸) */
export function reachOf(board, used, kind) {
  const reach = new Set();
  for (const cells of placementsOf(board, kind)) if (cells.every((cell) => !used.has(cell))) cells.forEach((cell) => reach.add(cell));
  return board.cells.filter((cell) => reach.has(cell));
}

/**
 * 짝 (c, d)로 모양을 덮는 방법들. c의 자리마다 남은 다섯 칸이 d의 모양이면 덮는 법 하나다.
 * @returns {{kind: string, cells: number[]}[][]} 덮는 법마다 [c의 자리, d의 자리]
 */
export function coversOf(board, c, d) {
  if (c === d) return [];
  const out = [];
  for (const cells of placementsOf(board, c)) {
    const taken = new Set(cells);
    const rest = board.cells.filter((cell) => !taken.has(cell));
    if (kindOfCells(board.w, rest) === d) out.push([{ kind: c, cells }, { kind: d, cells: rest }]);
  }
  return out;
}

/** 두 종류의 짝을 한 줄의 글로(차례와 상관없이 같다) */
export const pairKey = (a, b) => [a, b].sort((x, y) => KINDS.indexOf(x) - KINDS.indexOf(y)).join('+');

/**
 * 종류들 가운데 모양을 덮는 짝 모두(쟁반의 차례대로).
 * @returns {{kinds: string[], ways: number, cover: {kind: string, cells: number[]}[]}[]}
 */
export function pairsIn(board, kinds) {
  const out = [];
  for (let i = 0; i < kinds.length; i++) {
    for (let j = i + 1; j < kinds.length; j++) {
      const covers = coversOf(board, kinds[i], kinds[j]);
      if (covers.length > 0) out.push({ kinds: [kinds[i], kinds[j]], ways: covers.length, cover: covers[0] });
    }
  }
  return out;
}

/** 처음 두 조각이 아닌 열 가지 */
export const otherKinds = (board) => KINDS.filter((kind) => kind !== board.origin[0].kind && kind !== board.origin[1].kind);

/** 덮인 칸들(used) 위에서 두 조각 어느 것도 닿지 못하는 빈칸들 */
export function deadCells(board, used, kinds) {
  const reach = new Set(kinds.flatMap((kind) => reachOf(board, used, kind)));
  return board.cells.filter((cell) => !used.has(cell) && !reach.has(cell));
}

/**
 * 두 조각으로 덮을 수 없는 까닭(덮을 수 있으면 null). 아이가 볼 수 있는 것부터 차례로 본다.
 * @returns {null | {reason: 'nofit', kinds: string[]} | {reason: 'dead', cells: number[]} | {reason: 'tried'}}
 */
export function reasonFor(board, c, d) {
  if (coversOf(board, c, d).length > 0) return null;
  const none = new Set();
  const nofit = [c, d].filter((kind) => placementsOf(board, kind).length === 0);
  if (nofit.length > 0) return { reason: 'nofit', kinds: nofit };
  const dead = deadCells(board, none, [c, d]);
  if (dead.length > 0) return { reason: 'dead', cells: dead };
  return { reason: 'tried' };
}

/** 아이가 판에서 볼 수 있는 까닭인가(사다리에 낼 수 있는가) */
export const visibleReason = (reason) => reason === 'nofit' || reason === 'dead';

/**
 * 판을 푼다.
 *   possible  쟁반의 조각으로 덮는 짝이 있는가
 *   pairs     쟁반에서 덮는 짝들(쟁반의 차례) [{ kinds, ways, cover }]
 *   cover     첫 짝의 한 가지 덮는 법(안 되면 빈 목록)
 *   others    처음 두 조각이 아닌 열 가지에서 덮는 짝의 수(쟁반 밖의 조각까지)
 *   why       (될까요 판에서 안 되면) 까닭 { reason, kinds | cells }, 아니면 null
 */
export function solve(board) {
  const pairs = pairsIn(board, board.pieces);
  const others = pairsIn(board, otherKinds(board)).length;
  const why = board.goal === 'maybe' && pairs.length === 0 ? reasonFor(board, board.pieces[0], board.pieces[1]) : null;
  return { possible: pairs.length > 0, pairs, cover: pairs[0]?.cover ?? [], others, why };
}

// ---- 놓고 빼기 ----
// 아이가 한 일(trail)은 차례대로 적은 것들이다.
//   { t: 'put', slot, cells }   쟁반의 slot번째 조각을 그 칸들에 놓는다(그 조각의 모양이어야 하고, 모양 안의 빈칸이어야 한다)
//   { t: 'move', slot, cells }  판에 놓인 slot번째 조각을 다른 칸들로 옮긴다
//   { t: 'take', slot }         놓인 조각을 쟁반으로 돌려보낸다

/**
 * 처음 모습(아무것도 놓지 않았다)에서 차례대로 한 뒤의 모습.
 * @returns {{ok: boolean, placed: (number[]|null)[]}} 쟁반의 조각마다 놓인 칸들(쟁반에 있으면 null). 할 수 없는 일이 있으면 ok가 거짓이다
 */
export function replay(board, trail) {
  const placed = board.pieces.map(() => null);
  const fail = () => ({ ok: false, placed });
  if (!Array.isArray(trail)) return fail();
  const inBoard = new Set(board.cells);
  for (const step of trail) {
    if (!step || typeof step !== 'object') return fail();
    const { slot } = step;
    if (!Number.isInteger(slot) || slot < 0 || slot >= placed.length) return fail();
    if (step.t === 'put' || step.t === 'move') {
      if (step.t === 'put' ? placed[slot] !== null : placed[slot] === null) return fail();
      const { cells } = step;
      if (!Array.isArray(cells) || !isShape(board.pieces[slot], board.w, cells) || !cells.every((cell) => inBoard.has(cell))) return fail();
      const busy = new Set(placed.flatMap((item, at) => (at === slot ? [] : (item ?? []))));
      if (cells.some((cell) => busy.has(cell))) return fail();
      placed[slot] = cells.slice().sort((a, b) => a - b);
    } else if (step.t === 'take') {
      if (placed[slot] === null) return fail();
      placed[slot] = null;
    } else return fail();
  }
  return { ok: true, placed };
}

/** 놓인 칸들 */
export const usedOf = (placed) => new Set(placed.flatMap((item) => item ?? []));

/** 모양을 다 덮었는가 */
export const isCovered = (board, placed) => usedOf(placed).size === board.cells.length;

/** 다 덮은 조각들의 종류(쟁반의 차례). 덮지 않았으면 null */
export function coveredKinds(board, placed) {
  if (!isCovered(board, placed)) return null;
  return board.pieces.filter((_, slot) => placed[slot] !== null);
}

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

/** 그 칸들에 놓을 수 있는가(모양 안이고, 놓인 조각과 겹치지 않는다) */
export function fits(board, placed, cells) {
  if (!cells) return false;
  const inBoard = new Set(board.cells);
  const used = usedOf(placed);
  return cells.every((cell) => inBoard.has(cell) && !used.has(cell));
}

// ---- 직접 만들기: 칠한 10칸 ----

/**
 * 칠한 칸들을 감싸는 가장 작은 모양(10칸, 한 덩어리)에서 서로 다른 두 조각으로 덮는 짝 모두(열두 가지의 차례).
 * @returns {{w: number, h: number, cells: number[], pairs: {kinds: string[], ways: number, cover: object[]}[]} | null} 10칸이 아니거나 떨어져 있으면 null
 */
export function shapePairs(w, h, painted) {
  if (painted.length !== SIZE) return null;
  const xs = painted.map((cell) => cell % w);
  const ys = painted.map((cell) => Math.floor(cell / w));
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const sw = Math.max(...xs) - x0 + 1;
  const sh = Math.max(...ys) - y0 + 1;
  const cells = painted.map((cell) => (Math.floor(cell / w) - y0) * sw + (cell % w) - x0).sort((a, b) => a - b);
  if (!isConnected(sw, cells)) return null;
  const shape = { w: sw, h: sh, cells };
  return { ...shape, pairs: pairsIn(shape, KINDS) };
}

/**
 * 직접 만든 모양으로 풀 판: 덮는 짝 가운데 하나를 처음 두 조각으로 삼고, 겹치지 않는 다른 짝을 모두 찾는 판.
 * 처음 두 조각은 다른 짝이 가장 많이 남는 짝이다(같으면 앞의 짝). 다른 짝이 없거나 판이 너무 크면 null
 */
export function madeBoardOf(shape) {
  if (!shape || shape.w > MAX_W || shape.h > MAX_H) return null;
  let best = null;
  for (const pair of shape.pairs) {
    const left = shape.pairs.filter((item) => !item.kinds.some((kind) => pair.kinds.includes(kind)));
    if (left.length > 0 && (!best || left.length > best.left.length)) best = { pair, left };
  }
  if (!best) return null;
  const origin = best.pair.cover.map((item) => ({ kind: item.kind, cells: item.cells.slice() })).sort((a, b) => a.cells[0] - b.cells[0]);
  const board = { w: shape.w, h: shape.h, cells: shape.cells.slice(), origin, pieces: [], must: null, goal: 'all' };
  board.pieces = otherKinds(board);
  return checkBoard(board) === null ? board : null;
}
