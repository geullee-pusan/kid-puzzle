// 서로 다른 직사각형으로 나누기를 풀이 프로그램(src/core/allrects.js)과 다른 방법으로 따진다.
// - 칸 판을 2차원 배열(참·거짓)로 들고, 비어 있는 칸을 세로 줄 먼저(왼쪽 줄의 위에서 아래로) 찾는다.
// - 그 칸을 왼쪽 위 귀퉁이로 하는 직사각형을 가로·세로 길이마다 모두 놓아 본다(모양 목록을 미리 만들지 않는다).
// - 쓴 모양은 '짧은 변,긴 변' 글자의 모음으로 들고, 같은 모양은 두 번 쓰지 않는다. 칸 수로 가지를 치지 않는다.
// - 다 덮은 나누기를 모두 센다. 조각의 수가 가장 많은 것과, 조각이 둘 이상일 때 가장 큰 조각과 가장 작은 조각의 칸 수 차이가 가장 작은 것을 고른다.
// allPartitions는 같은 모양을 써도 되는 모든 나누기를 세어(직사각형 나누기의 수) 길을 따로 확인하는 데 쓴다.

const keyOf = (pw, ph) => (pw <= ph ? `${pw},${ph}` : `${ph},${pw}`);

function emptyGrid(w, h, fixed) {
  const grid = Array.from({ length: w }, () => new Array(h).fill(false));
  for (const [x, y, pw, ph] of fixed) for (let i = x; i < x + pw; i++) for (let j = y; j < y + ph; j++) grid[i][j] = true;
  return grid;
}

/** 세로 줄 먼저 찾은 첫 빈칸 [x, y] | null */
function firstEmpty(grid) {
  for (let x = 0; x < grid.length; x++) for (let y = 0; y < grid[x].length; y++) if (!grid[x][y]) return [x, y];
  return null;
}

/**
 * 서로 다른 모양으로 다 덮는 나누기를 모두 따진다.
 * @returns {{count: number, most: number, mostPieces: number[][], least: number|null, leastPieces: number[][]|null}}
 *   count는 그런 나누기의 수, most는 가장 많은 조각 수(놓인 조각 포함), least는 조각이 둘 이상일 때 가장 작은 차이
 * allowed(가로, 세로)가 false인 조각은 놓지 않는다. first면 하나를 찾자마자 멈춘다(count가 0인지 1인지만 본다)
 */
export function bruteDistinct(w, h, fixed = [], { allowed = () => true, first = false } = {}) {
  const grid = emptyGrid(w, h, fixed);
  const used = new Set(fixed.map(([, , pw, ph]) => keyOf(pw, ph)));
  const pieces = fixed.map((piece) => [...piece]);
  const out = { count: 0, most: 0, mostPieces: null, least: null, leastPieces: null };
  let stop = false;
  function go() {
    if (stop) return;
    const at = firstEmpty(grid);
    if (!at) {
      out.count += 1;
      if (first) stop = true;
      if (pieces.length > out.most) {
        out.most = pieces.length;
        out.mostPieces = pieces.map((piece) => [...piece]);
      }
      if (pieces.length >= 2) {
        const areas = pieces.map(([, , pw, ph]) => pw * ph);
        const gap = Math.max(...areas) - Math.min(...areas);
        if (out.least === null || gap < out.least) {
          out.least = gap;
          out.leastPieces = pieces.map((piece) => [...piece]);
        }
      }
      return;
    }
    const [x, y] = at;
    // 세로 줄 먼저 찾았으므로 왼쪽 줄들과 이 줄의 위는 모두 덮여 있다. 세로로 빈칸이 이어지는 만큼, 가로로 그 높이가 다 비어 있는 만큼 늘린다
    for (let ph = 1; y + ph <= h && !grid[x][y + ph - 1]; ph++) {
      for (let pw = 1; x + pw <= w; pw++) {
        let free = true;
        for (let j = y; j < y + ph; j++) if (grid[x + pw - 1][j]) free = false;
        if (!free) break;
        const key = keyOf(pw, ph);
        if (used.has(key) || !allowed(pw, ph)) continue;
        for (let i = x; i < x + pw; i++) for (let j = y; j < y + ph; j++) grid[i][j] = true;
        used.add(key);
        pieces.push([x, y, pw, ph]);
        go();
        pieces.pop();
        used.delete(key);
        for (let i = x; i < x + pw; i++) for (let j = y; j < y + ph; j++) grid[i][j] = false;
      }
    }
  }
  go();
  return out;
}

/** 같은 모양을 써도 되는 직사각형 나누기의 수(놓인 조각 없이) */
export function allPartitions(w, h) {
  const grid = emptyGrid(w, h, []);
  let count = 0;
  function go() {
    const at = firstEmpty(grid);
    if (!at) {
      count += 1;
      return;
    }
    const [x, y] = at;
    for (let ph = 1; y + ph <= h && !grid[x][y + ph - 1]; ph++) {
      for (let pw = 1; x + pw <= w; pw++) {
        let free = true;
        for (let j = y; j < y + ph; j++) if (grid[x + pw - 1][j]) free = false;
        if (!free) break;
        for (let i = x; i < x + pw; i++) for (let j = y; j < y + ph; j++) grid[i][j] = true;
        go();
        for (let i = x; i < x + pw; i++) for (let j = y; j < y + ph; j++) grid[i][j] = false;
      }
    }
  }
  go();
  return count;
}

/** 조각들이 판을 겹치지 않고 빈틈없이 덮는가(놓인 조각 포함), 모든 조각이 서로 다른가 — 칸마다 덮은 횟수를 센다 */
export function covers(w, h, pieces) {
  const times = new Array(w * h).fill(0);
  for (const [x, y, pw, ph] of pieces) {
    if (x < 0 || y < 0 || pw < 1 || ph < 1 || x + pw > w || y + ph > h) return false;
    for (let i = x; i < x + pw; i++) for (let j = y; j < y + ph; j++) times[j * w + i] += 1;
  }
  return times.every((value) => value === 1);
}

export const distinct = (pieces) => new Set(pieces.map(([, , pw, ph]) => keyOf(pw, ph))).size === pieces.length;
