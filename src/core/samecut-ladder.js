// 격자 따라 똑같이 자르기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 조각의 모양, 놓는 자리, 그림의 자리는 시드 난수(rng.js)로 고른다.
//
// 되는 판은 조각 하나의 모양을 아무렇게나 키운 뒤, 그 모양을 돌리고 뒤집어 k번 이어 붙여 만든다(그래서 늘 자를 수 있다).
// 그림이 있는 판은 이어 붙인 조각마다 그림을 종류마다 하나씩 놓는다.
//   1단계 둘로 똑같이: 그림 없이 두 조각. 조각은 3~6칸.
//   2단계 셋, 넷으로: 그림 없이 세 조각(3~5칸)이나 네 조각(3~4칸).
//   3단계 그림 한 벌씩: 그림 두 종류, 두 조각(4~7칸)이나 세 조각(3~5칸). 그림 없이 자르는 방법보다 그림을 지키는 방법이 적은 판만 낸다.
//   4단계 될까요 안 될까요?: 두~네 조각, 그림은 없거나 두 종류. 셋에 하나는 안 되는 판이다.
//   5단계 빠듯한 판: 그림 세 종류, 세 조각(5~6칸)이나 네 조각(4~6칸). 되는 판은 자르는 방법이 두 가지 이하다. 셋에 하나는 안 되는 판이다.
// 안 되는 판은 아이가 볼 수 있는 까닭이 있는 판만 낸다:
//   칸 수가 조각 수로 나누어떨어지지 않는 판('count'), 한 칸 건너 돌을 놓으면 돌 칸 수로 안 되는 판('stones', src/core/samecut.js의 stoneReason).
// 모든 경우를 따져야만 아는 안 되는 판은 사다리에 내지 않는다(직접 만들기에서만 선생님이 말한다).
import { KINDS, MAX_SIDE, boardKey, checkBoard, copyBoard, isJoined, kindsOf, orientations, sameBoard, shapeCells, solve, stoneReason } from './samecut.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag      'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode     'two'(둘로 똑같이) | 'more'(셋, 넷으로) | 'marks'(그림 한 벌씩) | 'maybe'(될까요 안 될까요?) | 'tight'(빠듯한 판) | 'make'(직접 만든다)
 *   cuts     낼 수 있는 [조각 수, 조각의 칸 수 [적게, 많이]] 목록
 *   kinds    그림의 종류 수 [적게, 많이]
 *   side     판의 가로·세로의 위 끝
 *   mixesNo  안 되는 판이 섞이는가
 *   few      되는 판의 자르는 방법의 수의 위 끝(없으면 묻지 않는다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'two', mixesNo: false, cuts: [[2, [3, 6]]], kinds: [0, 0], side: 5 },
  { level: 2, tag: 'basic', mode: 'more', mixesNo: false, cuts: [[3, [3, 5]], [4, [3, 4]]], kinds: [0, 0], side: 5 },
  { level: 3, tag: 'applied', mode: 'marks', mixesNo: false, cuts: [[2, [4, 7]], [3, [3, 5]]], kinds: [2, 2], side: 5 },
  { level: 4, tag: 'applied', mode: 'maybe', mixesNo: true, cuts: [[2, [4, 7]], [3, [3, 5]], [4, [3, 4]]], kinds: [0, 2], side: 6 },
  { level: 5, tag: 'challenge', mode: 'tight', mixesNo: true, few: 2, cuts: [[3, [5, 6]], [4, [4, 6]]], kinds: [3, 3], side: 6 },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 줄마다의 글자로 판을 만든다: '#' 도형의 칸, '.' 빈 곳, 'a' 'b' 'c' 그림이 든 칸 */
export function rowsBoard(rows, k) {
  const shape = [];
  const marks = [];
  for (const row of rows) {
    for (const ch of row) {
      shape.push(ch === '.' ? 0 : 1);
      marks.push('abc'.indexOf(ch));
    }
  }
  return { w: rows[0].length, h: rows.length, k, shape, marks };
}

