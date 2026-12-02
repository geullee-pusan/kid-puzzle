// 삼각형 네 개 놓기: 판과 풀이. 순수 함수만 둔다.
// 놀이: 가로세로 a + b칸인 네모 판에 똑같은 직각삼각형 네 개(짧은 두 변이 a칸과 b칸)를 겹치지 않게 놓는다.
// 빈 곳이 비스듬한 정사각형 하나가 되게(네 귀퉁이에), 또 정사각형 둘이 되게(직사각형 둘로) 놓고, 빈 곳이 몇 칸인지 센다.
// 어떻게 놓아도 삼각형 넷이 덮는 넓이는 같으니 빈 곳은 늘 (a + b) × (a + b) − 2 × a × b = a × a + b × b칸이다(화면에서는 이 식을 끝 장에서만 쓴다).
//
// 판: { kind, a, b, goals, guess }
//   kind  tilt(비스듬한 정사각형) | two(정사각형 둘) | both(두 가지로 놓기) | guess(먼저 짐작하기) | big(큰 삼각형) | made(직접 만든 판)
//   a, b  삼각형의 짧은 두 변(칸). 판의 한 변은 a + b칸이다
//   goals 차례대로 만들 빈 곳의 모양('tilt' 비스듬한 정사각형 하나, 'two' 정사각형 둘)
//   guess 놓기 전에 빈 곳의 칸 수를 짐작하는가
// 조각: { turn, at } turn은 시계 방향으로 돌린 수(0~3), at은 판 위면 조각을 둘러싼 네모의 왼쪽 위 점 [x, y](판의 점), 쟁반이면 null.
//   돌리기만 하고 뒤집지 않는다(뒤집지 않아도 두 모양을 다 만들 수 있다. 테스트가 본다).
//   turn 0: 직각이 왼쪽 위, 가로 a 세로 b. 돌릴 때마다 직각이 오른쪽 위, 오른쪽 아래, 왼쪽 아래로 가고 네모의 가로세로가 바뀐다.
// 점의 좌표는 왼쪽 위가 [0, 0]이고 오른쪽과 아래로 커진다.

export const KINDS = ['tilt', 'two', 'both', 'guess', 'big', 'made'];
export const GOALS = ['tilt', 'two'];
/** 짧은 변의 범위(칸) */
export const LIMITS = { min: 1, max: 5 };
/** 조각 수 */
export const PIECES = 4;

const int = (value) => Number.isInteger(value);
const between = (value, low, high) => int(value) && value >= low && value <= high;

/** 판의 한 변(칸) */
export const sideOf = (board) => board.a + board.b;
/** 빈 곳의 칸 수(어떻게 놓아도 같다) */
export const emptyOf = (board) => board.a * board.a + board.b * board.b;
/** 판 전체의 칸 수 */
export const totalOf = (board) => sideOf(board) * sideOf(board);

/** 판의 값이 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  if (!KINDS.includes(board.kind)) return 'kind';
  if (!between(board.a, LIMITS.min, LIMITS.max) || !between(board.b, LIMITS.min, LIMITS.max)) return 'size';
  if (!Array.isArray(board.goals) || board.goals.length < 1 || board.goals.length > 2) return 'goals';
  if (!board.goals.every((goal) => GOALS.includes(goal)) || new Set(board.goals).size !== board.goals.length) return 'goals';
  if (typeof board.guess !== 'boolean') return 'guess';
  return null;
}

export const copyBoard = (board) => ({ kind: board.kind, a: board.a, b: board.b, goals: board.goals.slice(), guess: board.guess });
export const sameBoard = (one, two) => JSON.stringify(copyBoard(one)) === JSON.stringify(copyBoard(two));

/** 쟁반의 조각 넷(돌리지 않은 것) */
export const trayPieces = () => Array.from({ length: PIECES }, () => ({ turn: 0, at: null }));
export const copyPieces = (pieces) => pieces.map((piece) => ({ turn: piece.turn, at: piece.at ? [piece.at[0], piece.at[1]] : null }));

/** 돌린 조각을 둘러싼 네모의 가로세로 */
export function boxOf(board, turn) {
  return turn % 2 === 0 ? { w: board.a, h: board.b } : { w: board.b, h: board.a };
}

/** 돌린 조각에서 직각의 자리(네모의 왼쪽 위에서 잰 것)와 짧은 두 변의 방향 */
function legsOf(board, turn) {
  const { a, b } = board;
  if (turn === 0) return { corner: [0, 0], u: [a, 0], v: [0, b] };
  if (turn === 1) return { corner: [b, 0], u: [0, a], v: [-b, 0] };
  if (turn === 2) return { corner: [a, b], u: [-a, 0], v: [0, -b] };
  return { corner: [0, a], u: [0, -a], v: [b, 0] };
}

