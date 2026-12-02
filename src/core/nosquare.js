// 점 지워 네모 없애기: 점 판의 규격, 정사각형 찾기, 점을 가장 적게 지우는 수(풀이). 순수 함수만 둔다.
//
// 판: { n, tilt, holes }
//   n      가로와 세로 점의 수(3~6). 점 번호는 왼쪽 위 점이 0이고 줄마다 왼쪽에서 오른쪽으로 센다
//   tilt   false면 반듯한 정사각형(변이 금을 따라가는 것)만 센다. true면 비스듬한 정사각형(변이 기운 것)도 센다
//   holes  처음부터 빠져 있는 점의 번호(작은 수부터). 빠진 점은 아이가 다시 놓을 수 없다
// 정사각형: 남은 점(지우지 않았고 처음부터 빠지지도 않은 점) 네 개가 네 꼭짓점이 되는 정사각형.
//   { x, y, a, b }로 적는다(판 속 정사각형 세기와 같은 방법). 꼭짓점 (x, y)에서 변 (a, b)를 따라가고 그 변을 90도 돌린 변 (−b, a)로 나머지를 만든다.
//   꼭짓점: (x, y), (x + a, y + b), (x + a − b, y + b + a), (x − b, y + a). a ≥ 1, b ≥ 0이면 정사각형 하나에 적는 법이 꼭 하나다.
//   b = 0이면 반듯한 정사각형, b > 0이면 비스듬한 정사각형이다.
// 풀이(fewest): 아직 남은 정사각형 가운데 지울 수 있는 꼭짓점이 가장 적은 것 하나를 골라 그 꼭짓점을 차례로 지워 보는 깊이 우선 찾기.
//   k번째 꼭짓점을 지워 볼 때는 앞의 꼭짓점들은 남긴다(같은 지우기를 두 번 보지 않는다).
//   아래 끝: 남은 정사각형 가운데 서로 꼭짓점을 나누지 않는 것(남길 점은 빼고 본다)을 차례로 모은 수. 그만큼은 더 지워야 한다.
//   지금까지 지운 수와 아래 끝을 더해도 찾아 둔 가장 적은 수보다 적지 않으면 그 갈래는 더 보지 않는다.

/** 판의 크기 범위 */
export const MIN_SIDE = 3;
export const MAX_SIDE = 6;
/** 직접 만들기에서 선생님이 따지는 갈래의 위 끝. 가장 오래 걸리는 판(빠진 점이 없는 6×6, 비스듬한 것도)도 십만 갈래쯤에 끝난다.
 * 7×7 판은 비스듬한 것까지 세면 팔백만 갈래 가까이 걸려서(10초가 넘는다) 두지 않는다 */
export const MAKE_LIMIT = 1000000;

export const xyOf = (n, point) => [point % n, Math.floor(point / n)];
export const pointOf = (n, x, y) => y * n + x;

/** 판이 규격에 맞으면 null, 아니면 까닭(개발용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  const { n, tilt, holes } = board;
  if (!Number.isInteger(n) || n < MIN_SIDE || n > MAX_SIDE) return 'size';
  if (typeof tilt !== 'boolean') return 'tilt';
  if (!Array.isArray(holes)) return 'holes';
  for (let index = 0; index < holes.length; index++) {
    const point = holes[index];
    if (!Number.isInteger(point) || point < 0 || point >= n * n) return 'hole';
    if (index > 0 && holes[index - 1] >= point) return 'order';
  }
  if (holes.length > n * n - 4) return 'few';
  return null;
}

export const copyBoard = (board) => ({ n: board.n, tilt: board.tilt === true, holes: [...board.holes] });
export const boardKey = (board) => `${board.n}|${board.tilt ? 't' : 'a'}|${board.holes.join(',')}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

const squareMemo = new Map();

/**
 * n×n 점 판의 정사각형 모두(빠진 점은 보지 않는다). 정사각형마다 { x, y, a, b, corners(점 번호 넷, 적는 차례대로), tilted }.
 * 차례: 반듯한 것이 먼저, 그 안에서 작은 것부터, 같은 크기는 왼쪽 위 꼭짓점이 위인 것부터.
 */
