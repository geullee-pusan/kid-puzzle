// 몇 줄에 몇 개씩: 밭(격자점)의 규격, 곧은 줄 찾기, 나무가 꼭 정한 수만큼 선 줄 세기, 가장 많은 줄의 수(풀이). 순수 함수만 둔다.
//
// 판(밭): { w, h, trees, per }
//   w, h    가로·세로 점의 수(3~5). 점 번호는 왼쪽 위 점이 0이고 줄마다 왼쪽에서 오른쪽으로 센다
//   trees   심을 나무의 수. 나무는 점에만 심고 한 점에 한 그루다
//   per     한 줄에 설 나무의 수. 곧은 줄 위에 나무가 꼭 per그루 서면 한 줄로 센다.
//           per그루보다 많이 선 줄은 세지 않는다(그 줄의 나무가 너무 많다). 적게 선 줄도 세지 않는다
// 곧은 줄: 밭의 점 두 개 이상을 지나는 직선. 가로, 세로, 비스듬한 줄(기울기가 무엇이든)이 모두 곧은 줄이다.
//   점 두 개를 이은 방향을 가장 작게 줄여(dx, dy) 같은 방향, 같은 자리의 점을 한 줄로 모은다.
// 풀이(solve): 점을 차례로 보며 심을지 말지 정하는 깊이 우선 찾기. 끝까지 정해진 줄과,
//   아직 per그루가 될 수 있는 줄 가운데 남은 나무로 채울 수 있는 만큼(남은 점마다 그 점을 지나는 살아 있는 줄의 수 가운데 큰 것부터 더한 몫)을 더해도
//   지금까지 찾은 가장 많은 줄보다 많지 않으면 그 갈래는 더 보지 않는다. 밭 하나는 적어 두고 다시 쓴다.

/** 밭의 크기 범위. 5×5보다 큰 밭은 모든 경우를 따지는 데 몇 초가 걸려서 두지 않는다 */
export const MIN_SIDE = 3;
export const MAX_SIDE = 5;
/** 한 줄에 설 나무 수의 범위 */
export const MIN_PER = 3;
export const MAX_PER = 5;

export const xyOf = (w, point) => [point % w, Math.floor(point / w)];
export const pointOf = (w, x, y) => y * w + x;

const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** 판이 규격에 맞으면 null, 아니면 까닭(개발용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  const { w, h, trees, per } = board;
  if (![w, h, trees, per].every(Number.isInteger)) return 'number';
  if (w < MIN_SIDE || h < MIN_SIDE || w > MAX_SIDE || h > MAX_SIDE) return 'size';
  if (per < MIN_PER || per > MAX_PER || per > Math.max(w, h)) return 'per';
  if (trees < per || trees > w * h) return 'trees';
  return null;
}

