// 대각선이 지나는 칸의 판과 풀이. 순수 함수만 둔다.
// 직사각형 판: 가로 w칸, 세로 h칸. 칸 (i, j)는 왼쪽에서 i번째(0부터), 위에서 j번째(0부터) 칸이고, 칸 번호는 j × w + i다.
// 대각선은 왼쪽 위 꼭짓점 (0, 0)에서 오른쪽 아래 꼭짓점 (w, h)까지 긋는다(아래로 갈수록 y가 크다).
// 선이 칸을 지난다: 선분의 안쪽(두 끝을 뺀 것)이 칸의 안쪽(테두리를 뺀 것)과 만난다. 꼭짓점만 스치는 칸은 세지 않는다.
//
// 계산은 모두 정수로 한다(소수를 쓰지 않는다). 점 (x, y)가 선의 어느 쪽에 있는지는 h·x − w·y의 부호로 안다.
//   칸 (i, j)의 네 꼭짓점에서 이 값이 가장 큰 곳은 (i + 1, j), 가장 작은 곳은 (i, j + 1)이다.
//   선이 칸의 안쪽을 지나는 것은 가장 작은 값 < 0 < 가장 큰 값일 때와 같다(선은 판 끝에서 끝까지 이어져 있어서, 판 안의 칸이면 선분이 닿는다).
//   꼭짓점만 스치는 칸: 안쪽을 지나지 않는데 네 꼭짓점 가운데 하나가 선 위에 있다(값이 0).
//
// 판의 종류(kind):
//   tap   칸 누르기: { kind: 'tap', w, h, guess } 대각선을 긋고 선이 지나는 칸을 모두 누른다. guess가 참이면 긋기 전에 몇 칸일지 짐작한다
//   table 표 만들기: { kind: 'table', rows: [[w, h], …], guesses: [[w, h], …] } 크기마다 칸 누르기를 하고 표에 적는다. 짐작하는 크기(guesses)는 짐작부터 한다
//   lock  긋지 않고 맞히기: { kind: 'lock', w, h } 선이 지나는 칸 수를 자물쇠에 넣는다
//   same  같은 수 찾기: { kind: 'same', w, h, options: [[w, h], …] } 선이 지나는 칸 수가 (w, h) 판과 같은 판을 모두 고른다

/** 판의 크기: 가로와 세로 1칸에서 20칸까지 */
export const MIN_SIDE = 1;
export const MAX_SIDE = 20;
/** 칸을 누르는 판의 크기(1180×820 화면의 판 칸에 칸 하나가 44픽셀 넘게 들어가는 크기) */
export const TAP_MAX_W = 10;
export const TAP_MAX_H = 8;
/** 표 만들기의 줄 수, 같은 수 찾기의 고를 판 수 */
export const TABLE_ROWS = 4;
export const TABLE_GUESSES = 2;
export const SAME_OPTIONS = 5;

export const KINDS = ['tap', 'table', 'lock', 'same'];

/** 두 수를 함께 나누어떨어지게 하는 가장 큰 수(유클리드 호제법) */
export function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
}

const sideOk = (n) => Number.isInteger(n) && n >= MIN_SIDE && n <= MAX_SIDE;
const pairOk = (pair) => Array.isArray(pair) && pair.length === 2 && sideOk(pair[0]) && sideOk(pair[1]);

