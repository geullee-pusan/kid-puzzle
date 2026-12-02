// 격자 따라 똑같이 자르기의 판과 풀이. 순수 함수만 둔다.
// 판: 가로 w, 세로 h인 모눈 안의 도형(shape: 칸마다 1이면 도형의 칸, 0이면 빈 곳). 도형의 칸 가운데 몇에 그림이 있다(marks: 종류 0부터, 없으면 -1).
// 도형을 칸 사이의 선을 따라 k조각으로 자른다. 조각마다 칸이 옆으로(변으로) 이어져 있어야 하고, 조각은 모두 같은 모양이다(돌리거나 뒤집어서 꼭 겹치면 같은 모양).
// 그림이 있는 판은 조각마다 그림이 종류마다 하나씩 들어야 한다(그래서 그림은 종류마다 꼭 k개씩 있다).
//
// 화면에서는 칸을 조각에 넣어 자른다: 칸마다 조각 번호(0부터 k − 1) 또는 -1(아직 넣지 않음). 같은 번호의 칸들이 한 조각이다.
//
// 풀이 프로그램: 왼쪽 위 첫 칸이 든 조각의 모양을 먼저 정한다. 첫 칸에서 칸을 하나씩 붙여 칸 n ÷ k개짜리 이어진 덩이를 모두 만들어 보고
//   (그림이 있으면 종류마다 하나를 넘지 않게, 남은 칸의 덩이마다 칸 수가 n ÷ k의 배수가 되게), 모양마다 한 번씩
//   그 모양을 돌리고 뒤집어 놓을 수 있는 모든 자리를 늘어놓은 뒤, 아직 비어 있는 맨 앞 칸을 덮는 자리를 차례로 놓아 본다.
//   서로 다른 자르기(칸을 나눈 모습이 다른 것)를 모두 센다. 조각의 번호만 바꾼 것은 같은 자르기다.
//
// 안 되는 판의 까닭(아이가 볼 수 있는 것):
//   'count'  칸 수가 k로 나누어떨어지지 않는다.
//   'stones' 한 칸 건너 돌을 놓으면(바둑판처럼) 같은 모양의 조각은 돌 칸 수가 같거나, 돌 칸과 빈 칸의 수가 서로 바뀌어 있다.
//            조각이 둘이고 돌 칸이 홀수 개이면서 빈 칸과 수가 다르면 안 된다. 조각이 넷이고 조각마다 칸이 짝수 개인데 돌 칸이 홀수 개여도 안 된다.
//   'search' 모든 경우를 해 봐야 안다.

export const MIN_SIDE = 1;
export const MAX_SIDE = 6;
export const MIN_PIECES = 2;
export const MAX_PIECES = 4;
/** 그림의 종류 수 */
export const KINDS = 3;

const isInt = (value) => Number.isInteger(value);

export function copyBoard(board) {
  return { w: board.w, h: board.h, k: board.k, shape: board.shape.slice(), marks: board.marks.slice() };
}

