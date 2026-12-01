// 제 몸에 닿지 않는 가장 긴 뱀: 판의 규격, 뱀이 한 칸 자랄 수 있는지, 닿는 칸, 가장 긴 뱀의 길이(풀이). 순수 함수만 둔다.
//
// 판: { w, h, rocks, start, strip }
//   w, h    가로·세로 칸 수. 칸 번호는 왼쪽 위 칸이 0이고 줄마다 왼쪽에서 오른쪽으로 센다
//   rocks   돌이 놓인 칸(뱀이 들어가지 못한다)
//   start   뱀이 출발하는 칸(꼬리 자리). null이면 아무 칸에서나 출발한다
//   strip   줄 판(가로로 긴 두 줄·세 줄 판)인가. 그런 판은 더 짧은 같은 줄 판의 가장 긴 뱀을 표로 보이고 먼저 짐작을 적는다
// 뱀: 칸 번호의 줄(path). 맨 앞이 꼬리, 맨 뒤가 머리다. 길이는 칸의 수다.
//   위아래·왼쪽·오른쪽으로 이웃한 칸으로만 자라고, 한 번 지난 칸에는 다시 가지 않는다.
//   뱀에서 바로 이어지지 않은 두 칸은 옆으로(변을 맞대고) 닿으면 안 된다. 모서리끼리만 닿는 것은 괜찮다.
// 풀이(solve): 출발 칸마다 머리를 한 칸씩 늘려 보는 깊이 우선 찾기. 지금 길이 + 머리에서 갈 수 있는 빈칸의 수가
//   지금까지 찾은 가장 긴 뱀보다 길지 않으면 그 갈래는 더 보지 않는다. 판 하나는 적어 두고 다시 쓴다.

/** 판의 크기 범위. 줄 판은 세로가 셋까지이고 가로가 STRIP_MAX까지다 */
export const MIN_SIDE = 2;
export const MAX_SIDE = 6;
export const STRIP_MAX = 9;

export const xyOf = (w, cell) => [cell % w, Math.floor(cell / w)];
export const cellOf = (w, x, y) => y * w + x;

/** 칸의 이웃(위, 오른쪽, 아래, 왼쪽 차례. 판 안의 것만) */
export function neighbours(w, h, cell) {
  const [x, y] = xyOf(w, cell);
  const list = [];
  if (y > 0) list.push(cell - w);
  if (x < w - 1) list.push(cell + 1);
  if (y < h - 1) list.push(cell + w);
  if (x > 0) list.push(cell - 1);
  return list;
}

/** 두 칸이 변을 맞대고 이웃한가 */
export function nextTo(w, a, b) {
  const [ax, ay] = xyOf(w, a);
  const [bx, by] = xyOf(w, b);
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
}

/** 판이 규격에 맞으면 null, 아니면 까닭(개발용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  const { w, h, rocks, start, strip } = board;
  if (!Number.isInteger(w) || !Number.isInteger(h) || h < 1 || w < 1) return 'size';
  if (typeof strip !== 'boolean') return 'strip';
  if (strip) {
    if (h < MIN_SIDE || h > 3 || w < 3 || w > STRIP_MAX) return 'size';
  } else if (w < MIN_SIDE || h < MIN_SIDE || w > MAX_SIDE || h > MAX_SIDE) return 'size';
  if (!Array.isArray(rocks) || !rocks.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < w * h)) return 'rocks';
  if (new Set(rocks).size !== rocks.length || rocks.some((cell, index) => index > 0 && rocks[index - 1] > cell)) return 'rocks';
  if (strip && (rocks.length > 0 || start !== null)) return 'strip';
  if (start !== null && (!Number.isInteger(start) || start < 0 || start >= w * h || rocks.includes(start))) return 'start';
  if (w * h - rocks.length < 2) return 'cells';
  return null;
}

export const copyBoard = (board) => ({ w: board.w, h: board.h, rocks: [...board.rocks], start: board.start, strip: board.strip === true });
export const boardKey = (board) => `${board.w}x${board.h}|${board.rocks.join(',')}|${board.start ?? '-'}|${board.strip ? 's' : ''}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 돌이 없는 칸의 수 */
export const freeCount = (board) => board.w * board.h - board.rocks.length;

