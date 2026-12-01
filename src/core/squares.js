// 판 속 정사각형 세기의 셈. 순수 함수만 둔다(무작위 수, 시간, 화면을 쓰지 않는다).
//
// 판(board)
//   kind   'grid'(금 판: 칸이 그려진 판. 금으로 된 반듯한 정사각형만 센다) | 'dots'(점 판: 점 네 개를 꼭짓점으로 하는 정사각형을 센다. 비스듬한 것도 센다)
//   w, h   가로와 세로의 칸 수. 점(꼭짓점)은 가로 w + 1개, 세로 h + 1개다
//   holes  금 판은 빠진 칸의 번호(줄 × w + 칸), 점 판은 빠진 점의 번호(줄 × (w + 1) + 점). 작은 수부터
//   guess  먼저 모두 몇 개일지 짐작을 적는 판인가
//   lock   다 찾지 않고 모두 몇 개인지를 자물쇠에 넣는 판인가
// 점의 자리는 [x, y]이고 x는 왼쪽에서, y는 위에서부터 센다(0부터).
//
// "판 위의 정사각형"의 뜻
//   금 판: 꼭짓점이 점이고 변이 금을 따라가는 정사각형 가운데, 안의 칸이 하나도 빠지지 않은 것. 빠진 칸이 들어 있으면 세지 않는다.
//   점 판: 네 꼭짓점이 모두 판의 점(빠지지 않은 점)인 정사각형. 변이 금을 따라가지 않는(비스듬한) 것도 센다.
//
// 정사각형 하나는 { x, y, a, b }로 적는다. 꼭짓점 (x, y)에서 변 (a, b)를 따라가고, 그 변을 90도 돌린 변 (−b, a)로 나머지를 만든다.
//   꼭짓점: (x, y), (x + a, y + b), (x + a − b, y + b + a), (x − b, y + a). a ≥ 1, b ≥ 0이면 정사각형 하나에 적는 법이 꼭 하나다.
//   b = 0이면 반듯한 정사각형(한 변이 a칸)이고, b > 0이면 비스듬한 정사각형이다. 반듯한 틀(가로 a + b칸)에 꼭 맞게 들어간다.
// 모양(shape): 크기가 같은 정사각형끼리 묶는 이름. 반듯한 것은 'a-0'(a칸짜리), 비스듬한 것은 큰 수-작은 수('2-1'은 (2, 1)과 (1, 2)).

export const KINDS = ['grid', 'dots'];
/** 판의 칸 수의 아래 끝과 위 끝(금 판은 6×6까지라 점이 49개, 점 판은 5×5칸까지라 점이 36개). 누르는 자리가 44픽셀을 넘게 정했다 */
export const LIMITS = { grid: { min: 1, max: 6 }, dots: { min: 1, max: 5 } };

const isInt = (value) => Number.isInteger(value);

/** 판 하나를 만든다 */
export function makeBoard(kind, w, h, { holes = [], guess = false, lock = false } = {}) {
  return { kind, w, h, holes: [...holes].sort((a, b) => a - b), guess, lock };
}

export function copyBoard(board) {
  return { kind: board.kind, w: board.w, h: board.h, holes: [...board.holes], guess: board.guess === true, lock: board.lock === true };
}

export function sameBoard(one, two) {
  return JSON.stringify(copyBoard(one)) === JSON.stringify(copyBoard(two));
}

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  if (!KINDS.includes(board.kind)) return 'kind';
  const { min, max } = LIMITS[board.kind];
  if (!isInt(board.w) || !isInt(board.h) || board.w < min || board.h < min || board.w > max || board.h > max) return 'size';
  if (!Array.isArray(board.holes)) return 'holes';
  const spots = board.kind === 'grid' ? board.w * board.h : (board.w + 1) * (board.h + 1);
  for (let index = 0; index < board.holes.length; index++) {
    const hole = board.holes[index];
    if (!isInt(hole) || hole < 0 || hole >= spots) return 'holes';
    if (index > 0 && hole <= board.holes[index - 1]) return 'holes';
  }
  if (typeof board.guess !== 'boolean' || typeof board.lock !== 'boolean') return 'flags';
  if (board.guess && board.lock) return 'flags';
  return null;
}

/** 점 [x, y]가 판에 있는가(점 판에서 빠진 점은 없다) */
export function hasPoint(board, [x, y]) {
  if (!isInt(x) || !isInt(y) || x < 0 || y < 0 || x > board.w || y > board.h) return false;
  return board.kind === 'grid' || !board.holes.includes(y * (board.w + 1) + x);
}

/** 금 판의 칸 (x, y)가 판에 있는가 */
function hasCell(board, x, y) {
  return x >= 0 && y >= 0 && x < board.w && y < board.h && !board.holes.includes(y * board.w + x);
}

export const pointIndex = (board, [x, y]) => y * (board.w + 1) + x;
export const pointAt = (board, index) => [index % (board.w + 1), Math.floor(index / (board.w + 1))];