/** 1단계의 첫 판: 두 줄로 어긋나게 놓인 여섯 칸을 두 조각으로(자르는 방법은 두 가지) */
export const FIRST = rowsBoard(['###.', '.###'], 2);
/** 4단계의 첫 안 되는 판(2번): 가로세로 3칸 네모를 두 조각으로(칸이 9개) */
export const FIRST_NO = rowsBoard(['###', '###', '###'], 2);
/** 4단계의 둘째 안 되는 판(5번): 가로세로 3칸 네모에서 위 가운데 칸을 뺀 모양을 두 조각으로(돌 칸 5개, 돌 없는 칸 3개) */
export const FIRST_STONES = rowsBoard(['#.#', '###', '###'], 2);

/** 판을 만들어 볼 수 있는 가장 많은 횟수(넘으면 첫 판으로 대신한다) */
const TRIES = 400;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

export const solveOnce = (board) => solve(board);

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 셋에 하나. 연달아 나오지 않는다) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && (seed - 1) % 3 === 1;

/** 안 되는 판의 까닭: 4단계는 셋에 하나가 칸 수, 나머지는 돌. 5단계는 모두 돌(네 조각) */
export const noReasonAt = (rung, seed) => (rung.mode === 'maybe' && Math.floor((seed - 2) / 3) % 3 === 0 ? 'count' : 'stones');

/** 순서를 섞는다(시드 난수) */
function shuffle(rng, list) {
  const out = list.slice();
  for (let at = out.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [out[at], out[other]] = [out[other], out[at]];
  }
  return out;
}

/** 칸 size개짜리 이어진 모양을 아무렇게나 키운다(자리 [x, y]의 목록) */
function growPiece(rng, size) {
  const spots = [[0, 0]];
  const has = (x, y) => spots.some(([sx, sy]) => sx === x && sy === y);
  while (spots.length < size) {
    const [x, y] = spots[randInt(rng, 0, spots.length - 1)];
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][randInt(rng, 0, 3)];
    if (!has(x + dx, y + dy)) spots.push([x + dx, y + dy]);
  }
  return spots;
}

/** 자리 목록을 판으로(왼쪽 위에 붙인다). 조각 번호도 함께 */
function boardFromSpots(placed, k, side) {
  const all = placed.flat();
  const minX = Math.min(...all.map(([x]) => x));
  const minY = Math.min(...all.map(([, y]) => y));
  const w = Math.max(...all.map(([x]) => x)) - minX + 1;
  const h = Math.max(...all.map(([, y]) => y)) - minY + 1;
  if (w > side || h > side || w < 2 || h < 2) return null;
  const shape = new Array(w * h).fill(0);
  const owner = new Array(w * h).fill(-1);
  placed.forEach((spots, piece) => {
    for (const [x, y] of spots) {
      shape[(y - minY) * w + (x - minX)] = 1;
      owner[(y - minY) * w + (x - minX)] = piece;
    }
  });
  return { board: { w, h, k, shape, marks: new Array(w * h).fill(-1) }, owner };
}

/**
 * 같은 모양 k개를 이어 붙인 판. 첫 조각을 놓고, 놓인 조각에 옆으로 닿고 겹치지 않는 자리에 돌리거나 뒤집은 조각을 하나씩 붙인다.
 * @returns {{board: object, owner: number[]}|null} 판과 이어 붙인 조각(칸마다 조각 번호). 판이 side를 넘으면 null
 */
function assembled(rng, k, size, side) {
  const forms = orientations(growPiece(rng, size));
  const placed = [forms[randInt(rng, 0, forms.length - 1)]];
  const taken = new Set(placed[0].map(([x, y]) => `${x},${y}`));
  for (let piece = 1; piece < k; piece++) {
    // 붙일 수 있는 자리를 여럿 찾아 놓인 칸과 가장 많이 닿는 자리를 고른다(도형이 가늘게 뻗지 않게)
    let best = null;
    let bestTouch = 0;
    let found = 0;
    for (let attempt = 0; attempt < 80 && found < 8; attempt++) {
      const form = forms[randInt(rng, 0, forms.length - 1)];
      // 놓인 칸 하나 옆의 빈 자리에 조각의 칸 하나를 맞춘다
      const [bx, by] = [...taken][randInt(rng, 0, taken.size - 1)].split(',').map(Number);
      const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][randInt(rng, 0, 3)];
      const [fx, fy] = form[randInt(rng, 0, form.length - 1)];
      const spots = form.map(([x, y]) => [x - fx + bx + dx, y - fy + by + dy]);
      if (spots.some(([x, y]) => taken.has(`${x},${y}`))) continue;
      const all = [...taken].map((key) => key.split(',').map(Number)).concat(spots);
      const width = Math.max(...all.map(([x]) => x)) - Math.min(...all.map(([x]) => x)) + 1;
      const height = Math.max(...all.map(([, y]) => y)) - Math.min(...all.map(([, y]) => y)) + 1;
      if (width > side || height > side) continue;
      found += 1;
      let touch = 0;
      for (const [x, y] of spots) for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (taken.has(`${x + ox},${y + oy}`)) touch += 1;
      if (touch > bestTouch) {
        best = spots;
        bestTouch = touch;
      }
    }
    if (!best) return null;
    placed.push(best);
    for (const [x, y] of best) taken.add(`${x},${y}`);
  }
  return boardFromSpots(placed, k, side);
}

