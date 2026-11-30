// 짝수 화단의 판과 풀이. 순수 함수만 둔다.
// 판: { w: 가로 칸 수(세로줄의 수), h: 세로 칸 수(가로줄의 수), stones: 돌이 놓인 칸 번호들(작은 것부터), goal: 심을 꽃의 수 또는 null }
//   칸 번호는 위 줄부터 왼쪽에서 오른쪽으로 0, 1, 2, … 이다. 돌이 놓인 칸에는 꽃을 심을 수 없다.
//   goal이 null인 판은 "몇 송이까지 될까요?" 판이다. 0송이부터 빈칸 수까지 어느 수가 되는지 모두 가린다.
// 물음: 꽃을 꼭 goal송이 심어서, 가로줄마다 세로줄마다 꽃이 짝수 송이(0송이도 짝수)가 되게 할 수 있을까.
//
// 풀이: 위 가로줄부터 한 줄씩 심는다. 줄마다 짝수 송이만 심고, 지금까지 세로줄마다 꽃이 홀수 송이인지(세로줄의 홀짝 모양)와
//   지금까지 심은 꽃의 수를 함께 들고 간다. 마지막 줄까지 심은 뒤 세로줄이 모두 짝수인 모양에서 될 수 있는 꽃의 수를 모두 모은다.
//   (가로 6칸이면 세로줄의 홀짝 모양은 64가지, 한 줄에 심는 방법은 많아야 32가지라 금방 끝난다.) 수마다 한 가지 심는 법도 적어 둔다.
//
// 안 되는 까닭(아이가 볼 수 있는 것부터 차례로 본다):
//   odd     꽃의 수가 홀수다. 가로줄마다 센 수를 모두 더하면 꽃의 수인데, 짝수끼리 더하면 짝수다
//   two     꽃이 두 송이다. 두 송이는 같은 가로줄에도, 같은 세로줄에도 있어야 해서 한 칸에 겹친다
//   rows    가로줄마다 들어갈 수 있는 가장 많은 수(빈칸 수가 홀수인 줄은 하나 적다)를 모두 더해도 모자란다
//   cols    세로줄로 본 같은 것
//   empties 가로줄과 세로줄의 빈칸 수가 모두 짝수인 판에서 남는 빈칸이 두 칸이다(남는 빈칸도 줄마다 짝수 칸이어야 해서 두 칸과 같은 까닭으로 안 된다)
//   tried   위의 것이 아닌데 안 된다(돌 때문이다). 모든 경우를 해 보아야 안다. 직접 만들기에서만 나온다

/** 판의 크기: 가로와 세로 모두 3칸에서 6칸까지 */
export const MIN_SIDE = 3;
export const MAX_SIDE = 6;

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { w, h, stones, goal } = board;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < MIN_SIDE || h < MIN_SIDE || w > MAX_SIDE || h > MAX_SIDE) return 'size';
  if (!Array.isArray(stones) || !stones.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < w * h)) return 'stones';
  if (stones.some((cell, index) => index > 0 && stones[index - 1] >= cell)) return 'stones';
  if (goal !== null && (!Number.isInteger(goal) || goal < 0 || goal > w * h - stones.length)) return 'goal';
  return null;
}

export function copyBoard(board) {
  return { w: board.w, h: board.h, stones: board.stones.slice(), goal: board.goal };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  return `${board.w}x${board.h}:${board.stones.join('.')}:${board.goal ?? '-'}`;
}

export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 꽃을 심을 수 있는 칸의 수 */
export const freeCount = (board) => board.w * board.h - board.stones.length;

/** 꽃을 심을 수 있는 칸인가 */
export const isFree = (board, cell) => Number.isInteger(cell) && cell >= 0 && cell < board.w * board.h && !board.stones.includes(cell);

// ---- 줄마다 세기 ----

/** 가로줄마다, 세로줄마다 꽃의 수 */
export function lineCounts(w, h, flowers) {
  const rows = Array(h).fill(0);
  const cols = Array(w).fill(0);
  for (const cell of flowers) {
    rows[Math.floor(cell / w)] += 1;
    cols[cell % w] += 1;
  }
  return { rows, cols };
}

/** 가로줄과 세로줄이 모두 짝수 송이인가 */
export function allEven(w, h, flowers) {
  const { rows, cols } = lineCounts(w, h, flowers);
  return rows.every((n) => n % 2 === 0) && cols.every((n) => n % 2 === 0);
}

/** 줄마다의 빈칸 수(돌이 없는 칸) */
export function freeLines(board) {
  const rows = Array(board.h).fill(board.w);
  const cols = Array(board.w).fill(board.h);
  for (const cell of board.stones) {
    rows[Math.floor(cell / board.w)] -= 1;
    cols[cell % board.w] -= 1;
  }
  return { rows, cols };
}

/** 짝수로 내림: 빈칸이 n칸인 줄에 들어갈 수 있는 가장 많은 꽃 */
export const evenFloor = (n) => n - (n % 2);

/** 줄마다 들어갈 수 있는 가장 많은 꽃과 그 합 */
export function capsOf(board) {
  const free = freeLines(board);
  const rows = free.rows.map(evenFloor);
  const cols = free.cols.map(evenFloor);
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  return { rows, cols, rowSum: sum(rows), colSum: sum(cols) };
}

// ---- 풀이 ----

/** 짝수 칸만 고른 묶음들(칸 번호 목록) */
function evenSubsets(cells) {
  const out = [];
  for (let mask = 0; mask < 1 << cells.length; mask++) {
    let bits = 0;
    for (let m = mask; m; m &= m - 1) bits += 1;
    if (bits % 2 === 0) out.push(mask);
  }
  return out;
}