/** 판을 부르는 이름(같은 판은 같은 이름) */
export const boardKey = (board) => `${board.w}x${board.h}/${board.k}:${board.shape.join('')}:${board.marks.map((kind) => (kind < 0 ? '.' : String(kind))).join('')}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 도형의 칸들(작은 번호부터) */
export function shapeCells(board) {
  const cells = [];
  board.shape.forEach((value, cell) => {
    if (value === 1) cells.push(cell);
  });
  return cells;
}

/** 칸마다 옆 칸들(위, 왼쪽, 오른쪽, 아래) */
export function neighborsOf(w, h) {
  const list = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const near = [];
      if (y > 0) near.push((y - 1) * w + x);
      if (x > 0) near.push(y * w + x - 1);
      if (x < w - 1) near.push(y * w + x + 1);
      if (y < h - 1) near.push((y + 1) * w + x);
      list.push(near);
    }
  }
  return list;
}

/** 칸들이 옆으로 이어진 한 덩이인가 */
export function isJoined(w, h, cells) {
  if (cells.length === 0) return false;
  const near = neighborsOf(w, h);
  const inside = new Set(cells);
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length > 0) {
    const cell = stack.pop();
    for (const next of near[cell]) {
      if (inside.has(next) && !seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
    }
  }
  return seen.size === cells.length;
}

/** 종류마다 그림의 수(종류 번호 자리에 수) */
export function markCounts(board, cells = shapeCells(board)) {
  const counts = new Array(KINDS).fill(0);
  for (const cell of cells) if (board.marks[cell] >= 0) counts[board.marks[cell]] += 1;
  return counts;
}

/** 판에 있는 그림의 종류들(작은 것부터) */
export function kindsOf(board) {
  return markCounts(board)
    .map((count, kind) => (count > 0 ? kind : -1))
    .filter((kind) => kind >= 0);
}

/**
 * 판이 쓸 수 있는 값인가. 쓸 수 있으면 null, 아니면 까닭(개발용 글).
 * open이 참이면 그림 수가 아직 k개가 아닌 종류가 있어도 되고 도형이 떨어져 있어도 된다(직접 만들기에서 만드는 중인 판).
 */
export function checkBoard(board, { open = false } = {}) {
  if (!board || typeof board !== 'object') return '판이 없어요';
  const { w, h, k, shape, marks } = board;
  if (!isInt(w) || !isInt(h) || w < MIN_SIDE || h < MIN_SIDE || w > MAX_SIDE || h > MAX_SIDE) return '크기가 맞지 않아요';
  if (!isInt(k) || k < MIN_PIECES || k > MAX_PIECES) return '조각 수가 맞지 않아요';
  if (!Array.isArray(shape) || shape.length !== w * h || !shape.every((value) => value === 0 || value === 1)) return '도형이 맞지 않아요';
  if (!Array.isArray(marks) || marks.length !== w * h || !marks.every((kind) => isInt(kind) && kind >= -1 && kind < KINDS)) return '그림이 맞지 않아요';
  if (marks.some((kind, cell) => kind >= 0 && shape[cell] !== 1)) return '그림은 도형의 칸에만 있어요';
  const counts = markCounts(board);
  if (counts.some((count) => count > k)) return '한 종류는 조각 수까지예요';
  if (open) return null;
  const cells = shapeCells(board);
  if (cells.length < 2 * k) return '칸이 너무 적어요';
  if (!isJoined(w, h, cells)) return '도형이 한 덩이가 아니에요';
  if (counts.some((count) => count !== 0 && count !== k)) return '그림은 종류마다 조각 수만큼 있어야 해요';
  return null;
}

// ---- 모양 ----

/** 칸들의 자리 [x, y] */
const spotsOf = (w, cells) => cells.map((cell) => [cell % w, Math.floor(cell / w)]);

/** 돌리고 뒤집는 여덟 가지 */
const TURNS = [
  ([x, y]) => [x, y],
  ([x, y]) => [-y, x],
  ([x, y]) => [-x, -y],
  ([x, y]) => [y, -x],
  ([x, y]) => [-x, y],
  ([x, y]) => [y, x],
  ([x, y]) => [x, -y],
  ([x, y]) => [-y, -x],
];

/** 자리들을 왼쪽 위로 붙여 줄 세운 것(위에서 아래로, 왼쪽에서 오른쪽으로) */
function normalize(spots) {
  const minX = Math.min(...spots.map(([x]) => x));
  const minY = Math.min(...spots.map(([, y]) => y));
  return spots.map(([x, y]) => [x - minX, y - minY]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

const spotsKey = (spots) => spots.map(([x, y]) => `${x},${y}`).join(' ');

/** 돌리고 뒤집은 모양들(겹치는 것은 한 번) */
export function orientations(spots) {
  const seen = new Map();
  for (const turn of TURNS) {
    const form = normalize(spots.map(turn));
    const key = spotsKey(form);
    if (!seen.has(key)) seen.set(key, form);
  }
  return [...seen.values()];
}

/** 모양의 이름: 돌리고 뒤집은 여덟 가지를 줄마다의 비트로 적어, 가장 앞서는 것(같은 모양이면 같은 이름) */
export function shapeKey(w, cells) {
  let best = null;
  for (const turn of TURNS) {
    let minX = Infinity;
    let minY = Infinity;
    const spots = cells.map((cell) => {
      const spot = turn([cell % w, Math.floor(cell / w)]);
      if (spot[0] < minX) minX = spot[0];
      if (spot[1] < minY) minY = spot[1];
      return spot;
    });
    const rows = [];
    for (const [x, y] of spots) rows[y - minY] = (rows[y - minY] ?? 0) | (1 << (x - minX));
    const key = rows.join(',');
    if (best === null || key < best) best = key;
  }
  return best;
}

/** 두 칸 묶음이 같은 모양인가(돌리거나 뒤집어서 꼭 겹친다) */
export function sameShape(w, one, two) {
  return one.length === two.length && shapeKey(w, one) === shapeKey(w, two);
}

// ---- 돌 놓기(바둑판처럼 한 칸 건너) ----

/** 돌이 놓이는 칸인가: 왼쪽 위 칸과 같은 쪽(가로 + 세로가 짝수)인 칸 */
export const stoneAt = (w, cell) => ((cell % w) + Math.floor(cell / w)) % 2 === 0;

/** 칸들 가운데 돌이 놓인 칸과 놓이지 않은 칸의 수 */
export function stonesOf(w, cells) {
  let stones = 0;
  for (const cell of cells) if (stoneAt(w, cell)) stones += 1;
  return { stones, plain: cells.length - stones };
}

/**
 * 돌 놓기로 보이는 안 되는 판인가. 같은 모양의 조각은 돌 칸 수가 같거나(a, a) 돌 칸과 빈 칸이 바뀌어 있다(a, m − a).
 *   조각 둘: 돌 칸의 합은 2a(짝수)이거나 m(빈 칸과 같은 수)이다. 그래서 돌 칸이 홀수 개이면서 빈 칸과 수가 다르면 안 된다.
 *   조각 넷이고 조각마다 칸이 짝수 개: a와 m − a는 홀짝이 같아서 네 조각의 돌 칸을 더하면 짝수다. 돌 칸이 홀수 개면 안 된다.
 */
export function stoneReason(board) {
  const cells = shapeCells(board);
  const n = cells.length;
  if (n % board.k !== 0) return false;
  const m = n / board.k;
  const { stones, plain } = stonesOf(board.w, cells);
  if (board.k === 2) return stones % 2 === 1 && stones !== plain;
  if (board.k === 4) return m % 2 === 0 && stones % 2 === 1;
  return false;
}

// ---- 칸을 조각에 넣은 모습 ----

/**
 * 칸마다의 조각 번호로 조각들을 본다.
 * @param {object} board 판
 * @param {number[]} owner 칸마다 조각 번호(0부터) 또는 -1
 * @returns {{cells: number[], joined: boolean, counts: number[]}[]} 조각 번호마다: 칸들, 한 덩이인가, 종류마다 그림의 수
 */
export function piecesOf(board, owner) {
  return Array.from({ length: board.k }, (_, piece) => {
    const cells = [];
    owner.forEach((value, cell) => {
      if (value === piece && board.shape[cell] === 1) cells.push(cell);
    });
    return { cells, joined: isJoined(board.w, board.h, cells), counts: markCounts(board, cells) };
  });
}

/** 아직 조각에 넣지 않은 도형의 칸 수 */
export const looseCount = (board, owner) => shapeCells(board).filter((cell) => !(owner[cell] >= 0 && owner[cell] < board.k)).length;

/**
 * 칸을 넣은 모습을 따진다. 모든 칸을 넣었을 때 처음 걸리는 것 하나를 돌려준다(없으면 맞게 자른 것).
 * @returns {{kind: string, piece?: number, other?: number, mark?: number}}
 *   kind 'loose'(넣지 않은 칸이 있다) | 'empty'(빈 조각) | 'apart'(한 덩이가 아닌 조각) | 'size'(칸 수가 다른 두 조각)
 *        | 'shape'(모양이 다른 두 조각) | 'double'(그림이 둘 이상 든 조각) | 'missing'(그림이 없는 조각) | 'ok'
 */
export function judgeCut(board, owner) {
  if (looseCount(board, owner) > 0) return { kind: 'loose' };
  const pieces = piecesOf(board, owner);
  const empty = pieces.findIndex((piece) => piece.cells.length === 0);
  if (empty >= 0) return { kind: 'empty', piece: empty };
  const apart = pieces.findIndex((piece) => !piece.joined);
  if (apart >= 0) return { kind: 'apart', piece: apart };
  for (let one = 0; one < pieces.length; one++) {
    for (let two = one + 1; two < pieces.length; two++) {
      if (pieces[one].cells.length !== pieces[two].cells.length) return { kind: 'size', piece: one, other: two };
    }
  }
  for (let two = 1; two < pieces.length; two++) {
    if (!sameShape(board.w, pieces[0].cells, pieces[two].cells)) return { kind: 'shape', piece: 0, other: two };
  }
  const kinds = kindsOf(board);
  for (let piece = 0; piece < pieces.length; piece++) {
    for (const kind of kinds) if (pieces[piece].counts[kind] > 1) return { kind: 'double', piece, mark: kind };
  }
  for (let piece = 0; piece < pieces.length; piece++) {
    for (const kind of kinds) if (pieces[piece].counts[kind] === 0) return { kind: 'missing', piece, mark: kind };
  }
  return { kind: 'ok' };
}

/** 맞게 자른 것인가 */
export const cutOk = (board, owner) => judgeCut(board, owner).kind === 'ok';

// ---- 풀이 ----

const solveMemo = new Map();

/**
 * 판을 푼다: 맞게 자르는 모든 방법을 센다.
 * @param {object} board 판(checkBoard를 지난 판)
 * @param {{limit?: number, general?: boolean}} options limit: 따져 볼 걸음 수의 위 끝(넘으면 done이 거짓이다).
 *   general: 두 조각도 셋, 넷과 같은 길(모양을 먼저 정하는 길)로 푼다(테스트에서 두 길을 견줄 때 쓴다)
 * @returns {{possible: boolean, count: number, done: boolean, owner: number[]|null, reason: string|null, size: number, stones: number, plain: number, shapes: number}}
 *   count  맞게 자르는 방법의 수(조각의 번호만 바꾼 것은 같은 방법). done이 거짓이면 그때까지 찾은 수
 *   owner  맞게 자른 한 가지(칸마다 조각 번호. 도형 밖은 -1). 안 되는 판은 null
 *   reason 안 되는 까닭. 'count' | 'stones' | 'search'. 되는 판이나 끝까지 못 따진 판은 null
 *   size   한 조각의 칸 수(나누어떨어지지 않으면 0)
 *   stones, plain 도형에서 돌이 놓인 칸과 놓이지 않은 칸의 수
 *   shapes 첫 칸이 든 조각으로 해 본 모양의 가짓수
 */
export function solve(board, { limit = Infinity, general = false } = {}) {
  const key = `${boardKey(board)}#${limit}#${general}`;
  if (solveMemo.has(key)) return solveMemo.get(key);
  if (solveMemo.size >= 2000) solveMemo.clear();
  const result = solveFresh(board, limit, general);
  solveMemo.set(key, result);
  return result;
}