/**
 * 조각의 세 꼭짓점 [직각, 짧은 변 a의 끝, 짧은 변 b의 끝]. at을 주면 그 자리에, 아니면 네모의 왼쪽 위를 [0, 0]으로 본다.
 * @returns {Array<[number, number]>}
 */
export function cornersOf(board, turn, at = [0, 0]) {
  const { corner, u, v } = legsOf(board, turn);
  const right = [at[0] + corner[0], at[1] + corner[1]];
  return [right, [right[0] + u[0], right[1] + u[1]], [right[0] + v[0], right[1] + v[1]]];
}

/** 판 위의 조각 하나의 세 꼭짓점(쟁반이면 null) */
export const triangleOf = (board, piece) => (piece.at ? cornersOf(board, piece.turn, piece.at) : null);

/** 자리가 판 안인가 */
export function insideOf(board, turn, at) {
  const { w, h } = boxOf(board, turn);
  const n = sideOf(board);
  return int(at[0]) && int(at[1]) && at[0] >= 0 && at[1] >= 0 && at[0] + w <= n && at[1] + h <= n;
}

// ---- 겹침: 볼록한 다각형 둘의 안쪽이 겹치는가(정수 계산. 변에 맞닿는 것은 겹치지 않는다) ----

const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);

/** 꼭짓점을 시계 반대 방향(수학의 좌표로 볼 때)으로 늘어놓는다 */
function ordered(poly) {
  let twice = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    twice += p[0] * q[1] - q[0] * p[1];
  }
  return twice < 0 ? poly.slice().reverse() : poly;
}

/** 볼록한 다각형 둘이 나뉘는가: 한쪽의 변 하나를 늘인 줄의 바깥쪽(줄 위 포함)에 다른 쪽이 다 있으면 나뉜다 */
export function apart(one, two) {
  const p = ordered(one);
  const q = ordered(two);
  for (const [x, y] of [
    [p, q],
    [q, p],
  ]) {
    for (let i = 0; i < x.length; i++) {
      const s = x[i];
      const e = x[(i + 1) % x.length];
      if (y.every((point) => cross(s, e, point) <= 0)) return true;
    }
  }
  return false;
}

/** 두 볼록 다각형이 길이가 있는 변을 함께 쓰는가(안쪽이 겹치지 않는 둘에만 쓴다) */
function shareEdge(one, two) {
  for (let i = 0; i < one.length; i++) {
    for (let j = 0; j < two.length; j++) {
      const p1 = one[i];
      const p2 = one[(i + 1) % one.length];
      const q1 = two[j];
      const q2 = two[(j + 1) % two.length];
      if (cross(p1, p2, q1) !== 0 || cross(p1, p2, q2) !== 0) continue;
      const d = [p2[0] - p1[0], p2[1] - p1[1]];
      const along = (q) => (q[0] - p1[0]) * d[0] + (q[1] - p1[1]) * d[1];
      const length = d[0] * d[0] + d[1] * d[1];
      const low = Math.max(0, Math.min(along(q1), along(q2)));
      const high = Math.min(length, Math.max(along(q1), along(q2)));
      if (high > low) return true;
    }
  }
  return false;
}

/**
 * 조각 하나를 그 자리에 놓을 수 있는가: 'ok' | 'out'(판 밖으로 나간다) | 'over'(다른 조각과 겹친다)
 * @param {number} slot 놓을 조각(다른 조각들과만 견준다)
 */
export function fitOf(board, pieces, slot, turn, at) {
  if (!insideOf(board, turn, at)) return 'out';
  const mine = cornersOf(board, turn, at);
  for (let other = 0; other < pieces.length; other++) {
    if (other === slot || !pieces[other].at) continue;
    if (!apart(mine, triangleOf(board, pieces[other]))) return 'over';
  }
  return 'ok';
}

/** 조각들이 모두 판 안에 겹치지 않고 놓였는가(쟁반에 있는 조각은 상관없다) */
export function piecesOk(board, pieces) {
  if (!Array.isArray(pieces) || pieces.length !== PIECES) return false;
  for (let slot = 0; slot < pieces.length; slot++) {
    const piece = pieces[slot];
    if (!piece || !between(piece.turn, 0, 3)) return false;
    if (piece.at === null) continue;
    if (!Array.isArray(piece.at) || piece.at.length !== 2 || fitOf(board, pieces, slot, piece.turn, piece.at) !== 'ok') return false;
  }
  return true;
}

export const allPlaced = (pieces) => pieces.every((piece) => piece.at !== null);

