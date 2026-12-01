// 판 속 정사각형 세기를 풀이 프로그램과 다른 방법으로 센다.
// 판의 점 가운데 네 개를 고르는 모든 묶음을 하나씩 보고, 네 점이 정사각형의 꼭짓점인지 거리로 가린다
// (여섯 거리 가운데 짧은 넷이 같고 0이 아니며, 긴 둘이 같고 짧은 것의 두 배다).
// 금 판에서는 변이 가로세로 금을 따라가고 안의 칸이 모두 있는 것만 센다. 점 판에서는 빠진 점이 아닌 점만 고른다.
// 결과는 정사각형마다 꼭짓점을 정렬한 글자('x,y|x,y|x,y|x,y')와, 한 변 길이의 제곱마다의 수다.

/** 판의 점들(점 판은 빠진 점을 뺀다) */
function pointsOf(board) {
  const points = [];
  for (let y = 0; y <= board.h; y++) {
    for (let x = 0; x <= board.w; x++) {
      if (board.kind === 'dots' && board.holes.includes(y * (board.w + 1) + x)) continue;
      points.push([x, y]);
    }
  }
  return points;
}

const gap = ([x1, y1], [x2, y2]) => (x1 - x2) ** 2 + (y1 - y2) ** 2;

/** 네 점이 정사각형이면 한 변 길이의 제곱, 아니면 0 */
function squareSide(four) {
  const lengths = [];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) lengths.push(gap(four[i], four[j]));
  lengths.sort((a, b) => a - b);
  const [a, b, c, d, e, f] = lengths;
  if (a === 0 || a !== b || b !== c || c !== d || e !== f || e !== 2 * a) return 0;
  return a;
}

/** 금 판: 변이 금을 따라가고(가로세로로 놓였고) 안의 칸이 모두 있는가 */
function gridOk(board, four) {
  const xs = four.map(([x]) => x);
  const ys = four.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const side = Math.max(...xs) - left;
  if (side !== Math.max(...ys) - top) return false;
  // 반듯하게 놓였으면 꼭짓점이 네 귀퉁이에 있다
  const corners = new Set(four.map((point) => point.join(',')));
  for (const corner of [[left, top], [left + side, top], [left, top + side], [left + side, top + side]]) if (!corners.has(corner.join(','))) return false;
  for (let y = top; y < top + side; y++) for (let x = left; x < left + side; x++) if (board.holes.includes(y * board.w + x)) return false;
  return true;
}

/**
 * 판 위의 정사각형을 모두 센다.
 * @returns {{keys: Set<string>, total: number, bySide: Map<number, number>, upright: number}}
 *   bySide: 한 변 길이의 제곱마다의 수, upright: 반듯하게 놓인 것의 수
 */
export function bruteSquares(board) {
  const points = pointsOf(board);
  const keys = new Set();
  const bySide = new Map();
  let upright = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        for (let l = k + 1; l < n; l++) {
          const four = [points[i], points[j], points[k], points[l]];
          const side = squareSide(four);
          if (side === 0) continue;
          const flat = new Set(four.map(([x]) => x)).size === 2;
          if (board.kind === 'grid' && !gridOk(board, four)) continue;
          keys.add(four.map((point) => point.join(',')).sort().join('|'));
          bySide.set(side, (bySide.get(side) ?? 0) + 1);
          if (flat) upright += 1;
        }
      }
    }
  }
  return { keys, total: keys.size, bySide, upright };
}

/** 빠진 것이 없는 가로 w칸, 세로 h칸 금 판의 정사각형 수를 크기마다 손으로 세는 방법: k칸짜리를 한 칸씩 밀어 본다 */
export function slideCount(w, h) {
  let total = 0;
  for (let k = 1; k <= Math.min(w, h); k++) {
    let places = 0;
    for (let y = 0; y + k <= h; y++) for (let x = 0; x + k <= w; x++) places += 1;
    total += places;
  }
  return total;
}
