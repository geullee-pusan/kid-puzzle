// 네 칸 다섯 가지를 한 번씩의 판과 풀이. 순수 함수만 둔다.
// 판: { w: 가로 칸 수, h: 세로 칸 수, cells: 판에 있는 칸 번호들(작은 것부터), pieces: 쓰는 조각의 종류들(쟁반에 놓이는 차례), swap: 조각 하나를 바꿀 수 있는 판인가 }
//   칸 번호는 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다(가로 w칸). cells에 없는 칸은 판 밖이다. 판의 칸은 한 덩어리로 이어져 있다.
//   조각은 네 칸 조각 다섯 가지다: long(일자), square(네모), tee(ㅗ자), bend(ㄱ자), zig(번개). 한 판에 같은 종류는 한 번씩만 쓴다.
//   칸 수는 늘 조각 수 × 4다. 조각은 돌리고 뒤집어 놓을 수 있다(놓이는 모양은 모두 19가지).
// 물음: 조각을 모두 한 번씩 놓아 판의 칸을 빈틈없이, 겹치지 않게 덮을 수 있을까.
//   swap인 판(조각 하나 바꾸기)은 조각 하나를 다른 종류 하나로 바꾸어(같은 종류가 둘이 될 수 있다) 덮을 수 있는지 묻는다.
//
// 풀이: 아직 덮지 않은 칸 가운데 맨 앞의 칸(위 줄부터 읽어서)을 덮는 조각을 차례로 놓아 보는 되짚기다. 조각 종류는 한 번씩만 쓴다.
//
// 안 되는 까닭(아이가 볼 수 있는 것부터 차례로 본다):
//   colour  바둑판처럼 칠하면 판의 동그라미 칸 수가 조각들이 덮을 수 있는 수가 아니다.
//           ㅗ자 조각은 어디에 놓아도 한 색을 3칸, 다른 색을 1칸 덮고, 나머지 조각은 두 색을 2칸씩 덮는다
//   dead    어느 조각으로도 덮을 수 없는 칸이 있다
//   cases   어느 칸(★) 하나를 덮는 방법이 몇 가지뿐이고, 어느 것을 놓아도 덮을 수 없는 칸이 생긴다(모든 경우를 한 장에 펼쳐 보일 수 있다)
//   tried   위의 것이 아닌데 안 된다. 모든 경우를 해 보아야 안다. 직접 만들기에서만 나온다

/** 조각의 종류(쟁반에 놓이는 차례) */
export const KINDS = ['long', 'square', 'tee', 'bend', 'zig'];

/** 판의 가로와 세로의 위 끝 */
export const MAX_W = 10;
export const MAX_H = 10;

/** 조각마다 처음 모양(왼쪽 위가 0, 0인 칸들) */
const BASE = {
  long: [[0, 0], [1, 0], [2, 0], [3, 0]],
  square: [[0, 0], [1, 0], [0, 1], [1, 1]],
  tee: [[0, 0], [1, 0], [2, 0], [1, 1]],
  bend: [[0, 0], [0, 1], [0, 2], [1, 2]],
  zig: [[1, 0], [2, 0], [0, 1], [1, 1]],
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
  if (!KINDS.includes(kind) || !Array.isArray(cells) || cells.length !== 4) return false;
  const key = keyOf(normalize(cells.map((cell) => [cell % w, Math.floor(cell / w)])));
  return ORIENTS[kind].some((shape) => keyOf(shape) === key);
}

/** 칸 번호 → 바둑판 색(0은 동그라미 칸, 1은 네모 칸). 왼쪽 위 칸이 동그라미 칸이다 */
export const colourOf = (w, cell) => ((cell % w) + Math.floor(cell / w)) % 2;

/** 칸들의 색마다 칸 수 [동그라미 칸, 네모 칸] */
export function colourCounts(w, cells) {
  const counts = [0, 0];
  for (const cell of cells) counts[colourOf(w, cell)] += 1;
  return counts;
}

