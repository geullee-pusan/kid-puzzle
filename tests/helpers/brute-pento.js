// 다섯 칸 조각으로 직사각형을 풀이 프로그램과 다른 방법으로 다시 푼다(테스트에서만 쓴다).
// 풀이 프로그램은 "아직 덮지 않은 맨 앞의 칸"을 덮는 조각을 고르는 되짚기다.
// 여기서는 조각마다 빈칸 안에 놓일 수 있는 자리를 모두 늘어놓고(모양은 그림 글에서 읽어 돌리기와 뒤집기를 좌표 행렬로 여덟 번 해서 따로 만든다),
// 자리가 적은 조각부터 정한 차례대로 하나씩 자리를 골라 겹치지 않는 것끼리 모두 짝지어 본다. 칸은 BigInt 비트로 센다.
// 빈칸 덩어리는 칸마다 이웃을 따라 묶는 합치기(union-find)로 따로 센다.

/** 조각마다 그림(풀이 프로그램과 따로 적는다. '#'이 칸) */
export const PICTURES = {
  i: ['#####'],
  l: ['####', '#...'],
  p: ['###', '.##'],
  u: ['##', '#.', '##'],
  v: ['###', '..#', '..#'],
  t: ['#..', '###', '#..'],
  y: ['.#', '##', '.#', '.#'],
  n: ['.#', '.#', '##', '#.'],
  z: ['.##', '.#.', '##.'],
  w: ['..#', '.##', '##.'],
  f: ['.#.', '###', '..#'],
  x: ['.#.', '###', '.#.'],
};

const MATRICES = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0], [-1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0]];

/** 그림의 칸 자리들 */
function pointsOf(picture) {
  const out = [];
  picture.forEach((row, y) => [...row].forEach((mark, x) => mark === '#' && out.push([x, y])));
  return out;
}

/** 여덟 가지 돌리기·뒤집기 행렬로 만든 서로 다른 모양들 */
export function variants(kind) {
  const out = new Map();
  for (const [a, b, c, d] of MATRICES) {
    const moved = pointsOf(PICTURES[kind]).map(([x, y]) => [a * x + b * y, c * x + d * y]);
    const mx = Math.min(...moved.map((p) => p[0]));
    const my = Math.min(...moved.map((p) => p[1]));
    const cells = moved.map(([x, y]) => [x - mx, y - my]);
    out.set(cells.map((p) => p.join(',')).sort().join(' '), cells);
  }
  return [...out.values()];
}

/** 칸 번호들의 비트 */
const maskOf = (cells) => cells.reduce((mask, cell) => mask | (1n << BigInt(cell)), 0n);

/** 그 종류의 조각이 판의 빈칸 안에 놓일 수 있는 모든 자리(비트) */
export function masks(w, h, kind, used = new Set()) {
  const out = new Set();
  for (const shape of variants(kind)) {
    for (let oy = -4; oy < h; oy++) {
      for (let ox = -4; ox < w; ox++) {
        const cells = shape.map(([x, y]) => [ox + x, oy + y]);
        if (!cells.every(([x, y]) => x >= 0 && y >= 0 && x < w && y < h)) continue;
        const list = cells.map(([x, y]) => y * w + x);
        if (list.some((cell) => used.has(cell))) continue;
        out.add(maskOf(list));
      }
    }
  }
  return [...out];
}

/**
 * 빈칸을 남은 조각으로 덮는 방법의 수. 조각마다 자리를 골라 겹치지 않고 빈칸을 모두 덮는 짝을 센다.
 * @param {number} w
 * @param {number} h
 * @param {Set<number>} used 이미 덮인 칸들
 * @param {string[]} kinds 남은 조각의 종류들
 */
export function bruteCount(w, h, used, kinds) {
  const empty = w * h - used.size;
  if (empty !== 5 * kinds.length) return 0;
  const target = maskOf([...Array(w * h).keys()].filter((cell) => !used.has(cell)));
  const lists = kinds.map((kind) => masks(w, h, kind, used)).sort((a, b) => a.length - b.length);
  let count = 0;
  const walk = (at, taken) => {
    if (at === lists.length) {
      if (taken === target) count += 1;
      return;
    }
    for (const mask of lists[at]) if ((taken & mask) === 0n) walk(at + 1, taken | mask);
  };
  walk(0, 0n);
  return count;
}

/** 판(미리 놓아 둔 조각과 놓은 조각)을 다시 센다 */
export function bruteBoard(board, placed = []) {
  const used = new Set([...board.fixed.flatMap((item) => item.cells), ...placed.flatMap((cells) => cells ?? [])]);
  const left = board.pieces.filter((_, slot) => !placed[slot]);
  return bruteCount(board.w, board.h, used, left);
}

/** 빈칸 덩어리의 칸 수들(작은 것부터). 합치기로 센다 */
export function regionSizes(w, h, used) {
  const parent = new Map();
  const find = (cell) => {
    while (parent.get(cell) !== cell) cell = parent.get(cell);
    return cell;
  };
  for (let cell = 0; cell < w * h; cell++) if (!used.has(cell)) parent.set(cell, cell);
  for (const cell of parent.keys()) {
    const x = cell % w;
    for (const next of [x + 1 < w ? cell + 1 : -1, cell + w < w * h ? cell + w : -1]) {
      if (next >= 0 && parent.has(next)) parent.set(find(next), find(cell));
    }
  }
  const sizes = new Map();
  for (const cell of parent.keys()) sizes.set(find(cell), (sizes.get(find(cell)) ?? 0) + 1);
  return [...sizes.values()].sort((a, b) => a - b);
}

/** 빈칸 덩어리들(칸 번호들). 합치기로 묶는다 */
export function regionCells(w, h, used) {
  const parent = new Map();
  const find = (cell) => {
    while (parent.get(cell) !== cell) cell = parent.get(cell);
    return cell;
  };
  for (let cell = 0; cell < w * h; cell++) if (!used.has(cell)) parent.set(cell, cell);
  for (const cell of parent.keys()) {
    const x = cell % w;
    for (const next of [x + 1 < w ? cell + 1 : -1, cell + w < w * h ? cell + w : -1]) {
      if (next >= 0 && parent.has(next)) parent.set(find(next), find(cell));
    }
  }
  const groups = new Map();
  for (const cell of parent.keys()) {
    const root = find(cell);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(cell);
  }
  return [...groups.values()].map((list) => list.sort((a, b) => a - b));
}

/** 칸 번호들이 그 종류의 조각 모양인가(그림에서 만든 모양과 견준다) */
export function isPiece(kind, w, cells) {
  if (cells.length !== 5) return false;
  const points = cells.map((cell) => [cell % w, Math.floor(cell / w)]);
  const mx = Math.min(...points.map((p) => p[0]));
  const my = Math.min(...points.map((p) => p[1]));
  const key = points.map(([x, y]) => `${x - mx},${y - my}`).sort().join(' ');
  return variants(kind).some((shape) => shape.map((p) => p.join(',')).sort().join(' ') === key);
}