/** 칸을 누를 수 있는 크기인가 */
export const tapFits = (w, h) => sideOk(w) && sideOk(h) && w <= TAP_MAX_W && h <= TAP_MAX_H;

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !KINDS.includes(board.kind)) return 'no-board';
  if (board.kind === 'tap') {
    if (!tapFits(board.w, board.h)) return 'size';
    if (typeof board.guess !== 'boolean') return 'guess';
    return null;
  }
  if (board.kind === 'table') {
    if (!Array.isArray(board.rows) || !Array.isArray(board.guesses) || board.rows.length < 1 || board.rows.length + board.guesses.length > 8) return 'rows';
    if (![...board.rows, ...board.guesses].every((pair) => pairOk(pair) && tapFits(pair[0], pair[1]))) return 'size';
    const keys = [...board.rows, ...board.guesses].map(([w, h]) => `${w}x${h}`);
    if (new Set(keys).size !== keys.length) return 'rows';
    return null;
  }
  if (!sideOk(board.w) || !sideOk(board.h)) return 'size';
  if (board.kind === 'same') {
    if (!Array.isArray(board.options) || board.options.length < 2 || board.options.length > 6 || !board.options.every(pairOk)) return 'options';
    const keys = [[board.w, board.h], ...board.options].map(([w, h]) => `${w}x${h}`);
    if (new Set(keys).size !== keys.length) return 'options';
  }
  return null;
}