/** 처음 뱀: 출발 칸이 정해진 판은 그 칸 하나, 아니면 빈 뱀 */
export const firstPath = (board) => (board.start === null ? [] : [board.start]);

/** 몸(머리를 뺀 칸)에 옆으로 닿는 뱀의 칸들 */
export function touchingBody(board, path, cell) {
  const { w } = board;
  return path.slice(0, -1).filter((body) => nextTo(w, body, cell));
}

/**
 * 머리를 그 칸으로 한 칸 늘릴 수 있는가.
 * @returns {{ok: true} | {ok: false, reason: 'outside'|'rock'|'body'|'far'|'touch'|'start', touching?: number[]}}
 *   outside 판 밖, rock 돌, body 이미 뱀의 몸, far 머리 바로 옆 칸이 아니다, touch 몸에 옆으로 닿는다(닿는 칸들),
 *   start 출발 칸이 정해진 판에서 빈 뱀(일어나지 않는다)
 */
export function stepCheck(board, path, cell) {
  const { w, h } = board;
  if (!Number.isInteger(cell) || cell < 0 || cell >= w * h) return { ok: false, reason: 'outside' };
  if (board.rocks.includes(cell)) return { ok: false, reason: 'rock' };
  if (path.includes(cell)) return { ok: false, reason: 'body' };
  if (path.length === 0) return board.start === null || board.start === cell ? { ok: true } : { ok: false, reason: 'start' };
  if (!nextTo(w, path.at(-1), cell)) return { ok: false, reason: 'far' };
  const touching = touchingBody(board, path, cell);
  if (touching.length > 0) return { ok: false, reason: 'touch', touching };
  return { ok: true };
}

/** 뱀이 규칙을 지키는가(처음부터 한 칸씩 다시 놓아 본다) */
export function validPath(board, path) {
  if (!Array.isArray(path)) return false;
  if (board.start !== null && path.length > 0 && path[0] !== board.start) return false;
  for (let at = 0; at < path.length; at++) {
    if (!stepCheck(board, path.slice(0, at), path[at]).ok) return false;
  }
  return true;
}

/** 머리가 더 갈 수 있는 칸들(빈 뱀이면 출발할 수 있는 칸들) */
export function nextCells(board, path) {
  const { w, h } = board;
  if (path.length === 0) {
    if (board.start !== null) return [board.start];
    return Array.from({ length: w * h }, (_, cell) => cell).filter((cell) => !board.rocks.includes(cell));
  }
  return neighbours(w, h, path.at(-1)).filter((cell) => stepCheck(board, path, cell).ok);
}

/** 막혔는가: 뱀이 있는데 머리가 더 갈 칸이 없다 */
export const isStuck = (board, path) => path.length > 0 && nextCells(board, path).length === 0;

/**
 * 닿는 칸: 몸(머리를 뺀 칸)에 옆으로 닿아서 뱀이 이제 쓸 수 없는 빈칸들("닿는 칸 보기" 도구가 표시한다).
 * 머리에만 닿는 칸은 넣지 않는다(머리가 다음에 그리로 갈 수 있다).
 */
export function touchedCells(board, path) {
  const { w, h } = board;
  const used = new Set(path);
  const rocks = new Set(board.rocks);
  const found = new Set();
  for (const body of path.slice(0, -1)) {
    for (const cell of neighbours(w, h, body)) if (!used.has(cell) && !rocks.has(cell)) found.add(cell);
  }
  return [...found].sort((a, b) => a - b);
}