const reachMemo = new Map();

/**
 * 판에서 될 수 있는 꽃의 수를 모두 구한다(goal은 보지 않는다).
 * @returns {{counts: boolean[], ways: (number[]|null)[]}} counts[n]은 n송이가 되는지, ways[n]은 그때 꽃을 심는 한 가지 방법(칸 번호들)
 */
export function reachable(board) {
  const key = `${board.w}x${board.h}:${board.stones.join('.')}`;
  if (reachMemo.has(key)) return reachMemo.get(key);
  const { w, h } = board;
  const total = w * h;
  const stone = new Set(board.stones);
  // layers[r]: 가로줄 r까지 심은 뒤 (세로줄의 홀짝 모양, 꽃의 수) → 바로 앞의 (모양, 수)와 그 줄에 심은 칸
  let now = new Map([[0, new Map([[0, null]])]]);
  const layers = [];
  for (let r = 0; r < h; r++) {
    const free = [];
    for (let c = 0; c < w; c++) if (!stone.has(r * w + c)) free.push(c);
    const picks = evenSubsets(free).map((mask) => {
      let cols = 0;
      let count = 0;
      free.forEach((c, index) => {
        if (mask & (1 << index)) {
          cols |= 1 << c;
          count += 1;
        }
      });
      return { cols, count };
    });
    const next = new Map();
    for (const [shape, byCount] of now) {
      for (const count of byCount.keys()) {
        for (const pick of picks) {
          const toShape = shape ^ pick.cols;
          const toCount = count + pick.count;
          if (!next.has(toShape)) next.set(toShape, new Map());
          const slot = next.get(toShape);
          if (!slot.has(toCount)) slot.set(toCount, { shape, count, cols: pick.cols });
        }
      }
    }
    layers.push(next);
    now = next;
  }
  const counts = Array(total + 1).fill(false);
  const ways = Array(total + 1).fill(null);
  const end = now.get(0) ?? new Map();
  for (const count of end.keys()) {
    counts[count] = true;
    // 거꾸로 따라가며 줄마다 심은 칸을 모은다
    const cells = [];
    let shape = 0;
    let at = count;
    for (let r = h - 1; r >= 0; r--) {
      const step = layers[r].get(shape).get(at);
      for (let c = 0; c < w; c++) if (step.cols & (1 << c)) cells.push(r * w + c);
      shape = step.shape;
      at = step.count;
    }
    ways[count] = cells.sort((a, b) => a - b);
  }
  const result = { counts, ways };
  reachMemo.set(key, result);
  return result;
}

/** 안 되는 수의 까닭(되는 수면 null). 판의 돌을 보고 아이가 볼 수 있는 것부터 차례로 본다 */
export function reasonFor(board, goal) {
  if (reachable(board).counts[goal]) return null;
  if (goal % 2 === 1) return 'odd';
  if (goal === 2) return 'two';
  const caps = capsOf(board);
  if (goal > caps.rowSum) return 'rows';
  if (goal > caps.colSum) return 'cols';
  const free = freeLines(board);
  const even = [...free.rows, ...free.cols].every((n) => n % 2 === 0);
  if (even && freeCount(board) - goal === 2) return 'empties';
  return 'tried';
}

/** 아이가 판에서 볼 수 있는 까닭인가(사다리에 낼 수 있는가) */
export const visibleReason = (reason) => reason !== null && reason !== 'tried';

/**
 * 판을 푼다.
 *   goal이 있는 판: { possible, cells(한 가지 심는 법, 안 되면 빈 목록), reason(안 되는 까닭 또는 null), caps }
 *   goal이 null인 판: { possible: null, yes(되는 수들), no(안 되는 수와 까닭 [{ n, reason }]), caps }
 */
export function solve(board) {
  const { counts, ways } = reachable(board);
  const caps = capsOf(board);
  if (board.goal === null) {
    const yes = [];
    const no = [];
    for (let n = 0; n <= freeCount(board); n++) {
      if (counts[n]) yes.push(n);
      else no.push({ n, reason: reasonFor(board, n) });
    }
    return { possible: null, yes, no, caps, cells: [], reason: null };
  }
  const possible = counts[board.goal];
  return { possible, cells: possible ? ways[board.goal].slice() : [], reason: possible ? null : reasonFor(board, board.goal), caps };
}

// ---- 심고 뽑기 ----

/** 처음 모습(꽃이 없다)에서 칸을 차례로 누른 뒤의 꽃들. 누를 수 없는 칸이 있으면 ok가 거짓이다 */
export function replay(board, trail) {
  if (!Array.isArray(trail)) return { ok: false, flowers: [] };
  const on = new Set();
  for (const cell of trail) {
    if (!isFree(board, cell)) return { ok: false, flowers: [...on].sort((a, b) => a - b) };
    if (on.has(cell)) on.delete(cell);
    else on.add(cell);
  }
  return { ok: true, flowers: [...on].sort((a, b) => a - b) };
}

/** 대본의 그림 판: 줄마다 한 글('*'는 꽃, '#'은 돌, '.'은 빈칸) → { board(goal은 꽃의 수), flowers } */
export function bedOfRows(rows) {
  const w = rows[0].length;
  const stones = [];
  const flowers = [];
  rows.forEach((row, r) =>
    [...row].forEach((mark, c) => {
      if (mark === '#') stones.push(r * w + c);
      if (mark === '*') flowers.push(r * w + c);
    }),
  );
  return { board: { w, h: rows.length, stones, goal: flowers.length }, flowers };
}