/**
 * 조각을 돌린 뒤의 자리: 판의 테두리에 붙어 있던 쪽은 붙은 채로 두고(귀퉁이의 조각은 귀퉁이에 남는다),
 * 아니면 네모의 가운데를 그대로 둔다. 판 밖으로 나가면 판 안으로 민다.
 */
export function turnedAt(board, piece) {
  const { w, h } = boxOf(board, piece.turn);
  const next = (piece.turn + 1) % 4;
  const box = boxOf(board, next);
  const n = sideOf(board);
  const clamp = (value, high) => Math.max(0, Math.min(high, value));
  const along = (start, size, nextSize) => {
    if (start === 0) return 0;
    if (start + size === n) return n - nextSize;
    return clamp(start + Math.floor((size - nextSize) / 2), n - nextSize);
  };
  return [along(piece.at[0], w, box.w), along(piece.at[1], h, box.h)];
}

// ---- 빈 곳의 모양 ----

/** 꼭짓점이 판의 점에 있고 판 안에 드는 정사각형을 모두 늘어놓는다. 한 변이 (p, q)만큼 가는 것(p ≥ 1, q ≥ 0) */
function squaresIn(n, most) {
  const out = [];
  for (let p = 1; p <= n; p++) {
    for (let q = 0; q < n; q++) {
      const area = p * p + q * q;
      if (area > most) continue;
      for (let x = 0; x <= n; x++) {
        for (let y = 0; y <= n; y++) {
          const corners = [
            [x, y],
            [x + p, y + q],
            [x + p - q, y + q + p],
            [x - q, y + p],
          ];
          if (corners.every(([cx, cy]) => cx >= 0 && cy >= 0 && cx <= n && cy <= n)) out.push({ corners, area, side: [p, q] });
        }
      }
    }
  }
  return out;
}

/**
 * 조각 넷을 다 놓았을 때 빈 곳의 모양.
 *   빈 곳의 꼭짓점은 모두 판의 점이다(조각끼리 겹치지 않으니 변이 엇갈려 지나지 않는다). 그래서 꼭짓점이 판의 점인 정사각형만 따지면 된다.
 *   정사각형 하나가 조각과 겹치지 않고 넓이가 빈 곳과 같으면 빈 곳이 그 정사각형이다. 둘이면 서로 겹치지 않고 변을 함께 쓰지 않으며(꼭짓점에서 닿는 것은 된다) 넓이의 합이 빈 곳과 같아야 한다.
 * @returns {{shape: 'tilt'|'two'|'other', squares: Array<{corners: number[][], area: number, side: number[]}>}|null} 다 놓지 않았으면 null
 */
export function shapeOf(board, pieces) {
  if (!allPlaced(pieces)) return null;
  const n = sideOf(board);
  const empty = emptyOf(board);
  const triangles = pieces.map((piece) => triangleOf(board, piece));
  const free = squaresIn(n, empty).filter((square) => triangles.every((triangle) => apart(square.corners, triangle)));
  const one = free.find((square) => square.area === empty);
  if (one) return { shape: 'tilt', squares: [one] };
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) {
      const [s, t] = [free[i], free[j]];
      if (s.area + t.area !== empty || !apart(s.corners, t.corners) || shareEdge(s.corners, t.corners)) continue;
      return { shape: 'two', squares: s.area <= t.area ? [s, t] : [t, s] };
    }
  }
  return { shape: 'other', squares: [] };
}

// ---- 칸마다 빈 넓이(빈 칸 세어 주기) ----

/** 볼록 다각형을 반평면 하나로 자른다(keep(점)이 0 이상인 쪽을 남긴다. keep은 1차식) */
function clipBy(poly, keep) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const fp = keep(p);
    const fq = keep(q);
    if (fp >= 0) out.push(p);
    if ((fp >= 0) !== (fq >= 0)) {
      const t = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/**
 * 칸 하나에서 조각 하나가 덮는 넓이의 두 배를 (a × b)²배 한 정수.
 * 자른 점은 x나 y가 정수이고 다른 하나의 분모가 a나 b라서 a × b를 곱하면 정수가 된다. 작은 셈 오차를 반올림으로 지운다.
 */
function coveredIn(board, triangle, x, y) {
  let poly = triangle;
  poly = clipBy(poly, (p) => p[0] - x);
  poly = clipBy(poly, (p) => x + 1 - p[0]);
  poly = clipBy(poly, (p) => p[1] - y);
  poly = clipBy(poly, (p) => y + 1 - p[1]);
  if (poly.length < 3) return 0;
  const scale = board.a * board.b;
  const whole = poly.map(([px, py]) => [Math.round(px * scale), Math.round(py * scale)]);
  let twice = 0;
  for (let i = 0; i < whole.length; i++) {
    const p = whole[i];
    const q = whole[(i + 1) % whole.length];
    twice += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(twice);
}

/**
 * 판의 칸마다 얼마나 비었는가. kind: 'whole'(다 빈 칸) | 'half'(꼭 반만 빈 칸) | 'part'(조금 빈 칸) | 'none'(다 덮인 칸)
 * empty는 빈 넓이의 두 배를 (a × b)²배 한 정수, unit은 한 칸의 같은 값이다.
 * @returns {{cells: Array<{x: number, y: number, kind: string, empty: number}>, unit: number, whole: number, half: number, part: number}}
 */
export function cellsOf(board, pieces) {
  const n = sideOf(board);
  const unit = 2 * (board.a * board.b) ** 2;
  const triangles = pieces.filter((piece) => piece.at).map((piece) => triangleOf(board, piece));
  const cells = [];
  const tally = { whole: 0, half: 0, part: 0 };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const covered = triangles.reduce((sum, triangle) => sum + coveredIn(board, triangle, x, y), 0);
      const empty = unit - covered;
      const kind = empty === unit ? 'whole' : empty === 0 ? 'none' : 2 * empty === unit ? 'half' : 'part';
      if (kind !== 'none') tally[kind] += 1;
      cells.push({ x, y, kind, empty });
    }
  }
  return { cells, unit, ...tally };
}