/**
 * 가장 긴 뱀. 출발 칸이 정해진 판은 그 칸에서 출발하는 뱀만 본다.
 * @param {object} board
 * @param {{from?: number|null}} options from: 이 칸에서 출발하는 뱀만 본다(정해진 출발 칸 대신)
 * @returns {{max: number, path: number[]}} 가장 긴 뱀의 길이와 그런 뱀 하나
 */
export function longest(board, { from = board.start } = {}) {
  const { w, h } = board;
  const n = w * h;
  const near = Array.from({ length: n }, (_, cell) => neighbours(w, h, cell));
  const rock = new Uint8Array(n);
  for (const cell of board.rocks) rock[cell] = 1;
  const inPath = new Uint8Array(n);
  // 몸(머리를 뺀 칸) 가운데 이 칸에 옆으로 닿는 칸의 수
  const block = new Uint8Array(n);
  const mark = new Uint32Array(n);
  const queue = new Int32Array(n);
  let stamp = 0;
  const path = [];
  let best = 0;
  let bestPath = [];

  /** 머리에서 갈 수 있는 빈칸의 수(위 끝) */
  function reach(head) {
    stamp += 1;
    let size = 0;
    let read = 0;
    let write = 0;
    for (const cell of near[head]) {
      if (!inPath[cell] && !rock[cell] && block[cell] === 0 && mark[cell] !== stamp) {
        mark[cell] = stamp;
        queue[write++] = cell;
      }
    }
    while (read < write) {
      const cell = queue[read++];
      size += 1;
      for (const next of near[cell]) {
        if (mark[next] !== stamp && !inPath[next] && !rock[next] && block[next] === 0) {
          mark[next] = stamp;
          queue[write++] = next;
        }
      }
    }
    return size;
  }

  function grow(head) {
    if (path.length > best) {
      best = path.length;
      bestPath = path.slice();
    }
    if (best === n || path.length + reach(head) <= best) return;
    for (const cell of near[head]) {
      if (inPath[cell] || rock[cell] || block[cell]) continue;
      // 머리가 몸이 되므로 머리의 이웃은 이제 몸에 닿는 칸이다
      for (const side of near[head]) block[side] += 1;
      inPath[cell] = 1;
      path.push(cell);
      grow(cell);
      path.pop();
      inPath[cell] = 0;
      for (const side of near[head]) block[side] -= 1;
    }
  }

  const starts = from === null ? Array.from({ length: n }, (_, cell) => cell).filter((cell) => !rock[cell]) : [from];
  for (const start of starts) {
    if (rock[start]) continue;
    inPath[start] = 1;
    path.push(start);
    grow(start);
    path.pop();
    inPath[start] = 0;
  }
  return { max: best, path: bestPath };
}

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();

/**
 * 풀이: 이 판의 가장 긴 뱀의 길이와 그런 뱀 하나.
 * @returns {{possible: true, max: number, path: number[]}}
 */
export function solve(board) {
  const key = boardKey(board);
  if (!solved.has(key)) {
    const found = longest(board);
    solved.set(key, { possible: true, max: found.max, path: found.path });
  }
  return solved.get(key);
}

/** 출발 칸마다의 가장 긴 뱀의 길이(돌 칸은 0) */
export function maxByStart(board) {
  const plain = { ...copyBoard(board), start: null };
  return Array.from({ length: board.w * board.h }, (_, cell) => (board.rocks.includes(cell) ? 0 : solve({ ...plain, start: cell }).max));
}

/** 두 줄·세 줄 판(돌 없음)의 가장 긴 뱀: 줄 판의 표에 쓴다 */
export const stripMax = (rows, cols) => solve({ w: cols, h: rows, rocks: [], start: null, strip: false }).max;

/** 칸의 출발 자리 갈래: 'corner'(모서리 칸) | 'edge'(가장자리) | 'inner'(안쪽) */
export function placeOf(w, h, cell) {
  const [x, y] = xyOf(w, cell);
  const onX = x === 0 || x === w - 1;
  const onY = y === 0 || y === h - 1;
  if (onX && onY) return 'corner';
  if (onX || onY) return 'edge';
  return 'inner';
}
