// 서로 다른 직사각형으로 나누기: 판의 규격, 조각 다루기, 가장 많이 나누는 수와 크기를 가장 고르게 나누는 차(풀이). 순수 함수만 둔다.
//
// 판: { w, h, goal, fixed }
//   w, h   가로 칸 수와 세로 칸 수(2~8). 칸 (x, y)는 왼쪽 위 칸이 (0, 0)이다
//   goal   'most'(조각을 가장 많이) | 'even'(가장 큰 조각과 가장 작은 조각의 칸 수 차이를 가장 작게, 조각은 둘 이상)
//   fixed  처음부터 놓여 있는 조각들(아이가 치울 수 없다). 조각은 [x, y, 가로, 세로]로 적는다. 서로 겹치지 않고 서로 다른 조각이다
// 조각의 모양: 돌려서 같아지는 조각은 같은 조각이다(1×2와 2×1). 모양은 [짧은 변, 긴 변]으로 적고 글자로는 '1×2'로 쓴다.
// 다 나눈 판: 모든 칸이 조각(놓인 조각 포함)에 덮이고, 모든 조각이 서로 다르다. 크기를 고르게 하는 판은 조각이 둘 이상이어야 한다.
//
// 풀이: 비어 있는 칸 가운데 맨 위 줄의 맨 왼쪽 칸을 찾는다. 그 칸의 앞(위 줄들과 같은 줄의 왼쪽)은 모두 덮여 있으므로
//   거기에 놓을 조각은 그 칸이 왼쪽 위 귀퉁이다. 아직 쓰지 않은 모양을 눕히거나 세워 들어가는 대로 놓아 보는 깊이 우선 찾기다.
//   줄마다 덮인 칸을 비트로 적어(가로 8칸까지) 들어가는지 한 번에 본다.
//   가장 많이(mostPieces): 남은 칸에 쓰지 않은 모양을 작은 것부터 넣어 들어가는 수(칸 수로만 센 위 끝)를 더해도
//     찾아 둔 가장 많은 수보다 많지 않으면 그 갈래는 더 보지 않는다.
//   가장 고르게(evenest): 차이 d를 0부터 늘리며, 가장 작은 조각의 칸 수 lo마다 칸 수가 lo부터 lo + d까지인 모양만으로 판을 덮을 수 있는지 본다.
//     처음 덮이는 d가 가장 작은 차이다. 판 전체 하나짜리 조각은 쓰지 않는다(조각이 둘 이상).

/** 판의 크기 범위 */
export const MIN_SIDE = 2;
export const MAX_SIDE = 8;
export const GOALS = ['most', 'even'];
/** 직접 만들기에서 선생님이 따지는 갈래의 위 끝. 8×8 판의 가장 고르게 나누기가 백오십만 갈래쯤에 끝난다 */
export const MAKE_LIMIT = 4000000;

/** 조각의 모양 [짧은 변, 긴 변] */
export const shapeOf = (piece) => (piece[2] <= piece[3] ? [piece[2], piece[3]] : [piece[3], piece[2]]);
/** 조각의 모양을 적은 글자('1×2') */
export const shapeKey = (piece) => shapeOf(piece).join('×');
export const areaOf = (piece) => piece[2] * piece[3];

/** 판에 들어가는 모양 모두([짧은 변, 긴 변]). 차례: 칸 수가 작은 것부터, 같으면 짧은 변이 짧은 것부터 */
export function shapesFor(w, h) {
  const list = [];
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  for (let a = 1; a <= short; a++) for (let b = a; b <= long; b++) list.push([a, b]);
  list.sort((p, q) => p[0] * p[1] - q[0] * q[1] || p[0] - q[0]);
  return list;
}

const isPiece = (piece) => Array.isArray(piece) && piece.length === 4 && piece.every((value) => Number.isInteger(value));
const inside = (board, [x, y, pw, ph]) => x >= 0 && y >= 0 && pw >= 1 && ph >= 1 && x + pw <= board.w && y + ph <= board.h;