function solveFresh(board, limit, general) {
  const { w, h, k, shape, marks } = board;
  const cells = shapeCells(board);
  const n = cells.length;
  const { stones, plain } = stonesOf(w, cells);
  const base = { stones, plain, shapes: 0 };
  if (n % k !== 0) return { possible: false, count: 0, done: true, owner: null, reason: 'count', size: 0, ...base };
  const m = n / k;
  if (k === 2 && !general) return solveTwo(board, cells, base);
  const near = neighborsOf(w, h);
  const kinds = kindsOf(board);
  const marked = kinds.length > 0;
  let steps = 0;
  let stopped = false;
  const step = () => {
    steps += 1;
    if (steps > limit) stopped = true;
    return stopped;
  };

  // 모양 하나로 잘라 보기: 놓을 수 있는 자리를 늘어놓고, 비어 있는 맨 앞 칸을 덮는 자리를 차례로 놓아 본다
  let count = 0;
  let found = null;
  const owner = new Int8Array(w * h).fill(-1);
  function tryShape(sample) {
    const forms = orientations(spotsOf(w, sample));
    // 맨 앞 칸(모양의 맨 앞 칸이 놓이는 칸)마다 놓을 수 있는 자리들. 쓸 때 처음 한 번 만든다
    const byStart = new Map();
    function placementsAt(start) {
      if (byStart.has(start)) return byStart.get(start);
      const list = [];
      const sx = start % w;
      const sy = Math.floor(start / w);
      for (const form of forms) {
        const [ax, ay] = form[0];
        const placed = [];
        let fits = true;
        const counts = new Array(KINDS).fill(0);
        for (const [x, y] of form) {
          const px = sx + x - ax;
          const py = sy + y - ay;
          if (px < 0 || py < 0 || px >= w || py >= h || shape[py * w + px] !== 1) {
            fits = false;
            break;
          }
          const cell = py * w + px;
          placed.push(cell);
          if (marks[cell] >= 0) counts[marks[cell]] += 1;
        }
        if (!fits) continue;
        if (marked && kinds.some((kind) => counts[kind] !== 1)) continue;
        list.push(placed);
      }
      byStart.set(start, list);
      return list;
    }
    function cover(from, used) {
      if (step()) return;
      let at = from;
      while (at < cells.length && owner[cells[at]] >= 0) at += 1;
      if (at === cells.length) {
        count += 1;
        if (found === null) found = Array.from(owner);
        return;
      }
      for (const placed of placementsAt(cells[at])) {
        if (placed.some((cell) => owner[cell] >= 0)) continue;
        for (const cell of placed) owner[cell] = used;
        cover(at + 1, used + 1);
        for (const cell of placed) owner[cell] = -1;
        if (stopped) return;
      }
    }
    cover(0, 0);
  }

  // 첫 칸이 든 조각의 모양들: 첫 칸에서 칸을 하나씩 붙여 만든 이어진 덩이(같은 덩이는 한 번. 빼기로 한 칸은 다시 붙이지 않는다).
  //    처음 보는 모양이 나오면 바로 그 모양으로 잘라 본다(끝까지 못 따져도 찾은 것은 남는다)
  const first = cells[0];
  const shapes = new Set();
  const inPiece = new Uint8Array(w * h);
  const banned = new Uint8Array(w * h);
  const held = new Array(KINDS).fill(0);
  /** 남은 칸의 덩이마다 칸 수가 m의 배수이고 그림이 종류마다 덩이의 조각 수만큼 있는가 */
  function restFits() {
    const seen = new Uint8Array(w * h);
    for (const start of cells) {
      if (inPiece[start] || seen[start]) continue;
      let size = 0;
      const counts = new Array(KINDS).fill(0);
      const stack = [start];
      seen[start] = 1;
      while (stack.length > 0) {
        const cell = stack.pop();
        size += 1;
        if (marks[cell] >= 0) counts[marks[cell]] += 1;
        for (const next of near[cell]) {
          if (shape[next] === 1 && !inPiece[next] && !seen[next]) {
            seen[next] = 1;
            stack.push(next);
          }
        }
      }
      if (size % m !== 0) return false;
      if (marked && kinds.some((kind) => counts[kind] !== size / m)) return false;
    }
    return true;
  }
  const piece = [];
  function grow(frontier) {
    if (step()) return;
    if (piece.length === m) {
      if (marked && kinds.some((kind) => held[kind] !== 1)) return;
      if (!restFits()) return;
      const name = shapeKey(w, piece);
      if (shapes.has(name)) return;
      shapes.add(name);
      tryShape(piece.slice());
      return;
    }
    const tried = [];
    for (let at = 0; at < frontier.length; at++) {
      const cell = frontier[at];
      const kind = marks[cell];
      if (!(kind >= 0 && held[kind] >= 1)) {
        piece.push(cell);
        inPiece[cell] = 1;
        if (kind >= 0) held[kind] += 1;
        const next = frontier.slice(at + 1);
        for (const other of near[cell]) {
          if (shape[other] === 1 && !inPiece[other] && !banned[other] && !next.includes(other)) next.push(other);
        }
        grow(next);
        piece.pop();
        inPiece[cell] = 0;
        if (kind >= 0) held[kind] -= 1;
        if (stopped) break;
      }
      banned[cell] = 1;
      tried.push(cell);
    }
    for (const cell of tried) banned[cell] = 0;
  }
  piece.push(first);
  inPiece[first] = 1;
  if (marks[first] >= 0) held[marks[first]] += 1;
  banned[first] = 1;
  grow(near[first].filter((cell) => shape[cell] === 1));

  base.shapes = shapes.size;
  const done = !stopped;
  const possible = count > 0;
  let reason = null;
  if (!possible && done) reason = stoneReason(board) ? 'stones' : 'search';
  return { possible, count, done, owner: found, reason, size: m, ...base };
}