export function copyBoard(board) {
  if (board.kind === 'tap') return { kind: 'tap', w: board.w, h: board.h, guess: board.guess };
  if (board.kind === 'table') return { kind: 'table', rows: board.rows.map((pair) => pair.slice()), guesses: board.guesses.map((pair) => pair.slice()) };
  if (board.kind === 'lock') return { kind: 'lock', w: board.w, h: board.h };
  return { kind: 'same', w: board.w, h: board.h, options: board.options.map((pair) => pair.slice()) };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  const pairs = (list) => list.map(([w, h]) => `${w}x${h}`).join('.');
  if (board.kind === 'tap') return `tap:${board.w}x${board.h}:${board.guess ? 'g' : '-'}`;
  if (board.kind === 'table') return `table:${pairs(board.rows)}:${pairs(board.guesses)}`;
  if (board.kind === 'lock') return `lock:${board.w}x${board.h}`;
  return `same:${board.w}x${board.h}:${pairs(board.options)}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

// ---- 선과 칸 ----

/** 점 (x, y)가 선의 어느 쪽에 있는가: h·x − w·y(0이면 선 위) */
const side = (w, h, x, y) => h * x - w * y;

/** 선이 칸 (i, j)의 안쪽을 지나는가 */
export function passes(w, h, i, j) {
  return side(w, h, i, j + 1) < 0 && side(w, h, i + 1, j) > 0;
}

/** 선이 칸 (i, j)의 꼭짓점만 스치는가(안쪽은 지나지 않는다) */
export function touchesCorner(w, h, i, j) {
  if (passes(w, h, i, j)) return false;
  return [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].some(([x, y]) => side(w, h, x, y) === 0);
}

/** 선이 지나는 칸 번호들(작은 것부터) */
export function cellsOf(w, h) {
  const cells = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (passes(w, h, i, j)) cells.push(j * w + i);
  return cells;
}

/** 선이 지나는 판 안쪽의 꼭짓점들(두 끝은 빼고, 왼쪽 위부터) [x, y] */
export function hitsOf(w, h) {
  const hits = [];
  for (let x = 1; x < w; x++) {
    // 선 위의 점은 h·x가 w로 나누어떨어질 때다
    if ((h * x) % w === 0) hits.push([x, (h * x) / w]);
  }
  return hits;
}

/**
 * 선이 금을 넘는 곳(왜 그럴까?의 그림): 세로 금(x = 1 … w − 1)과 가로 금(y = 1 … h − 1)을 넘는 점.
 * 꼭짓점에서는 두 금을 함께 넘는다. 점은 분수로 적는다: [x의 분자, y의 분자, 분모]
 */
export function crossingsOf(w, h) {
  const vertical = [];
  const horizontal = [];
  for (let x = 1; x < w; x++) if ((h * x) % w !== 0) vertical.push([x * w, h * x, w]);
  for (let y = 1; y < h; y++) if ((w * y) % h !== 0) horizontal.push([w * y, y * h, h]);
  return { vertical, horizontal, both: hitsOf(w, h) };
}

/** 판 하나의 풀이: 지나는 칸, 그 수, 꼭짓점 */
export function solveSize(w, h) {
  const cells = cellsOf(w, h);
  const hits = hitsOf(w, h);
  return { w, h, cells, count: cells.length, hits: hits.length, points: hits };
}

const sizeMemo = new Map();
/** 한 번 푼 크기는 적어 둔다 */
export function sizeOnce(w, h) {
  const key = `${w}x${h}`;
  if (!sizeMemo.has(key)) sizeMemo.set(key, solveSize(w, h));
  return sizeMemo.get(key);
}

/** 선이 지나는 칸 수 */
export const countOf = (w, h) => sizeOnce(w, h).count;

/** 칸 누르기를 하는 크기들(표 만들기는 줄의 크기, 그다음 짐작하는 크기) */
export function stepsOf(board) {
  if (board.kind === 'tap') return [{ w: board.w, h: board.h, guess: board.guess }];
  if (board.kind === 'table') return [...board.rows.map(([w, h]) => ({ w, h, guess: false })), ...board.guesses.map(([w, h]) => ({ w, h, guess: true }))];
  return [];
}

/**
 * 판을 푼다. 모든 판이 되는 판이다(possible은 늘 참).
 *   tap, lock: { count, hits, cells }
 *   table: { steps: [{ w, h, count, hits }] }
 *   same: { count(기준 판), hits, answer(같은 수인 고를 판의 번호들), counts(고를 판마다의 수) }
 */
export function solve(board) {
  if (board.kind === 'table') return { possible: true, steps: stepsOf(board).map(({ w, h }) => ({ w, h, count: countOf(w, h), hits: sizeOnce(w, h).hits })) };
  const { count, hits, cells } = sizeOnce(board.w, board.h);
  if (board.kind === 'same') {
    const counts = board.options.map(([w, h]) => countOf(w, h));
    return { possible: true, count, hits, counts, answer: counts.flatMap((n, index) => (n === count ? [index] : [])) };
  }
  return { possible: true, count, hits, cells: cells.slice() };
}

/** 틀린 칸을 눌렀을 때 그 칸의 사실: 'corner'(꼭짓점만 스친다), 'away'(선이 닿지 않는다), 칸이 맞으면 null */
export function cellFact(w, h, cell) {
  const i = cell % w;
  const j = Math.floor(cell / w);
  if (passes(w, h, i, j)) return null;
  return touchesCorner(w, h, i, j) ? 'corner' : 'away';
}

// ---- 누른 차례 다시 해 보기 ----

/**
 * 지금 크기에서 누른 차례(trail)를 처음부터 다시 한다.
 *   칸 누르기: 'line'은 대각선 긋기, 수는 칸 번호(누르면 칠하고 다시 누르면 지운다). 선을 긋기 전의 칸, 선이 지나지 않는 칸은 적히지 않는다
 *   같은 수 찾기: 수는 고를 판의 번호(누르면 고르고 다시 누르면 그만둔다)
 * @returns {{ok: boolean, line: boolean, marks: number[]}}
 */
export function replay(size, trail, optionCount = 0) {
  if (!Array.isArray(trail)) return { ok: false, line: false, marks: [] };
  const on = new Set();
  let line = false;
  for (const move of trail) {
    if (size === null) {
      if (!Number.isInteger(move) || move < 0 || move >= optionCount) return { ok: false, line, marks: [...on] };
    } else if (move === 'line') {
      if (line) return { ok: false, line, marks: [...on] };
      line = true;
      continue;
    } else if (!line || !Number.isInteger(move) || move < 0 || move >= size.w * size.h || cellFact(size.w, size.h, move) !== null) {
      return { ok: false, line, marks: [...on] };
    }
    if (on.has(move)) on.delete(move);
    else on.add(move);
  }
  return { ok: true, line, marks: [...on].sort((a, b) => a - b) };
}

/** 칠한 칸이 선이 지나는 칸과 꼭 같은가 */
export function allFound(size, marks) {
  const cells = sizeOnce(size.w, size.h).cells;
  return marks.length === cells.length && cells.every((cell) => marks.includes(cell));
}