/** 판이 규격에 맞으면 null, 아니면 까닭(개발용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  const { w, h, goal, fixed } = board;
  if (![w, h].every((side) => Number.isInteger(side) && side >= MIN_SIDE && side <= MAX_SIDE)) return 'size';
  if (!GOALS.includes(goal)) return 'goal';
  if (!Array.isArray(fixed) || !fixed.every(isPiece)) return 'fixed';
  if (!fixed.every((piece) => inside(board, piece))) return 'outside';
  if (coverOf({ w, h, fixed: [] }, fixed) === null) return 'overlap';
  if (new Set(fixed.map(shapeKey)).size !== fixed.length) return 'same';
  if (fixed.reduce((sum, piece) => sum + areaOf(piece), 0) >= w * h) return 'full';
  return null;
}

export const copyBoard = (board) => ({ w: board.w, h: board.h, goal: board.goal, fixed: board.fixed.map((piece) => [...piece]) });
export const boardKey = (board) => `${board.w}x${board.h}|${board.goal}|${board.fixed.map((piece) => piece.join(',')).join(';')}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/**
 * 칸마다 덮은 조각의 번호(놓인 조각이 먼저, 그다음 pieces). 덮이지 않은 칸은 -1.
 * 조각이 판 밖으로 나가거나 겹치면 null
 */
export function coverOf(board, pieces) {
  const grid = new Array(board.w * board.h).fill(-1);
  const all = [...board.fixed, ...pieces];
  for (let index = 0; index < all.length; index++) {
    const piece = all[index];
    if (!isPiece(piece) || !inside(board, piece)) return null;
    const [x, y, pw, ph] = piece;
    for (let dy = 0; dy < ph; dy++) {
      for (let dx = 0; dx < pw; dx++) {
        const cell = (y + dy) * board.w + x + dx;
        if (grid[cell] !== -1) return null;
        grid[cell] = index;
      }
    }
  }
  return grid;
}

/** 아이가 놓은 조각들이 규격에 맞는가(판 안, 서로와 놓인 조각과 겹치지 않음) */
export const validPieces = (board, pieces) => Array.isArray(pieces) && coverOf(board, pieces) !== null;

/** 같은 모양이 둘 이상인 조각의 번호들(놓인 조각이 먼저, 그다음 pieces의 차례) */
export function sameShapes(board, pieces) {
  const all = [...board.fixed, ...pieces];
  const counts = new Map();
  for (const piece of all) counts.set(shapeKey(piece), (counts.get(shapeKey(piece)) ?? 0) + 1);
  return all.map((piece, index) => (counts.get(shapeKey(piece)) > 1 ? index : -1)).filter((index) => index >= 0);
}

/** 빈칸의 수 */
export const emptyCells = (board, pieces) => board.w * board.h - [...board.fixed, ...pieces].reduce((sum, piece) => sum + areaOf(piece), 0);

/** 판을 다 나누었는가: 빈칸이 없고, 같은 조각이 없고, 크기를 고르게 하는 판은 조각이 둘 이상 */
export function isDone(board, pieces) {
  if (!validPieces(board, pieces) || emptyCells(board, pieces) !== 0 || sameShapes(board, pieces).length > 0) return false;
  return board.goal !== 'even' || board.fixed.length + pieces.length >= 2;
}

/** 다 나눈 판의 값: 가장 많이는 조각의 수, 가장 고르게는 가장 큰 조각과 가장 작은 조각의 칸 수 차이 */
export function valueOf(board, pieces) {
  const all = [...board.fixed, ...pieces];
  if (board.goal === 'most') return all.length;
  const areas = all.map(areaOf);
  return Math.max(...areas) - Math.min(...areas);
}

/** 앞의 값보다 나은가(가장 많이는 클수록, 가장 고르게는 작을수록) */
export const better = (goal, value, than) => than === null || (goal === 'most' ? value > than : value < than);

/**
 * 작은 조각부터 늘어놓기: 판에 들어가는 모양을 칸 수가 작은 것부터 늘어놓고, 그때까지의 칸 수를 더해 간다.
 * 놓인 조각의 모양은 먼저 쓴 것으로 센다. 더한 칸이 판의 칸 수를 넘는 첫 모양까지 낸다.
 * @returns {{rows: {shape: number[], area: number, total: number, fixed: boolean, over: boolean}[], fits: number}}
 *   fits: 판의 칸 수를 넘지 않고 늘어놓은 모양의 수(놓인 조각 포함). 조각의 수는 이보다 많을 수 없다
 */