/** 이어 붙인 조각마다 그림을 종류마다 하나씩 놓는다 */
function markPieces(rng, board, owner, kinds) {
  const marks = new Array(board.w * board.h).fill(-1);
  for (let piece = 0; piece < board.k; piece++) {
    const cells = shuffle(
      rng,
      owner.flatMap((value, cell) => (value === piece ? [cell] : [])),
    );
    kinds.forEach((kind, at) => {
      marks[cells[at]] = kind;
    });
  }
  return { ...board, marks };
}

/** 도형의 칸 가운데 아무 데나 그림을 종류마다 k개씩 놓는다 */
function scatterMarks(rng, board, kinds) {
  const cells = shuffle(rng, shapeCells(board));
  const marks = new Array(board.w * board.h).fill(-1);
  let at = 0;
  for (const kind of kinds) for (let copy = 0; copy < board.k; copy++) marks[cells[at++]] = kind;
  return { ...board, marks };
}

/** 칸 n개짜리 이어진 도형을 아무렇게나 키운 판(가로·세로가 side 안) */
function looseShape(rng, n, k, side) {
  const spots = [[0, 0]];
  const has = (x, y) => spots.some(([sx, sy]) => sx === x && sy === y);
  let guard = 0;
  while (spots.length < n && guard < 4000) {
    guard += 1;
    const [x, y] = spots[randInt(rng, 0, spots.length - 1)];
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][randInt(rng, 0, 3)];
    if (has(x + dx, y + dy)) continue;
    const all = [...spots, [x + dx, y + dy]];
    const width = Math.max(...all.map(([sx]) => sx)) - Math.min(...all.map(([sx]) => sx)) + 1;
    const height = Math.max(...all.map(([, sy]) => sy)) - Math.min(...all.map(([, sy]) => sy)) + 1;
    if (width > side || height > side) continue;
    spots.push([x + dx, y + dy]);
  }
  if (spots.length < n) return null;
  const made = boardFromSpots([spots], 1, side);
  return made ? { ...made.board, k } : null;
}

/** 그림 종류 j개(세 가지 가운데서 고른다. 작은 것부터) */
const pickKinds = (rng, j) => shuffle(rng, Array.from({ length: KINDS }, (_, kind) => kind)).slice(0, j).sort((a, b) => a - b);

/** 되는 판 하나(만들어 보기 한 번). 조건에 맞지 않으면 null */
function possibleBoard(rung, rng) {
  const [k, [few, many]] = rung.cuts[randInt(rng, 0, rung.cuts.length - 1)];
  const made = assembled(rng, k, randInt(rng, few, many), rung.side);
  if (!made) return null;
  const j = randInt(rng, rung.kinds[0], rung.kinds[1]);
  const size = shapeCells(made.board).length / k;
  if (j > size) return null;
  const board = j > 0 ? markPieces(rng, made.board, made.owner, pickKinds(rng, j)) : made.board;
  if (checkBoard(board) !== null) return null;
  const result = solve(board);
  if (!result.possible) return null;
  if (rung.few && result.count > rung.few) return null;
  // 그림 한 벌씩: 그림 없이 자르는 방법보다 그림을 지키는 방법이 적은 판(그림이 자르기를 정해 준다)
  if (rung.mode === 'marks' && result.count >= solve({ ...board, marks: board.marks.map(() => -1) }).count) return null;
  return board;
}

