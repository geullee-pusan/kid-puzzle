// 점 지워 네모 없애기를 풀이 프로그램(src/core/nosquare.js)과 다른 방법으로 다시 센다.
// 정사각형은 네 점씩 모두 골라 여섯 거리(제곱)로 가린다: 같은 변 넷과 그 두 배인 대각선 둘. 변 (a, b)를 돌려 만드는 풀이 프로그램의 방법과 다르다.
// 반듯한 정사각형은 네 점의 가로 자리가 두 가지, 세로 자리가 두 가지뿐인 것이다.
//   bruteSquares  남은 점 네 개로 된 정사각형(점 묶음, 작은 번호부터)
//   bruteFewest   지울 점의 수를 0부터 늘리며 그 수로 지우는 모든 경우를 해 본다. 모든 정사각형을 깨는 첫 수(점이 스물다섯 개 이하인 판)
//   pointFewest   점을 번호 차례로 남길지 지울지 정하는 다른 찾기(큰 판). 네 꼭짓점을 모두 남기기로 한 정사각형이 생기면 그 갈래를 버린다
const at = (n, point) => [point % n, Math.floor(point / n)];

/** 네 점이 정사각형의 꼭짓점인가(반듯한 것만 볼지 고른다) */
export function isSquare(n, four, { tilt = true } = {}) {
  const xy = four.map((point) => at(n, point));
  const d = [];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) d.push((xy[i][0] - xy[j][0]) ** 2 + (xy[i][1] - xy[j][1]) ** 2);
  d.sort((p, q) => p - q);
  const square = d[0] > 0 && d[0] === d[1] && d[1] === d[2] && d[2] === d[3] && d[4] === d[5] && d[4] === 2 * d[0];
  if (!square) return false;
  if (tilt) return true;
  return new Set(xy.map(([x]) => x)).size === 2 && new Set(xy.map(([, y]) => y)).size === 2;
}

/** 남은 점(빠지지도 지우지도 않은 점) 네 개로 된 정사각형 모두 */
export function bruteSquares(n, { tilt = true, gone = [] } = {}) {
  const off = new Set(gone);
  const points = [];
  for (let point = 0; point < n * n; point++) if (!off.has(point)) points.push(point);
  const found = [];
  const P = points.length;
  for (let a = 0; a < P; a++) for (let b = a + 1; b < P; b++) for (let c = b + 1; c < P; c++) for (let d = c + 1; d < P; d++) {
    const four = [points[a], points[b], points[c], points[d]];
    if (isSquare(n, four, { tilt })) found.push(four);
  }
  return found;
}

/** 모든 경우: k개를 지우는 경우를 차례로 만들어 모든 정사각형이 깨지는 가장 작은 k */
export function bruteFewest(board) {
  const { n, tilt, holes } = board;
  const squares = bruteSquares(n, { tilt, gone: holes });
  const off = new Set(holes);
  const points = [];
  for (let point = 0; point < n * n; point++) if (!off.has(point)) points.push(point);
  if (points.length > 25) throw new Error('판이 커요');
  // 정사각형마다 꼭짓점을 남은 점의 자리(비트)로 적는다
  const index = new Map(points.map((point, i) => [point, i]));
  const masks = squares.map((four) => four.reduce((mask, point) => mask | (1 << index.get(point)), 0));
  const P = points.length;
  for (let k = 0; k <= P; k++) {
    // k개를 고르는 모든 경우(가장 작은 고르기부터 다음 고르기로)
    if (k === 0) {
      if (masks.length === 0) return 0;
      continue;
    }
    let pick = (1 << k) - 1;
    const end = P >= 31 ? 0 : 1 << P;
    while (pick < end && pick > 0) {
      if (masks.every((mask) => (mask & pick) !== 0)) return k;
      const low = pick & -pick;
      const ripple = pick + low;
      pick = (((ripple ^ pick) >>> 2) / low) | ripple;
    }
  }
  return P;
}

/** 지운 점들로 모든 정사각형이 깨지는가 */
export function breaksAll(board, removed) {
  return bruteSquares(board.n, { tilt: board.tilt, gone: [...board.holes, ...removed] }).length === 0;
}

/**
 * 다른 찾기: 점을 번호 차례로 남길지 지울지 정한다. 지울 수 있는 수(budget)를 0부터 늘린다.
 * 남기기로 한 점만으로 네 꼭짓점이 모두 남는 정사각형이 생기면 그 갈래를 버린다.
 */
export function pointFewest(board) {
  const { n, tilt, holes } = board;
  const squares = bruteSquares(n, { tilt, gone: holes });
  const N = n * n;
  // 정사각형마다 가장 큰 꼭짓점 번호: 그 점까지 정하면 그 정사각형의 네 점이 모두 정해진다
  const closing = Array.from({ length: N }, () => []);
  for (const four of squares) closing[Math.max(...four)].push(four);
  const off = new Set(holes);
  const kept = new Uint8Array(N);
  const walk = (point, budget) => {
    if (point === N) return true;
    if (off.has(point)) return walk(point + 1, budget);
    // 남긴다
    kept[point] = 1;
    if (closing[point].every((four) => !four.every((p) => kept[p])) && walk(point + 1, budget)) {
      kept[point] = 0;
      return true;
    }
    kept[point] = 0;
    // 지운다
    return budget > 0 && walk(point + 1, budget - 1);
  };
  for (let budget = 0; budget <= N; budget++) if (walk(0, budget)) return budget;
  return N;
}

/** 꼭짓점을 나누지 않는 정사각형을 가장 많이 고른다: 정사각형마다 넣거나 빼는 모든 경우(위 끝으로 자르지 않는다) */
export function brutePacking(squares) {
  let best = 0;
  const used = new Set();
  const walk = (from, count) => {
    if (count > best) best = count;
    for (let i = from; i < squares.length; i++) {
      if (squares[i].some((point) => used.has(point))) continue;
      for (const point of squares[i]) used.add(point);
      walk(i + 1, count + 1);
      for (const point of squares[i]) used.delete(point);
    }
  };
  walk(0, 0);
  return best;
}