export function smallFirst(board) {
  const cells = board.w * board.h;
  const taken = new Set(board.fixed.map(shapeKey));
  const rows = [];
  let total = 0;
  for (const piece of board.fixed) total += areaOf(piece);
  let fits = board.fixed.length;
  for (const shape of board.fixed.map(shapeOf).sort((p, q) => p[0] * p[1] - q[0] * q[1])) rows.push({ shape, area: shape[0] * shape[1], total: null, fixed: true, over: false });
  let running = total;
  for (const shape of shapesFor(board.w, board.h)) {
    if (taken.has(shape.join('×'))) continue;
    running += shape[0] * shape[1];
    const over = running > cells;
    rows.push({ shape, area: shape[0] * shape[1], total: running, fixed: false, over });
    if (over) break;
    fits += 1;
  }
  return { rows, fits };
}

/** 풀이에 쓰는 판의 모습: 줄마다 덮인 칸의 비트, 쓴 모양, 남은 칸 */
function startState(board) {
  const rows = new Int32Array(board.h);
  for (const [x, y, pw, ph] of board.fixed) for (let dy = 0; dy < ph; dy++) rows[y + dy] |= ((1 << pw) - 1) << x;
  return rows;
}

/**
 * 주어진 모양들(서로 다른 것으로 하나씩만)로 판의 남은 칸을 덮는 깊이 우선 찾기.
 * visit(놓은 조각들, 남은 칸)이 true를 돌려주면 그 갈래를 더 보지 않는다(가지치기). 다 덮으면 done(놓은 조각들)을 부르고, done이 true를 돌려주면 멈춘다.
 */
function searchCover(board, shapes, { prune, done, budget }) {
  const { w, h } = board;
  const full = (1 << w) - 1;
  const rows = startState(board);
  const used = new Uint8Array(shapes.length);
  const placed = [];
  let rest = w * h - board.fixed.reduce((sum, piece) => sum + areaOf(piece), 0);
  let stop = false;
  function go() {
    if (stop) return;
    if (budget.spend()) {
      stop = true;
      return;
    }
    if (rest === 0) {
      if (done(placed)) stop = true;
      return;
    }
    if (prune(used, rest, placed.length)) return;
    let y = 0;
    while (rows[y] === full) y += 1;
    let x = 0;
    while (rows[y] & (1 << x)) x += 1;
    for (let s = 0; s < shapes.length && !stop; s++) {
      if (used[s]) continue;
      const [a, b] = shapes[s];
      for (let turn = 0; turn < (a === b ? 1 : 2) && !stop; turn++) {
        const pw = turn === 0 ? a : b;
        const ph = turn === 0 ? b : a;
        if (x + pw > w || y + ph > h) continue;
        const mask = ((1 << pw) - 1) << x;
        let free = true;
        for (let dy = 0; dy < ph && free; dy++) if (rows[y + dy] & mask) free = false;
        if (!free) continue;
        for (let dy = 0; dy < ph; dy++) rows[y + dy] |= mask;
        used[s] = 1;
        placed.push([x, y, pw, ph]);
        rest -= pw * ph;
        go();
        rest += pw * ph;
        placed.pop();
        used[s] = 0;
        for (let dy = 0; dy < ph; dy++) rows[y + dy] &= ~mask;
      }
    }
  }
  go();
  return !stop || !budget.out;
}

/** 갈래 세기: limit을 넘으면 멈춘다 */
function makeBudget(limit) {
  const budget = {
    tried: 0,
    out: false,
    spend() {
      budget.tried += 1;
      if (budget.tried > limit) budget.out = true;
      return budget.out;
    },
  };
  return budget;
}

/** 놓인 조각과 같은 모양을 뺀, 판에 들어가는 모양들 */
const freeShapes = (board) => {
  const taken = new Set(board.fixed.map(shapeKey));
  return shapesFor(board.w, board.h).filter((shape) => !taken.has(shape.join('×')));
};

/**
 * 가장 많이: 서로 다른 조각으로 판을 나누는 가장 많은 조각의 수(놓인 조각 포함)와 그렇게 나눈 한 가지.
 * @param {{limit?: number}} options limit: 갈래를 이만큼 넘게 보면 멈춘다(직접 만들기). 멈추면 done이 false다
 * @returns {{done: boolean, possible: boolean, most: number|null, pieces: number[][], tried: number}} pieces는 놓인 조각을 뺀 아이가 놓을 조각들
 */