/** 칸 수로 안 되는 판: 칸 수가 조각 수로 나누어떨어지지 않는다(그림 없음) */
function countBoard(rung, rng) {
  const [k, [few, many]] = rung.cuts[randInt(rng, 0, rung.cuts.length - 1)];
  const n = k * randInt(rng, few, many) + randInt(rng, 1, k - 1) * (randInt(rng, 0, 1) === 0 ? 1 : -1);
  const board = looseShape(rng, n, k, rung.side);
  if (!board || checkBoard(board) !== null) return null;
  return board;
}

/** 돌로 안 되는 판: 두 조각이면 돌 칸이 홀수 개이고 돌 없는 칸과 수가 다르다. 네 조각이면 조각마다 칸이 짝수 개이고 돌 칸이 홀수 개다 */
function stonesBoard(rung, rng) {
  const choices = rung.cuts.filter(([k]) => k === 2 || k === 4);
  const [k, [few, many]] = choices[randInt(rng, 0, choices.length - 1)];
  // 조각의 칸이 짝수 개인 판만 낸다("왜 그럴까?"가 보이는 까닭: 같은 모양 조각들의 돌을 더하면 짝수다)
  const sizes = [];
  for (let size = few; size <= many; size++) if (size % 2 === 0) sizes.push(size);
  if (sizes.length === 0) return null;
  let board = looseShape(rng, k * sizes[randInt(rng, 0, sizes.length - 1)], k, rung.side);
  if (!board) return null;
  const j = randInt(rng, rung.kinds[0], rung.kinds[1]);
  if (j > 0) board = scatterMarks(rng, board, pickKinds(rng, j));
  if (checkBoard(board) !== null || !stoneReason(board)) return null;
  return board;
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 4 && seed === 2) return copyBoard(FIRST_NO);
  if (rung.level === 4 && seed === 5) return copyBoard(FIRST_STONES);
  const rng = createRng(seedFrom('samecut', rung.level, seed));
  const no = impossibleAt(rung, seed);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const board = no ? (noReasonAt(rung, seed) === 'count' ? countBoard(rung, rng) : stonesBoard(rung, rng)) : possibleBoard(rung, rng);
    if (board) return board;
  }
  return copyBoard(FIRST);
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(첫 판)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  return { level, seed, small: shrink, board: boardAt(rung, shrink ? 1 : seed) };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/** 판을 왼쪽 위에 붙여 꼭 맞는 크기로 줄인다 */
export function cropBoard(board) {
  const cells = shapeCells(board);
  if (cells.length === 0) return copyBoard(board);
  const xs = cells.map((cell) => cell % board.w);
  const ys = cells.map((cell) => Math.floor(cell / board.w));
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const w = Math.max(...xs) - minX + 1;
  const h = Math.max(...ys) - minY + 1;
  const shape = new Array(w * h).fill(0);
  const marks = new Array(w * h).fill(-1);
  cells.forEach((cell, at) => {
    const to = (ys[at] - minY) * w + (xs[at] - minX);
    shape[to] = 1;
    marks[to] = board.marks[cell];
  });
  return { w, h, k: board.k, shape, marks };
}

/** 조각 하나를 떼어 낸 판(맞게 자른 한 가지에서. 남은 조각이 한 덩이일 때만). 떼어 낸 조각의 그림도 빠진다 */
function withoutPiece(board, owner, piece) {
  const keep = owner.map((value) => value >= 0 && value !== piece);
  const cells = keep.flatMap((value, cell) => (value ? [cell] : []));
  if (!isJoined(board.w, board.h, cells)) return null;
  const shape = keep.map((value) => (value ? 1 : 0));
  const marks = board.marks.map((kind, cell) => (keep[cell] ? kind : -1));
  return cropBoard({ w: board.w, h: board.h, k: board.k - 1, shape, marks });
}

const smallMemo = new Map();