export function squaresOf(n, tilt) {
  const key = `${n}|${tilt}`;
  if (!squareMemo.has(key)) {
    const list = [];
    const inside = (x, y) => x >= 0 && y >= 0 && x < n && y < n;
    for (let b = 0; b < n; b++) {
      if (b > 0 && !tilt) break;
      for (let a = 1; a + b < n; a++) {
        for (let y = 0; y < n; y++) {
          for (let x = 0; x < n; x++) {
            const xy = [
              [x, y],
              [x + a, y + b],
              [x + a - b, y + b + a],
              [x - b, y + a],
            ];
            if (!xy.every(([px, py]) => inside(px, py))) continue;
            list.push({ x, y, a, b, corners: xy.map(([px, py]) => pointOf(n, px, py)), tilted: b > 0 });
          }
        }
      }
    }
    // 반듯한 것이 먼저, 그다음 한 변의 길이(제곱)가 작은 것부터
    list.sort((p, q) => Number(p.tilted) - Number(q.tilted) || p.a * p.a + p.b * p.b - (q.a * q.a + q.b * q.b) || p.a - q.a || p.y - q.y || p.x - q.x);
    squareMemo.set(key, list);
  }
  return squareMemo.get(key);
}

/** 판에서 빠진 점이 없는 정사각형(지우기 전) */
export function boardSquares(board) {
  const gone = new Set(board.holes);
  return squaresOf(board.n, board.tilt).filter((square) => square.corners.every((point) => !gone.has(point)));
}

/** 지운 점들이 규격에 맞는가(판 안, 빠진 점이 아님, 겹치지 않음, 작은 것부터) */
export function validRemoved(board, removed) {
  if (!Array.isArray(removed)) return false;
  const gone = new Set(board.holes);
  return removed.every((point, index) => Number.isInteger(point) && point >= 0 && point < board.n * board.n && !gone.has(point) && (index === 0 || removed[index - 1] < point));
}

/** 지운 점이 있는데도 네 꼭짓점이 모두 남은 정사각형 */
export function leftSquares(board, removed) {
  const off = new Set(removed);
  return boardSquares(board).filter((square) => square.corners.every((point) => !off.has(point)));
}

/** 남은 점마다 그 점을 꼭짓점으로 쓰는 남은 정사각형의 수(점 번호 → 수). 빠지거나 지운 점은 적지 않는다 */
export function busyOf(board, removed) {
  const counts = new Map();
  const off = new Set([...board.holes, ...removed]);
  for (let point = 0; point < board.n * board.n; point++) if (!off.has(point)) counts.set(point, 0);
  for (const square of leftSquares(board, removed)) for (const point of square.corners) counts.set(point, counts.get(point) + 1);
  return counts;
}

/**
 * 서로 꼭짓점을 나누지 않는 정사각형을 가장 많이 고른다(모든 경우를 따진다).
 * 그만큼은 꼭 지워야 한다(정사각형마다 제 꼭짓점 하나는 지워야 하고, 나누는 꼭짓점이 없다).
 * @returns {{count: number, picked: number[]}} 고른 수와 고른 정사각형(squares의 자리)
 */
export function apartSquares(squares) {
  const S = squares.length;
  const used = new Set();
  let best = 0;
  let bestPick = [];
  const picked = [];
  function search(from) {
    if (picked.length + (S - from) <= best) return;
    if (from === S) {
      if (picked.length > best) {
        best = picked.length;
        bestPick = picked.slice();
      }
      return;
    }
    const { corners } = squares[from];
    if (corners.every((point) => !used.has(point))) {
      for (const point of corners) used.add(point);
      picked.push(from);
      search(from + 1);
      picked.pop();
      for (const point of corners) used.delete(point);
    }
    search(from + 1);
  }
  search(0);
  return { count: best, picked: bestPick };
}