export function mostPieces(board, { limit = Infinity } = {}) {
  const shapes = freeShapes(board);
  const areas = shapes.map(([a, b]) => a * b);
  const budget = makeBudget(limit);
  let best = 0;
  let bestPieces = null;
  searchCover(board, shapes, {
    budget,
    prune(used, rest, count) {
      // 쓰지 않은 모양을 작은 것부터 남은 칸에 넣어 들어가는 수
      let left = rest;
      let more = 0;
      for (let s = 0; s < areas.length; s++) {
        if (used[s]) continue;
        if (areas[s] > left) break;
        left -= areas[s];
        more += 1;
      }
      return board.fixed.length + count + more <= best;
    },
    done(placed) {
      if (board.fixed.length + placed.length > best) {
        best = board.fixed.length + placed.length;
        bestPieces = placed.map((piece) => [...piece]);
      }
      return false;
    },
  });
  const done = !budget.out;
  return { done, possible: bestPieces !== null, most: bestPieces ? best : null, pieces: bestPieces ?? [], tried: budget.tried };
}

/**
 * 가장 고르게: 서로 다른 조각 둘 이상으로 판을 나눌 때 가장 큰 조각과 가장 작은 조각의 칸 수 차이가 가장 작은 값과 그렇게 나눈 한 가지.
 * 그렇게 나눌 수 없는 판(2×2 판처럼)은 possible이 false다.
 * @returns {{done: boolean, possible: boolean, least: number|null, pieces: number[][], tried: number}}
 */
export function evenest(board, { limit = Infinity } = {}) {
  const cells = board.w * board.h;
  const whole = [Math.min(board.w, board.h), Math.max(board.w, board.h)].join('×');
  const shapes = freeShapes(board).filter((shape) => shape.join('×') !== whole);
  const fixedAreas = board.fixed.map(areaOf);
  const fixedLow = fixedAreas.length ? Math.min(...fixedAreas) : Infinity;
  const fixedHigh = fixedAreas.length ? Math.max(...fixedAreas) : 0;
  const rest = cells - fixedAreas.reduce((sum, area) => sum + area, 0);
  const lows = [...new Set([...shapes.map(([a, b]) => a * b), ...fixedAreas])].sort((p, q) => p - q);
  const budget = makeBudget(limit);
  for (let d = fixedAreas.length ? fixedHigh - fixedLow : 0; d < cells; d++) {
    for (const lo of lows) {
      if (lo > fixedLow || lo + d < fixedHigh) continue;
      const range = shapes.filter(([a, b]) => a * b >= lo && a * b <= lo + d);
      const areas = range.map(([a, b]) => a * b);
      if (areas.reduce((sum, area) => sum + area, 0) < rest) continue;
      let found = null;
      searchCover(board, range, {
        budget,
        prune(used, left) {
          // 남은 칸보다 쓰지 않은 모양의 칸을 모두 더한 것이 적거나, 가장 작은 모양도 들어가지 않으면 덮을 수 없다
          let sum = 0;
          let small = Infinity;
          for (let s = 0; s < areas.length; s++) {
            if (used[s]) continue;
            sum += areas[s];
            if (areas[s] < small) small = areas[s];
          }
          return sum < left || small > left;
        },
        done(placed) {
          found = placed.map((piece) => [...piece]);
          return true;
        },
      });
      if (budget.out) return { done: false, possible: false, least: null, pieces: [], tried: budget.tried };
      if (found) return { done: true, possible: true, least: d, pieces: found, tried: budget.tried };
    }
  }
  return { done: true, possible: false, least: null, pieces: [], tried: budget.tried };
}

/** 판의 목표에 맞는 풀이(직접 만들기는 limit을 준다). best는 가장 많은 수나 가장 작은 차이 */
export function solveBoard(board, { limit = Infinity } = {}) {
  if (board.goal === 'most') {
    const found = mostPieces(board, { limit });
    return { done: found.done, possible: found.possible, best: found.most, pieces: found.pieces, tried: found.tried };
  }
  const found = evenest(board, { limit });
  return { done: found.done, possible: found.possible, best: found.least, pieces: found.pieces, tried: found.tried };
}

const solved = new Map();

/** 풀이: 가장 좋은 값과 그렇게 나눈 한 가지(놓인 조각을 뺀 조각들). 한 번 구한 판은 다시 구하지 않는다 */
export function solve(board) {
  const key = boardKey(board);
  if (!solved.has(key)) {
    const found = solveBoard(board);
    solved.set(key, { possible: found.possible, best: found.best, pieces: found.pieces });
  }
  return solved.get(key);
}