export const copyBoard = (board) => ({ w: board.w, h: board.h, trees: board.trees, per: board.per });
export const boardKey = (board) => `${board.w}x${board.h}|${board.trees}|${board.per}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 두 점을 잇는 방향(가장 작게 줄이고, 오른쪽이나 아래를 향하게)과 그 줄의 자리 값 */
function lineKey(w, a, b) {
  const [ax, ay] = xyOf(w, a);
  const [bx, by] = xyOf(w, b);
  let dx = bx - ax;
  let dy = by - ay;
  const g = gcd(dx, dy);
  dx /= g;
  dy /= g;
  if (dx < 0 || (dx === 0 && dy < 0)) {
    dx = -dx;
    dy = -dy;
  }
  return { dx, dy, c: dy * ax - dx * ay };
}

const lineMemo = new Map();

/**
 * 밭의 점 두 개 이상을 지나는 곧은 줄 모두. 줄마다 { points(점 번호, 작은 것부터), dx, dy }.
 * 차례: 점이 많은 줄부터, 같으면 첫 점과 둘째 점이 작은 줄부터.
 */
export function linesOf(w, h) {
  const key = `${w}x${h}`;
  if (!lineMemo.has(key)) {
    const map = new Map();
    for (let a = 0; a < w * h; a++) {
      for (let b = a + 1; b < w * h; b++) {
        const { dx, dy, c } = lineKey(w, a, b);
        const id = `${dx},${dy},${c}`;
        if (!map.has(id)) map.set(id, { dx, dy, set: new Set() });
        map.get(id).set.add(a).add(b);
      }
    }
    const lines = [...map.values()].map(({ dx, dy, set }) => ({ points: [...set].sort((p, q) => p - q), dx, dy }));
    lines.sort((p, q) => q.points.length - p.points.length || p.points[0] - q.points[0] || p.points[1] - q.points[1]);
    lineMemo.set(key, lines);
  }
  return lineMemo.get(key);
}

/** 가로, 세로, 45도로 비스듬한 줄인가(아니면 점 사이를 건너뛰는 비스듬한 줄이다) */
export const isPlainSlope = (line) => line.dx === 0 || line.dy === 0 || Math.abs(line.dy) === line.dx;

/** 두 점을 지나는 곧은 줄(밭의 점 모두). 같은 점이면 null */
export function lineThrough(w, h, a, b) {
  if (a === b) return null;
  const { dx, dy, c } = lineKey(w, a, b);
  return linesOf(w, h).find((line) => line.dx === dx && line.dy === dy && lineKey(w, line.points[0], line.points[1]).c === c) ?? null;
}

/** 나무를 심은 점들이 규격에 맞는가(밭 안, 겹치지 않음, 작은 것부터) */
export function validTrees(board, planted) {
  if (!Array.isArray(planted) || planted.length > board.trees) return false;
  return planted.every((point, index) => Number.isInteger(point) && point >= 0 && point < board.w * board.h && (index === 0 || planted[index - 1] < point));
}

/**
 * 심은 나무로 생긴 줄. counted는 나무가 꼭 per그루 선 줄(세는 줄), over는 per그루보다 많이 선 줄(세지 않는 줄)이다.
 * 줄마다 { points(그 줄의 밭의 점), on(그 줄에 선 나무), dx, dy }
 */
export function rowsOf(board, planted) {
  const here = new Set(planted);
  const counted = [];
  const over = [];
  for (const line of linesOf(board.w, board.h)) {
    if (line.points.length < board.per) break;
    const on = line.points.filter((point) => here.has(point));
    if (on.length === board.per) counted.push({ ...line, on });
    else if (on.length > board.per) over.push({ ...line, on });
  }
  return { counted, over };
}

/** 세는 줄의 수 */
export const countRows = (board, planted) => rowsOf(board, planted).counted.length;

/** 나무마다 그 나무를 지나는 세는 줄의 수 */
export function rowsAt(board, planted) {
  const { counted } = rowsOf(board, planted);
  return planted.map((point) => counted.filter((line) => line.on.includes(point)).length);
}

/**
 * 가장 많은 줄: 나무 trees그루를 심어 나무가 꼭 per그루 선 줄을 가장 많이 만든다.
 * @param {object} board
 * @param {{plain?: boolean}} options plain: 가로, 세로, 45도 줄만 센다(점 사이를 건너뛰는 비스듬한 줄이 꼭 필요한 밭인지 가릴 때 쓴다)
 * @returns {{max: number, planted: number[]}} 가장 많은 줄의 수와 그렇게 심은 한 가지(점 번호가 작은 것부터 고른 첫 것)
 */
export function bestRows(board, { plain = false } = {}) {
  const { w, h, trees, per } = board;
  const N = w * h;
  const lines = linesOf(w, h).filter((line) => line.points.length >= per && (!plain || isPlainSlope(line)));
  const L = lines.length;
  const onPoint = Array.from({ length: N }, () => []);
  lines.forEach((line, index) => {
    for (const point of line.points) onPoint[point].push(index);
  });
  const count = new Int32Array(L); // 줄마다 심은 나무 수
  const left = new Int32Array(L); // 줄마다 아직 정하지 않은 점의 수
  lines.forEach((line, index) => {
    left[index] = line.points.length;
  });
  const alive = new Uint8Array(L);
  const needs = new Int32Array(per + 1);
  const chosen = [];
  let closed = 0; // 점을 모두 정했고 나무가 꼭 per그루인 줄의 수
  let best = -1;
  let bestSet = [];

  // 남은 점에서 더 생길 수 있는 줄의 수의 위 끝
  function bound(from, k) {
    needs.fill(0);
    for (let l = 0; l < L; l++) {
      alive[l] = 0;
      if (left[l] === 0 || count[l] > per || count[l] + left[l] < per) continue;
      alive[l] = 1;
      needs[per - count[l]] += 1;
    }
    const degrees = [];
    for (let p = from; p < N; p++) {
      let d = 0;
      for (const l of onPoint[p]) if (alive[l] && count[l] < per) d += 1;
      degrees.push(d);
    }
    degrees.sort((a, b) => b - a);
    let budget = 0;
    for (let i = 0; i < k && i < degrees.length; i++) budget += degrees[i];
    let more = needs[0];
    for (let need = 1; need <= per; need++) {
      const take = Math.min(needs[need], Math.floor(budget / need));
      more += take;
      budget -= take * need;
      if (take < needs[need]) break;
    }
    return closed + more;
  }

  function plant(p) {
    for (const l of onPoint[p]) {
      count[l] += 1;
      left[l] -= 1;
      if (left[l] === 0 && count[l] === per) closed += 1;
    }
  }
  function unplant(p) {
    for (const l of onPoint[p]) {
      if (left[l] === 0 && count[l] === per) closed -= 1;
      count[l] -= 1;
      left[l] += 1;
    }
  }
  function skip(p) {
    for (const l of onPoint[p]) {
      left[l] -= 1;
      if (left[l] === 0 && count[l] === per) closed += 1;
    }
  }
  function unskip(p) {
    for (const l of onPoint[p]) {
      if (left[l] === 0 && count[l] === per) closed -= 1;
      left[l] += 1;
    }
  }

  function search(p, k) {
    if (k === 0) {
      let total = closed;
      for (let l = 0; l < L; l++) if (left[l] > 0 && count[l] === per) total += 1;
      if (total > best) {
        best = total;
        bestSet = chosen.slice();
      }
      return;
    }
    if (N - p < k) return;
    if (bound(p, k) <= best) return;
    plant(p);
    chosen.push(p);
    search(p + 1, k - 1);
    chosen.pop();
    unplant(p);
    skip(p);
    search(p + 1, k);
    unskip(p);
  }

  search(0, trees);
  return { max: best, planted: bestSet };
}

const solved = new Map();

/** 풀이: 가장 많은 줄의 수와 그렇게 심은 한 가지. 안 되는 판은 없다(곧은 줄 하나는 늘 만들 수 있다) */
export function solve(board) {
  const key = boardKey(board);
  if (!solved.has(key)) {
    const found = bestRows(board);
    solved.set(key, { possible: true, max: found.max, planted: found.planted });
  }
  return solved.get(key);
}

/** 가로, 세로, 45도 줄만으로 만들 수 있는 가장 많은 줄(점 사이를 건너뛰는 줄이 꼭 필요한 밭을 고를 때 쓴다) */
const plainSolved = new Map();
export function plainMax(board) {
  const key = boardKey(board);
  if (!plainSolved.has(key)) plainSolved.set(key, bestRows(board, { plain: true }).max);
  return plainSolved.get(key);
}

/** 점 사이를 건너뛰는 비스듬한 줄을 써야만 가장 많은 줄이 되는 밭인가 */
export const needsSlant = (board) => plainMax(board) < solve(board).max;