/** 정사각형의 네 꼭짓점(돌아가는 차례) */
export function cornersOf({ x, y, a, b }) {
  return [
    [x, y],
    [x + a, y + b],
    [x + a - b, y + b + a],
    [x - b, y + a],
  ];
}

export const keyOf = ({ x, y, a, b }) => `${x},${y},${a},${b}`;

/** 적어 둔 이름을 정사각형으로 읽는다. 이름이 아니면 null */
export function parseKey(key) {
  if (typeof key !== 'string' || !/^\d+,\d+,\d+,\d+$/.test(key)) return null;
  const [x, y, a, b] = key.split(',').map(Number);
  return a >= 1 ? { x, y, a, b } : null;
}

/** 정사각형이 판 위에 있는가(위의 "판 위의 정사각형"의 뜻) */
export function onBoard(board, square) {
  const { x, y, a, b } = square;
  if (!isInt(a) || !isInt(b) || a < 1 || b < 0) return false;
  if (!cornersOf(square).every((point) => hasPoint(board, point))) return false;
  if (board.kind === 'dots') return true;
  if (b !== 0) return false;
  for (let dy = 0; dy < a; dy++) for (let dx = 0; dx < a; dx++) if (!hasCell(board, x + dx, y + dy)) return false;
  return true;
}

/** 판 위의 정사각형을 모두(작은 모양부터, 같은 모양은 위에서 아래로, 왼쪽에서 오른쪽으로) */
export function squaresOf(board) {
  const found = [];
  const big = board.w + board.h;
  for (let a = 1; a <= big; a++) {
    for (let b = 0; b <= (board.kind === 'dots' ? big : 0); b++) {
      for (let y = 0; y <= board.h; y++) {
        for (let x = 0; x <= board.w; x++) {
          const square = { x, y, a, b };
          if (onBoard(board, square)) found.push(square);
        }
      }
    }
  }
  return found.sort(compareSquares);
}

/** 모양의 이름: 반듯한 a칸짜리는 'a-0', 비스듬한 것은 '큰 수-작은 수' */
export const shapeOf = ({ a, b }) => `${Math.max(a, b)}-${Math.min(a, b)}`;
export const isUpright = (shape) => shape.endsWith('-0');
const shapeParts = (shape) => shape.split('-').map(Number);
/** 반듯한 a칸짜리의 한 변(칸) */
export const sideOf = (shape) => shapeParts(shape)[0];

/** 가장 큰 점 판(점 6×6)에 놓일 수 있는 비스듬한 모양(작은 것부터). 그림의 색과 이름표는 이 차례로 고른다 */
export const TILTS = ['1-1', '2-1', '2-2', '3-1', '3-2', '4-1'];
/** 모양의 번호: 반듯한 a칸짜리는 a − 1(0~5), 비스듬한 것은 6부터 */
export const shapeIndex = (shape) => (isUpright(shape) ? sideOf(shape) - 1 : 6 + TILTS.indexOf(shape));

/** 모양의 차례: 반듯한 것을 작은 것부터, 그다음 비스듬한 것을 작은 것부터(한 변의 길이의 제곱으로) */
export function compareShapes(one, two) {
  const [a1, b1] = shapeParts(one);
  const [a2, b2] = shapeParts(two);
  const up1 = b1 === 0 ? 0 : 1;
  const up2 = b2 === 0 ? 0 : 1;
  if (up1 !== up2) return up1 - up2;
  const size = a1 * a1 + b1 * b1 - (a2 * a2 + b2 * b2);
  return size !== 0 ? size : a1 - a2;
}

/** 정사각형의 차례: 모양, 그다음 위에서 아래로, 왼쪽에서 오른쪽으로, 그다음 기운 쪽 */
export function compareSquares(one, two) {
  const shape = compareShapes(shapeOf(one), shapeOf(two));
  if (shape !== 0) return shape;
  const top1 = Math.min(...cornersOf(one).map(([, y]) => y));
  const top2 = Math.min(...cornersOf(two).map(([, y]) => y));
  if (top1 !== top2) return top1 - top2;
  const left1 = Math.min(...cornersOf(one).map(([x]) => x));
  const left2 = Math.min(...cornersOf(two).map(([x]) => x));
  if (left1 !== left2) return left1 - left2;
  return one.a - two.a;
}

export const compareKeys = (one, two) => compareSquares(parseKey(one), parseKey(two));

/**
 * 마주 보는 두 꼭짓점 p, q로 정사각형을 만든다.
 * @returns {{square: object} | {problem: string}}
 *   problem: 'same'(같은 점) | 'line'(금 판에서 두 점이 같은 금 위에 있다) | 'oblong'(금 판에서 가로와 세로가 다르다)
 *            'between'(점 판에서 나머지 꼭짓점이 점 위에 오지 않는다) | 'off'(나머지 꼭짓점이 판 밖) | 'hole'(빠진 칸이 들어 있다, 빠진 점이 꼭짓점이다)
 */
