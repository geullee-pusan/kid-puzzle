// 네 칸 다섯 가지를 한 번씩을 풀이 프로그램과 다른 방법으로 다시 푼다(테스트에서만 쓴다).
// 풀이 프로그램은 "아직 덮지 않은 맨 앞의 칸"을 덮는 조각을 고르는 되짚기다.
// 여기서는 조각마다 판 안에 놓일 수 있는 자리를 모두 늘어놓고(모양은 돌리기와 뒤집기를 좌표 행렬로 여덟 번 해서 따로 만든다),
// 조각을 정한 차례대로 하나씩 자리를 골라 겹치지 않는 것끼리 모두 짝지어 본다. 칸은 판의 칸마다 0부터 번호를 다시 매긴 비트로 센다.

/** 조각마다 처음 모양(풀이 프로그램과 따로 적는다) */
export const SHAPES = {
  long: [[0, 0], [0, 1], [0, 2], [0, 3]],
  square: [[0, 0], [0, 1], [1, 0], [1, 1]],
  tee: [[0, 1], [1, 1], [2, 1], [1, 0]],
  bend: [[0, 0], [1, 0], [2, 0], [2, 1]],
  zig: [[0, 0], [1, 0], [1, 1], [2, 1]],
};

/** 여덟 가지 돌리기·뒤집기 행렬로 만든 서로 다른 모양들 */
export function variants(kind) {
  const out = new Map();
  for (const [a, b, c, d] of [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0], [-1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0]]) {
    const moved = SHAPES[kind].map(([x, y]) => [a * x + b * y, c * x + d * y]);
    const mx = Math.min(...moved.map((p) => p[0]));
    const my = Math.min(...moved.map((p) => p[1]));
    const cells = moved.map(([x, y]) => [x - mx, y - my]);
    const key = cells.map((p) => p.join(',')).sort().join(' ');
    out.set(key, cells);
  }
  return [...out.values()];
}

/** 판의 칸 번호 → 0부터의 차례 */
function indexOf(board) {
  return new Map(board.cells.map((cell, at) => [cell, at]));
}

/** 그 종류의 조각이 판 안에 놓일 수 있는 모든 자리(비트) */
export function masks(board, kind) {
  const index = indexOf(board);
  const out = new Set();
  for (const shape of variants(kind)) {
    for (let oy = -3; oy < board.h; oy++) {
      for (let ox = -3; ox < board.w; ox++) {
        let mask = 0;
        let ok = true;
        for (const [x, y] of shape) {
          const cx = ox + x;
          const cy = oy + y;
          const at = cx >= 0 && cy >= 0 && cx < board.w && cy < board.h ? index.get(cy * board.w + cx) : undefined;
          if (at === undefined) {
            ok = false;
            break;
          }
          mask |= 1 << at;
        }
        if (ok) out.add(mask >>> 0);
      }
    }
  }
  return [...out];
}

/**
 * 조각들(같은 종류가 둘일 수 있다)로 판을 빈틈없이 덮는 방법의 수. 같은 종류 둘을 서로 바꾼 것은 한 가지로 센다.
 * @returns {number}
 */
export function bruteCount(board, kinds) {
  if (board.cells.length !== 4 * kinds.length || board.cells.length > 30) return 0;
  const full = board.cells.length === 32 ? 0xffffffff : (1 << board.cells.length) - 1;
  const lists = kinds.map((kind) => masks(board, kind));
  let count = 0;
  const walk = (at, used) => {
    if (at === kinds.length) {
      if (used >>> 0 === full >>> 0) count += 1;
      return;
    }
    for (const mask of lists[at]) if ((used & mask) === 0) walk(at + 1, used | mask);
  };
  walk(0, 0);
  // 같은 종류가 여럿이면 그 차례를 바꾼 것을 여러 번 센 것이다
  const repeats = new Map();
  for (const kind of kinds) repeats.set(kind, (repeats.get(kind) ?? 0) + 1);
  let same = 1;
  for (const n of repeats.values()) for (let k = 2; k <= n; k++) same *= k;
  return count / same;
}

/** 칸의 바둑판 색마다 칸 수 [ (가로 + 세로)가 짝수인 칸, 홀수인 칸 ] */
export function parityCounts(board) {
  const counts = [0, 0];
  for (const cell of board.cells) counts[((cell % board.w) + Math.floor(cell / board.w)) % 2] += 1;
  return counts;
}

/** 조각 하나를 넓은 판의 모든 자리에 놓아 보고, (가로 + 세로)가 짝수인 칸을 몇 칸 덮는지 모은다 */
export function parityCovers(kind) {
  const seen = new Set();
  for (const shape of variants(kind)) {
    for (let oy = 0; oy < 4; oy++) for (let ox = 0; ox < 4; ox++) seen.add(shape.filter(([x, y]) => (ox + x + oy + y) % 2 === 0).length);
  }
  return [...seen].sort((a, b) => a - b);
}

/** 판의 칸 가운데 어느 조각으로도 덮을 수 없는 칸(놓여 있는 칸들은 빼고 본다) */
export function bruteDead(board, used, kinds) {
  const index = indexOf(board);
  let usedMask = 0;
  for (const cell of used) usedMask |= 1 << index.get(cell);
  let reach = 0;
  for (const kind of new Set(kinds)) for (const mask of masks(board, kind)) if ((mask & usedMask) === 0) reach |= mask;
  return board.cells.filter((cell) => !used.has(cell) && (reach & (1 << index.get(cell))) === 0);
}

/** 빈칸 cell이 든 이어진 빈칸 덩어리의 칸 수 */
export function pocketSize(board, used, cell) {
  const free = new Set(board.cells.filter((item) => !used.has(item)));
  const seen = new Set([cell]);
  const todo = [cell];
  while (todo.length > 0) {
    const now = todo.pop();
    const x = now % board.w;
    for (const next of [x > 0 ? now - 1 : -1, x < board.w - 1 ? now + 1 : -1, now - board.w, now + board.w]) {
      if (free.has(next) && !seen.has(next)) {
        seen.add(next);
        todo.push(next);
      }
    }
  }
  return seen.size;
}