/**
 * 두 조각으로 자르기는 다른 길로 푼다. 두 조각이 같은 모양이면 한 조각을 돌리거나 뒤집고 옮겨(g) 다른 조각에 꼭 겹칠 수 있다.
 * g마다: A의 칸 x는 g(x)가 B에 있고, B의 칸 y는 g(y)가 A에 있거나 도형 밖이다. 그래서 칸을 x → g(x)로 이으면
 *   도형 밖에서 들어와 밖으로 나가는 줄은 A, B, A, B, …로 정해지고(칸 수가 짝수여야 한다), 고리는 짝수 칸이면 두 가지다.
 * 고리마다 두 가지를 모두 해 보고 A가 한 덩이인지(그러면 B도 한 덩이다), 그림이 조각마다 하나씩인지 본다. 같은 자르기는 한 번만 센다.
 */
function solveTwo(board, cells, base) {
  const { w, h, marks } = board;
  const n = cells.length;
  const m = n / 2;
  const index = new Int16Array(w * h).fill(-1);
  cells.forEach((cell, at) => {
    index[cell] = at;
  });
  const near = neighborsOf(w, h).map((list) => list.map((cell) => index[cell]));
  const links = cells.map((cell) => near[cell].filter((at) => at >= 0));
  const kinds = kindsOf(board);
  const found = new Set();
  let owner = null;
  const span = w + h;
  const next = new Int16Array(n);
  const prev = new Int16Array(n);
  const side = new Int8Array(n);
  const seen = new Uint8Array(n);
  /** side가 0인 칸들이 한 덩이인가 */
  function joinedA() {
    seen.fill(0);
    let start = -1;
    for (let at = 0; at < n; at++) if (side[at] === 0) start = at;
    const stack = [start];
    seen[start] = 1;
    let size = 0;
    while (stack.length > 0) {
      const at = stack.pop();
      size += 1;
      for (const other of links[at]) {
        if (side[other] === 0 && !seen[other]) {
          seen[other] = 1;
          stack.push(other);
        }
      }
    }
    return size === m;
  }
  function marksSplit() {
    for (const kind of kinds) {
      let inA = 0;
      for (let at = 0; at < n; at++) if (side[at] === 0 && marks[cells[at]] === kind) inA += 1;
      if (inA !== 1) return false;
    }
    return true;
  }
  for (const turn of TURNS) {
    for (let tx = -span; tx <= span; tx++) {
      for (let ty = -span; ty <= span; ty++) {
        prev.fill(-1);
        let fixed = false;
        for (let at = 0; at < n; at++) {
          const [x, y] = turn([cells[at] % w, Math.floor(cells[at] / w)]);
          const gx = x + tx;
          const gy = y + ty;
          const to = gx >= 0 && gy >= 0 && gx < w && gy < h ? index[gy * w + gx] : -1;
          next[at] = to;
          if (to === at) fixed = true;
          if (to >= 0) prev[to] = at;
        }
        if (fixed) continue;
        side.fill(-1);
        let ok = true;
        // 도형 밖에서 들어오는 줄: A부터 번갈아 놓고, 끝 칸이 B여야 한다
        for (let at = 0; at < n && ok; at++) {
          if (prev[at] >= 0) continue;
          let value = 0;
          for (let walk = at; walk >= 0; walk = next[walk]) {
            side[walk] = value;
            value ^= 1;
          }
          if (value !== 0) ok = false;
        }
        if (!ok) continue;
        // 고리: 짝수 칸이면 두 가지
        const rings = [];
        for (let at = 0; at < n && ok; at++) {
          if (side[at] >= 0) continue;
          const ring = [];
          for (let walk = at; side[walk] < 0; walk = next[walk]) {
            side[walk] = 2;
            ring.push(walk);
          }
          if (ring.length % 2 === 1) ok = false;
          rings.push(ring);
        }
        if (!ok) continue;
        for (let mask = 0; mask < 2 ** rings.length; mask++) {
          rings.forEach((ring, at) => {
            const startValue = (mask >> at) & 1;
            ring.forEach((walk, step) => {
              side[walk] = startValue ^ (step & 1);
            });
          });
          if (!joinedA() || !marksSplit()) continue;
          // 첫 칸이 든 조각을 이름으로 쓴다
          const mine = side[0];
          let key = '';
          for (let at = 0; at < n; at++) key += side[at] === mine ? '1' : '0';
          if (found.has(key)) continue;
          found.add(key);
          if (owner === null) {
            owner = new Array(w * h).fill(-1);
            for (let at = 0; at < n; at++) owner[cells[at]] = side[at] === mine ? 0 : 1;
          }
        }
      }
    }
  }
  const possible = found.size > 0;
  return { possible, count: found.size, done: true, owner, reason: possible ? null : stoneReason(board) ? 'stones' : 'search', size: m, ...base, shapes: 0 };
}