export function fromCorners(board, p, q) {
  const [x1, y1] = p;
  const [x2, y2] = q;
  if (!hasPoint(board, p) || !hasPoint(board, q)) return { problem: board.kind === 'dots' ? 'hole' : 'off' };
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return { problem: 'same' };
  if (board.kind === 'grid') {
    if (dx === 0 || dy === 0) return { problem: 'line' };
    if (Math.abs(dx) !== Math.abs(dy)) return { problem: 'oblong' };
  }
  // 나머지 두 꼭짓점: 가운데에서 반 대각선을 90도 돌린 곳. 두 배로 셈해서 나눗셈을 피한다
  if ((dx + dy) % 2 !== 0) return { problem: 'between' };
  const r = [x1 + x2 - dy, y1 + y2 + dx].map((value) => value / 2);
  const s = [x1 + x2 + dy, y1 + y2 - dx].map((value) => value / 2);
  const inside = ([x, y]) => x >= 0 && y >= 0 && x <= board.w && y <= board.h;
  if (!inside(r) || !inside(s)) return { problem: 'off' };
  const square = squareOfCorners([p, r, q, s]);
  if (!onBoard(board, square)) return { problem: 'hole' };
  return { square };
}

/** 돌아가는 차례의 네 꼭짓점으로 정사각형의 적는 법({ x, y, a, b })을 찾는다 */
export function squareOfCorners(corners) {
  for (let i = 0; i < 4; i++) {
    for (const j of [(i + 1) % 4, (i + 3) % 4]) {
      const a = corners[j][0] - corners[i][0];
      const b = corners[j][1] - corners[i][1];
      if (a < 1 || b < 0) continue;
      const square = { x: corners[i][0], y: corners[i][1], a, b };
      const mine = cornersOf(square).map((point) => point.join(',')).sort();
      if (JSON.stringify(mine) === JSON.stringify(corners.map((point) => point.join(',')).sort())) return square;
    }
  }
  return null;
}

/** 모양마다 판 위의 정사각형 수(모양의 차례대로) */
export function countByShape(board) {
  const counts = new Map();
  for (const square of squaresOf(board)) counts.set(shapeOf(square), (counts.get(shapeOf(square)) ?? 0) + 1);
  return [...counts.entries()].sort(([one], [two]) => compareShapes(one, two)).map(([shape, count]) => ({ shape, count }));
}

/** 풀이: 모두 몇 개인지, 모양마다 몇 개인지, 반듯한 것과 비스듬한 것 */
export function solve(board) {
  const shapes = countByShape(board);
  const total = shapes.reduce((sum, item) => sum + item.count, 0);
  const upright = shapes.filter((item) => isUpright(item.shape)).reduce((sum, item) => sum + item.count, 0);
  return { possible: true, total, shapes, upright, tilted: total - upright };
}

/**
 * 한 크기씩 밀어 보기: 반듯한 k칸짜리 정사각형 하나를 판 위에서 한 칸씩 밀 때 놓이는 자리(왼쪽 위 꼭짓점)들.
 * 빠진 것이 없는 판이면 가로로 놓이는 자리 수(across)와 세로로 놓이는 자리 수(down)도 준다(빠진 것이 있으면 null).
 */
export function slideOf(board, k) {
  const positions = [];
  for (let y = 0; y + k <= board.h; y++) for (let x = 0; x + k <= board.w; x++) if (onBoard(board, { x, y, a: k, b: 0 })) positions.push([x, y]);
  const plain = board.holes.length === 0;
  return { k, positions, across: plain ? Math.max(0, board.w - k + 1) : null, down: plain ? Math.max(0, board.h - k + 1) : null };
}

/** 밀어 볼 수 있는 크기들(1칸부터 판의 짧은 쪽까지) */
export const slideSizes = (board) => Array.from({ length: Math.min(board.w, board.h) }, (_, index) => index + 1);

/** 찾은 것의 목록(이름)이 판 위의 서로 다른 정사각형들인가 */
export function foundOk(board, found) {
  if (!Array.isArray(found)) return false;
  const seen = new Set();
  for (const key of found) {
    const square = parseKey(key);
    if (!square || !onBoard(board, square) || seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

/** 찾은 것을 모양마다 묶는다(모양의 차례, 모양 안은 정사각형의 차례) */
export function shelfOf(found) {
  const groups = new Map();
  for (const key of found) {
    const shape = shapeOf(parseKey(key));
    if (!groups.has(shape)) groups.set(shape, []);
    groups.get(shape).push(key);
  }
  return [...groups.entries()].sort(([one], [two]) => compareShapes(one, two)).map(([shape, keys]) => ({ shape, keys: keys.sort(compareKeys) }));
}

/** 정사각형 수가 1 이상인 판인가(해 볼 수 있는 판) */
export const playable = (board) => checkBoard(board) === null && squaresOf(board).length > 0;

/** n×n 금 판의 정사각형 수(1부터 n까지 차례로). "왜 그럴까?"의 수의 줄에 쓴다 */
export const squareTotals = (n) => Array.from({ length: n }, (_, index) => solve(makeBoard('grid', index + 1, index + 1)).total);