/** 조각들이 어디에 놓여도 덮을 수 있는 동그라미 칸의 수들(작은 것부터). ㅗ자는 1칸이나 3칸, 나머지는 2칸이다 */
export function circleOptions(kinds) {
  let sums = new Set([0]);
  for (const kind of kinds) {
    const each = kind === 'tee' ? [1, 3] : [2];
    sums = new Set([...sums].flatMap((sum) => each.map((n) => sum + n)));
  }
  return [...sums].sort((a, b) => a - b);
}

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

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { w, h, cells, pieces, swap } = board;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > MAX_W || h > MAX_H) return 'size';
  if (!Array.isArray(cells) || !cells.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < w * h)) return 'cells';
  if (cells.some((cell, index) => index > 0 && cells[index - 1] >= cell)) return 'cells';
  if (!Array.isArray(pieces) || pieces.length < 1 || pieces.length > KINDS.length || !pieces.every((kind) => KINDS.includes(kind))) return 'pieces';
  if (new Set(pieces).size !== pieces.length) return 'pieces';
  if (cells.length !== 4 * pieces.length) return 'cells';
  if (!isConnected(w, cells)) return 'cells';
  if (typeof swap !== 'boolean') return 'swap';
  return null;
}

export function copyBoard(board) {
  return { w: board.w, h: board.h, cells: board.cells.slice(), pieces: board.pieces.slice(), swap: board.swap };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  return `${board.w}x${board.h}:${board.cells.join('.')}:${board.pieces.join('.')}:${board.swap ? 's' : '-'}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 줄마다 한 글('#'은 판의 칸, '.'은 판 밖) → 판 */
export function boardOfRows(rows, pieces = KINDS, swap = false) {
  const w = rows[0].length;
  const cells = [];
  rows.forEach((row, y) => [...row].forEach((mark, x) => mark !== '.' && cells.push(y * w + x)));
  return { w, h: rows.length, cells, pieces: pieces.slice(), swap };
}

/** 판 → 줄마다 한 글 */
export function rowsOfBoard(board) {
  const set = new Set(board.cells);
  return Array.from({ length: board.h }, (_, y) => Array.from({ length: board.w }, (_, x) => (set.has(y * board.w + x) ? '#' : '.')).join(''));
}

/** 직사각형 판 */
export const rectBoard = (w, h, pieces = KINDS, swap = false) => ({ w, h, cells: Array.from({ length: w * h }, (_, cell) => cell), pieces: pieces.slice(), swap });

/** 판을 다른 모습으로: 좌우 뒤집기(mx), 위아래 뒤집기(my), 가로세로 바꾸기(tr) */
export function transformBoard(board, { mx = false, my = false, tr = false } = {}) {
  const points = board.cells.map((cell) => {
    let x = cell % board.w;
    let y = Math.floor(cell / board.w);
    if (mx) x = board.w - 1 - x;
    if (my) y = board.h - 1 - y;
    return tr ? [y, x] : [x, y];
  });
  const w = tr ? board.h : board.w;
  const h = tr ? board.w : board.h;
  return { w, h, cells: points.map(([x, y]) => y * w + x).sort((a, b) => a - b), pieces: board.pieces.slice(), swap: board.swap };
}

// ---- 놓을 수 있는 자리 ----

const placeMemo = new Map();

/** 판 안에 놓일 수 있는 그 종류의 모든 자리(칸 번호들, 작은 것부터) */
export function placementsOf(board, kind) {
  const key = `${board.w}x${board.h}:${board.cells.join('.')}:${kind}`;
  if (placeMemo.has(key)) return placeMemo.get(key);
  const set = new Set(board.cells);
  const out = [];
  for (const shape of ORIENTS[kind]) {
    const sw = Math.max(...shape.map(([x]) => x)) + 1;
    const sh = Math.max(...shape.map(([, y]) => y)) + 1;
    for (let oy = 0; oy + sh <= board.h; oy++) {
      for (let ox = 0; ox + sw <= board.w; ox++) {
        const cells = shape.map(([x, y]) => (oy + y) * board.w + ox + x);
        if (cells.every((cell) => set.has(cell))) out.push(cells.slice().sort((a, b) => a - b));
      }
    }
  }
  placeMemo.set(key, out);
  return out;
}

/** 놓여 있지 않은 칸들 위에서, 남은 종류들로 그 칸을 덮을 수 있는 자리들 [{ kind, cells }] */
export function waysToCover(board, used, kinds, cell) {
  const out = [];
  for (const kind of new Set(kinds)) {
    for (const cells of placementsOf(board, kind)) {
      if (cells.includes(cell) && cells.every((item) => !used.has(item))) out.push({ kind, cells });
    }
  }
  return out;
}

/** 남은 종류들로는 덮을 수 없는 빈칸들 */
export function deadCells(board, used, kinds) {
  if (kinds.length === 0) return [];
  const reach = new Set();
  for (const kind of new Set(kinds)) {
    for (const cells of placementsOf(board, kind)) if (cells.every((cell) => !used.has(cell))) cells.forEach((cell) => reach.add(cell));
  }
  return board.cells.filter((cell) => !used.has(cell) && !reach.has(cell));
}

/** 목록에서 그 종류 하나를 뺀 것 */
function without(kinds, kind) {
  const at = kinds.indexOf(kind);
  return [...kinds.slice(0, at), ...kinds.slice(at + 1)];
}

/**
 * 덮는 방법을 센다(되짚기). 아직 덮지 않은 맨 앞의 칸을 덮는 자리를 종류마다 차례로 놓아 본다.
 * @param {object} board 판(cells만 본다)
 * @param {string[]} kinds 쓸 조각의 종류들(같은 종류가 둘일 수 있다)
 * @param {number} limit 이만큼 찾으면 멈춘다
 * @returns {{count: number, first: {kind: string, cells: number[]}[] | null}} 찾은 수(limit까지)와 맨 처음 찾은 덮는 법
 */
export function countCovers(board, kinds, limit = 1) {
  if (board.cells.length !== 4 * kinds.length) return { count: 0, first: null };
  const used = new Set();
  const place = [];
  let count = 0;
  let first = null;
  const walk = (left) => {
    const cell = board.cells.find((item) => !used.has(item));
    if (cell === undefined) {
      count += 1;
      if (!first) first = place.map((item) => ({ kind: item.kind, cells: item.cells.slice() }));
      return;
    }
    for (const kind of new Set(left)) {
      for (const cells of placementsOf(board, kind)) {
        if (cells[0] !== cell || cells.some((item) => used.has(item))) continue;
        cells.forEach((item) => used.add(item));
        place.push({ kind, cells });
        walk(without(left, kind));
        place.pop();
        cells.forEach((item) => used.delete(item));
        if (count >= limit) return;
      }
    }
  };
  walk(kinds.slice());
  return { count, first };
}

/**
 * 지금 모습에서 펼쳐 볼 칸 하나(★)와 그 칸을 덮는 방법 모두("모든 경우 펼쳐 보기").
 * ★는 덮는 방법이 가장 적은 빈칸이다(같으면 앞의 칸). 방법마다 놓은 뒤에 덮을 수 없게 되는 빈칸들(dead)을 함께 적는다.
 * @returns {{cell: number, ways: {kind: string, cells: number[], dead: number[]}[]} | null} 빈칸이 없으면 null
 */
export function casesAt(board, used, kinds) {
  let best = null;
  for (const cell of board.cells) {
    if (used.has(cell)) continue;
    const ways = waysToCover(board, used, kinds, cell);
    if (!best || ways.length < best.ways.length) best = { cell, ways };
    if (ways.length === 0) break;
  }
  if (!best) return null;
  return {
    cell: best.cell,
    ways: best.ways.map(({ kind, cells }) => {
      const next = new Set([...used, ...cells]);
      return { kind, cells, dead: deadCells(board, next, without(kinds, kind)) };
    }),
  };
}

/** 그 조각들로 덮을 수 없는 판의 까닭(덮을 수 있으면 null). 아이가 볼 수 있는 것부터 차례로 본다 */
export function reasonFor(board, kinds = board.pieces) {
  if (countCovers(board, kinds).count > 0) return null;
  if (!circleOptions(kinds).includes(colourCounts(board.w, board.cells)[0])) return 'colour';
  if (deadCells(board, new Set(), kinds).length > 0) return 'dead';
  const cases = casesAt(board, new Set(), kinds);
  if (cases && cases.ways.length > 0 && cases.ways.every((way) => way.dead.length > 0)) return 'cases';
  return 'tried';
}

/** 아이가 판에서 볼 수 있는 까닭인가(사다리에 낼 수 있는가). cases는 "모든 경우 펼쳐 보기"와 함께일 때만이다 */
export const visibleReason = (reason) => reason === 'colour' || reason === 'dead' || reason === 'cases';

/** 조각 하나 바꾸기: 쟁반의 slot번째 조각을 kind로 바꾼 종류들 */
export function swapped(pieces, swap) {
  if (!swap) return pieces.slice();
  return pieces.map((kind, slot) => (slot === swap.slot ? swap.kind : kind));
}

/** 조각 하나를 바꾸는 모든 방법 [{ slot, kind }] (쟁반 차례, 종류 차례) */
export function allSwaps(pieces) {
  return pieces.flatMap((from, slot) => KINDS.filter((kind) => kind !== from).map((kind) => ({ slot, kind })));
}

/**
 * 판을 푼다.
 *   보통 판: { possible, cover(한 가지 덮는 법, 안 되면 빈 목록), reason(안 되는 까닭 또는 null), counts(색마다 칸 수), swaps: [] }
 *   조각 하나 바꾸기 판: possible은 덮이는 바꾸기가 있는가, swaps는 덮이는 바꾸기들과 저마다 한 가지 덮는 법 [{ slot, kind, cover }],
 *     cover는 첫 바꾸기의 덮는 법, reason은 바꾸지 않은 다섯 조각으로 안 되는 까닭
 */
export function solve(board) {
  const counts = colourCounts(board.w, board.cells);
  const plain = countCovers(board, board.pieces);
  const reason = plain.count > 0 ? null : reasonFor(board, board.pieces);
  if (!board.swap) return { possible: plain.count > 0, cover: plain.first ?? [], reason, counts, swaps: [] };
  const swaps = [];
  for (const swap of allSwaps(board.pieces)) {
    const found = countCovers(board, swapped(board.pieces, swap));
    if (found.count > 0) swaps.push({ ...swap, cover: found.first });
  }
  return { possible: swaps.length > 0, cover: swaps[0]?.cover ?? [], reason, counts, swaps };
}

// ---- 놓고 빼기 ----
// 아이가 한 일(trail)은 차례대로 적은 것들이다.
//   { t: 'put', slot, cells }   쟁반의 slot번째 조각을 그 칸들에 놓는다(그 조각의 모양이어야 하고, 판 안의 빈칸이어야 한다)
//   { t: 'move', slot, cells }  판에 놓인 slot번째 조각을 다른 칸들로 옮긴다
//   { t: 'take', slot }         놓인 조각을 쟁반으로 돌려보낸다
//   { t: 'swap', slot, kind }   (조각 하나 바꾸기 판) slot번째 조각을 kind로 바꾼다. slot이 null이면 바꾸지 않은 처음 조각들로 돌린다.
//                               앞에 바꾼 조각과 새로 바꾸는 조각이 판에 놓여 있으면 쟁반으로 돌아온다

/**
 * 처음 모습(아무것도 놓지 않았다)에서 차례대로 한 뒤의 모습.
 * @returns {{ok: boolean, kinds: string[], swap: {slot: number, kind: string}|null, placed: (number[]|null)[]}}
 *   kinds는 쟁반의 조각마다 지금 종류, placed는 조각마다 놓인 칸들(쟁반에 있으면 null). 할 수 없는 일이 있으면 ok가 거짓이다
 */
export function replay(board, trail) {
  const placed = board.pieces.map(() => null);
  let swap = null;
  const fail = () => ({ ok: false, kinds: swapped(board.pieces, swap), swap, placed });
  if (!Array.isArray(trail)) return fail();
  const inBoard = new Set(board.cells);
  for (const step of trail) {
    if (!step || typeof step !== 'object') return fail();
    const kinds = swapped(board.pieces, swap);
    if (step.t === 'put') {
      const { slot, cells } = step;
      if (!Number.isInteger(slot) || slot < 0 || slot >= placed.length || placed[slot] !== null) return fail();
      if (!isShape(kinds[slot], board.w, cells) || !cells.every((cell) => inBoard.has(cell))) return fail();
      const busy = new Set(placed.flatMap((item) => item ?? []));
      if (cells.some((cell) => busy.has(cell))) return fail();
      placed[slot] = cells.slice().sort((a, b) => a - b);
    } else if (step.t === 'move') {
      const { slot, cells } = step;
      if (!Number.isInteger(slot) || slot < 0 || slot >= placed.length || placed[slot] === null) return fail();
      if (!isShape(kinds[slot], board.w, cells) || !cells.every((cell) => inBoard.has(cell))) return fail();
      const busy = new Set(placed.flatMap((item, at) => (at === slot ? [] : (item ?? []))));
      if (cells.some((cell) => busy.has(cell))) return fail();
      placed[slot] = cells.slice().sort((a, b) => a - b);
    } else if (step.t === 'take') {
      if (!Number.isInteger(step.slot) || step.slot < 0 || step.slot >= placed.length || placed[step.slot] === null) return fail();
      placed[step.slot] = null;
    } else if (step.t === 'swap') {
      if (!board.swap) return fail();
      if (step.slot === null) {
        if (swap) placed[swap.slot] = null;
        swap = null;
        continue;
      }
      if (!Number.isInteger(step.slot) || step.slot < 0 || step.slot >= placed.length || !KINDS.includes(step.kind) || step.kind === board.pieces[step.slot]) return fail();
      if (swap) placed[swap.slot] = null;
      placed[step.slot] = null;
      swap = { slot: step.slot, kind: step.kind };
    } else return fail();
  }
  return { ok: true, kinds: swapped(board.pieces, swap), swap, placed };
}

/** 놓인 칸들 */
export const usedOf = (placed) => new Set(placed.flatMap((item) => item ?? []));

/** 다 덮었는가(모든 조각이 놓였다) */
export const isCovered = (board, placed) => placed.every((item) => item !== null) && usedOf(placed).size === board.cells.length;

/**
 * 쟁반의 조각을 판에 놓을 자리. 모양의 칸 grab을 판의 칸 cell에 맞춘다.
 * @param {number[][]} shape 조각의 모양(왼쪽 위가 0, 0인 칸들)
 * @param {number} grab 모양에서 붙잡은 칸의 차례
 * @param {number} x 붙잡은 칸이 갈 판의 가로 자리
 * @param {number} y 세로 자리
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

/** 그 칸들에 놓을 수 있는가(판 안이고, 놓인 조각과 겹치지 않는다) */
export function fits(board, placed, cells) {
  if (!cells) return false;
  const inBoard = new Set(board.cells);
  const used = usedOf(placed);
  return cells.every((cell) => inBoard.has(cell) && !used.has(cell));
}