// ---- 두 가지 놓기(선생님이 놓는 것) ----

/**
 * 빈 곳이 그 모양이 되게 놓은 조각 넷.
 *   tilt: 네 귀퉁이에 직각을 두고 돌아가며 놓는다(빈 곳이 한 변 (b, a)만큼 가는 비스듬한 정사각형)
 *   two: 왼쪽 위에 a × a, 오른쪽 아래에 b × b 정사각형이 비도록 나머지 두 귀퉁이에 직사각형(삼각형 둘)을 놓는다
 */
export function arrangementOf(board, goal) {
  const n = sideOf(board);
  const { a, b } = board;
  if (goal === 'tilt') {
    return [
      { turn: 0, at: [0, 0] },
      { turn: 1, at: [n - b, 0] },
      { turn: 2, at: [n - a, n - b] },
      { turn: 3, at: [0, n - a] },
    ];
  }
  return [
    { turn: 1, at: [a, 0] },
    { turn: 3, at: [a, 0] },
    { turn: 0, at: [0, a] },
    { turn: 2, at: [0, a] },
  ];
}

/** 빈 곳의 정사각형들의 칸 수(작은 것부터) */
export const partsOf = (found) => found.squares.map((square) => square.area);

// ---- 모든 놓기 세기 ----

/** 판 위에 조각 하나를 놓을 수 있는 모든 자리 */
export function placesOf(board) {
  const n = sideOf(board);
  const out = [];
  for (let turn = 0; turn < 4; turn++) {
    const { w, h } = boxOf(board, turn);
    for (let y = 0; y + h <= n; y++) for (let x = 0; x + w <= n; x++) out.push({ turn, at: [x, y], corners: cornersOf(board, turn, [x, y]) });
  }
  return out;
}

/**
 * 똑같은 조각 넷을 판에 겹치지 않게 놓는 방법을 모두 센다(조각끼리는 바꿔도 같은 놓기다).
 * shapes도 주면 빈 곳의 모양마다 센다(조금 느리다).
 * @returns {{all: number, tilt?: number, two?: number, other?: number}}
 */
export function countArrangements(board, { shapes = false } = {}) {
  const places = placesOf(board);
  const count = places.length;
  const fits = places.map((one, i) => places.map((two, j) => i !== j && apart(one.corners, two.corners)));
  const tally = { all: 0, tilt: 0, two: 0, other: 0 };
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      if (!fits[i][j]) continue;
      for (let k = j + 1; k < count; k++) {
        if (!fits[i][k] || !fits[j][k]) continue;
        for (let l = k + 1; l < count; l++) {
          if (!fits[i][l] || !fits[j][l] || !fits[k][l]) continue;
          tally.all += 1;
          if (shapes) tally[shapeOf(board, [i, j, k, l].map((at) => ({ turn: places[at].turn, at: places[at].at }))).shape] += 1;
        }
      }
    }
  }
  return shapes ? tally : { all: tally.all };
}

/**
 * 판의 풀이: 빈 곳의 칸 수와 두 가지 놓기.
 * @returns {{possible: true, empty: number, total: number, covered: number, parts: number[], goals: string[]}}
 */
export function solve(board) {
  return {
    possible: true,
    empty: emptyOf(board),
    total: totalOf(board),
    covered: 2 * board.a * board.b,
    parts: [board.a * board.a, board.b * board.b].sort((x, y) => x - y),
    goals: board.goals.slice(),
  };
}