/**
 * 더 작은 판들. 같은 판에는 늘 같은 판들이 나온다(판의 이름으로 시드를 만든다).
 *   yes  되는 판: 그림을 뺀 판, 맞게 자른 한 가지에서 조각 하나를 떼어 낸 판(조각이 셋 이상일 때), 같은 조각 수로 칸이 적은 새 판
 *   no   안 되는 판(원래 판이 안 되는 판일 때만): 같은 까닭(칸 수 또는 돌)으로 안 되는 칸이 적은 판
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const key = boardKey(board);
  if (smallMemo.has(key)) return smallMemo.get(key);
  if (smallMemo.size >= 400) smallMemo.clear();
  const from = solve(board);
  const n = shapeCells(board).length;
  const found = new Map();
  const add = (item) => {
    if (!item || checkBoard(item) !== null || sameBoard(item, board)) return;
    const size = shapeCells(item).length;
    // 더 작은 판: 칸이 적거나, 칸 수는 같고 그림이 적다
    if (size > n || (size === n && kindsOf(item).length >= kindsOf(board).length)) return;
    found.set(boardKey(item), item);
  };
  if (kindsOf(board).length > 0) add({ ...copyBoard(board), marks: board.marks.map(() => -1) });
  if (from.possible && board.k >= 3) for (let piece = 0; piece < board.k; piece++) add(withoutPiece(board, from.owner, piece));
  const rng = createRng(seedFrom('samecut-small', key));
  const k = board.k;
  const side = Math.max(board.w, board.h);
  const size = Math.floor(n / k);
  for (let attempt = 0; attempt < 12; attempt++) {
    const fewer = Math.max(2, size - 1 - (attempt % 2));
    const made = assembled(rng, k, fewer, Math.min(side, MAX_SIDE));
    if (made) add(made.board);
  }
  const order = [...found.values()].sort((a, b) => shapeCells(b).length - shapeCells(a).length || kindsOf(b).length - kindsOf(a).length || (boardKey(a) < boardKey(b) ? -1 : 1));
  const yes = order.filter((item) => solve(item).possible).slice(0, 3);
  let no = [];
  if (!from.possible) {
    const reason = from.reason;
    const rung = { cuts: [[k, [2, Math.max(2, size - 1)]]], kinds: [0, 0], side: Math.min(side, MAX_SIDE) };
    const list = new Map();
    for (let attempt = 0; attempt < 60 && list.size < 2; attempt++) {
      const item = reason === 'count' ? countBoard(rung, rng) : reason === 'stones' ? stonesBoard(rung, rng) : null;
      if (item && shapeCells(item).length < n && !sameBoard(item, board)) list.set(boardKey(item), item);
    }
    no = [...list.values()];
    if (no.length === 0 && !sameBoard(board, FIRST_NO)) no = [copyBoard(FIRST_NO)];
  }
  const result = { yes, no };
  smallMemo.set(key, result);
  return result;
}

// ---- 직접 만들기 ----

/** 직접 만든 판을 선생님이 따져 볼 걸음 수의 위 끝(가로세로 6칸 네모를 세 조각으로 따지는 데 100만 걸음쯤 든다) */
export const MAKE_LIMIT = 2000000;

/**
 * 직접 만든 판에 선생님이 할 말을 정한다. 화면은 대본의 make[key]에 values를 채워 말한다.
 * @returns {{key: string, values: object, owner: number[]|null, stones: boolean, result: object}}
 *   key   'possible' | 'possible-one' | 'impossible-count' | 'impossible-stones' | 'impossible-search' | 'too-long' | 'too-long-found'
 *   owner 그려 보일 자른 모습(없으면 null), stones 돌을 놓은 모습을 그려 보이는가
 */
export function madeAnswer(board, limit = MAKE_LIMIT) {
  const result = solve(board, { limit });
  if (!result.done) return { key: result.possible ? 'too-long-found' : 'too-long', values: {}, owner: result.owner, stones: false, result };
  if (result.possible) return { key: result.count === 1 ? 'possible-one' : 'possible', values: { n: result.count }, owner: result.owner, stones: false, result };
  if (result.reason === 'count') return { key: 'impossible-count', values: { n: shapeCells(board).length, k: board.k }, owner: null, stones: false, result };
  if (result.reason === 'stones') return { key: 'impossible-stones', values: { n: result.stones, k: result.plain }, owner: null, stones: true, result };
  return { key: 'impossible-search', values: {}, owner: null, stones: false, result };
}