/**
 * 가장 적게 지우기: 지운 뒤 남은 점 네 개가 정사각형의 꼭짓점이 되지 않게 하는 가장 적은 점.
 * @param {object} board
 * @param {{limit?: number}} options limit: 갈래를 이만큼 넘게 보면 멈춘다(직접 만들기에서 쓴다). 멈추면 done이 false다
 * @returns {{done: boolean, fewest: number, removed: number[], tried: number}} 가장 적은 수와 그렇게 지운 한 가지(작은 번호부터), 본 갈래의 수
 */
export function fewestRemoval(board, { limit = Infinity } = {}) {
  const N = board.n * board.n;
  const squares = boardSquares(board).map((square) => square.corners);
  const S = squares.length;
  const onPoint = Array.from({ length: N }, () => []);
  squares.forEach((corners, index) => {
    for (const point of corners) onPoint[point].push(index);
  });
  const hit = new Int32Array(S); // 정사각형마다 지운 꼭짓점의 수
  const keep = new Uint8Array(N); // 이 갈래에서 남기기로 한 점
  const mark = new Int32Array(N); // 아래 끝을 셀 때 쓴 점(셀 때마다 표시 값을 바꾼다)
  let stamp = 0;
  const removed = [];
  // 처음 위 끝: 가장 많은 정사각형에 든 점부터 지우는 욕심쟁이 방법
  let best = greedy(squares, onPoint, N);
  let bestSet = best.removed;
  best = best.count;
  let tried = 0;
  let stopped = false;

  function lowerBound() {
    stamp += 1;
    let count = 0;
    for (let s = 0; s < S; s++) {
      if (hit[s] > 0) continue;
      let free = true;
      for (const point of squares[s]) if (!keep[point] && mark[point] === stamp) free = false;
      if (!free) continue;
      count += 1;
      for (const point of squares[s]) if (!keep[point]) mark[point] = stamp;
    }
    return count;
  }

  function search() {
    if (stopped) return;
    tried += 1;
    if (tried > limit) {
      stopped = true;
      return;
    }
    // 남은 정사각형 가운데 지울 수 있는 꼭짓점이 가장 적은 것
    let pick = -1;
    let fewestFree = 5;
    for (let s = 0; s < S; s++) {
      if (hit[s] > 0) continue;
      let free = 0;
      for (const point of squares[s]) if (!keep[point]) free += 1;
      if (free < fewestFree) {
        fewestFree = free;
        pick = s;
        if (free <= 1) break;
      }
    }
    if (pick === -1) {
      if (removed.length < best) {
        best = removed.length;
        bestSet = removed.slice();
      }
      return;
    }
    if (fewestFree === 0) return;
    if (removed.length + lowerBound() >= best) return;
    const kept = [];
    for (const point of squares[pick]) {
      if (keep[point]) continue;
      removed.push(point);
      for (const s of onPoint[point]) hit[s] += 1;
      search();
      for (const s of onPoint[point]) hit[s] -= 1;
      removed.pop();
      keep[point] = 1;
      kept.push(point);
      if (stopped) break;
    }
    for (const point of kept) keep[point] = 0;
  }

  search();
  return { done: !stopped, fewest: best, removed: [...bestSet].sort((a, b) => a - b), tried };
}

/** 욕심쟁이 지우기: 남은 정사각형이 가장 많이 쓰는 점을 차례로 지운다(같으면 작은 번호) */
function greedy(squares, onPoint, N) {
  const alive = new Uint8Array(squares.length).fill(1);
  const removed = [];
  for (;;) {
    let top = -1;
    let topCount = 0;
    for (let point = 0; point < N; point++) {
      let count = 0;
      for (const s of onPoint[point]) count += alive[s];
      if (count > topCount) {
        topCount = count;
        top = point;
      }
    }
    if (top === -1) break;
    removed.push(top);
    for (const s of onPoint[top]) alive[s] = 0;
  }
  return { count: removed.length, removed };
}

const solved = new Map();

/** 풀이: 가장 적게 지우는 수와 그렇게 지운 한 가지. 정사각형이 없는 판은 0이다 */
export function solve(board) {
  const key = boardKey(board);
  if (!solved.has(key)) {
    const found = fewestRemoval(board);
    solved.set(key, { possible: true, fewest: found.fewest, removed: found.removed });
  }
  return solved.get(key);
}
