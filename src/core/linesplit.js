// 직선으로 가르기: 판의 규격, 직선 다루기, 조각과 점 세기, 가장 적은 직선의 수(풀이). 순수 함수만 둔다.
//
// 판: 네모난 판에 점이 놓여 있다. { dots: [[칸의 가로 차례, 칸의 세로 차례], …] }
//   판은 가로세로 8칸이고(금은 그리지 않는다), 점은 칸의 가운데에 놓인다. 점은 2~10개이고 한 칸에 하나다.
//   계산은 칸 한 변을 2로 잡은 정수 자리로 한다: 판은 (0, 0)~(16, 16), 칸 (c, r)의 점은 (2c + 1, 2r + 1)이다(아래로 갈수록 y가 크다).
// 테두리의 표시: 변마다 7개, 모두 28개. 칸 금이 테두리에 닿는 자리(짝수 2~14)에 있다.
//   번호는 위 변의 왼쪽(0)에서 시계 방향으로 커진다: 위 변 0~6, 오른쪽 변 7~13, 아래 변 14~20, 왼쪽 변 21~27.
// 직선(line): 서로 다른 변에 있는 표시 둘을 잇는 선 [a, b](a < b). 판을 끝에서 끝까지 가로지른다.
//   점에 닿는 직선은 그을 수 없다: 점의 가운데에서 직선까지가 0.7(칸의 0.35)보다 가까우면 닿는다(점은 반지름 0.5로 그린다).
//   같은 변의 두 표시는 이을 수 없다(테두리를 따라가는 선이 된다).
//
// 조각과 점: 판은 볼록한 네모라서, 두 점이 같은 조각에 있는 것은 모든 직선에 대해 같은 쪽에 있는 것과 같다.
//   그래서 점마다 직선의 어느 쪽에 있는지(정수 셈의 부호)를 모아 같은 것끼리 묶으면 조각마다 든 점이 된다.
//   다 가른 판: 모든 조각에 점이 하나를 넘지 않는다(점이 없는 조각은 있어도 된다). 두 점마다 그 사이를 지나는 직선이 있는 것과 같다.
// 조각의 수 = 1 + 직선의 수 + Σ(판 안의 만나는 점마다 (그 점을 지나는 직선의 수 − 1)). 직선으로 피자 자르기와 같은 셈이다.
//   직선 k개는 판을 많아야 1 + 1 + 2 + … + k조각으로 나눈다(k번째 직선은 앞의 직선을 많아야 k − 1번 만나 많아야 k도막이 된다).
//
// 아래 끝(이보다 적은 직선으로는 안 된다는 까닭, 어떤 직선을 써도 그렇다):
//   조각 수: 점 n개는 조각이 n개 넘게 있어야 하니 1 + 1 + 2 + … + k ≥ n인 가장 작은 k.
//   한 줄: 곧은 줄 위의 점 m개는 이웃한 두 점 사이 m − 1곳을 모두 지나야 하는데, 직선 하나는 그 줄을 한 번만 지난다. 그래서 m − 1개.
//   동그라미: 볼록한 울타리(둘레) 위에 놓인 점 m개는 둘레를 따라 이웃한 두 점 사이 m곳을 지나야 하는데, 직선 하나는 둘레를 많아야 두 번 지난다.
//     그래서 m ÷ 2를 올린 수. (둘레의 이웃한 두 점을 잇는 선분을 품은 직선은 그 두 점을 지나서 그을 수 없다.)
//   세 가지 가운데 가장 큰 것이 아래 끝이다. 사다리의 판은 모두 풀이 프로그램이 구한 가장 적은 수가 이 아래 끝과 같은 판이다.
//
// 풀이(solve): 테두리의 표시를 잇는 직선만 쓴다. 직선마다 점을 두 무리로 가르는 모양(어느 점이 어느 쪽인지)이 같으면 같은 직선으로 본다.
//   아래 끝부터 k를 늘리며, 아직 같은 조각에 있는 두 점 가운데 그 사이를 지나는 직선이 가장 적은 짝을 골라 그 직선들을 하나씩 그어 보는
//   깊이 우선 찾기다. 직선을 j번째로 그으면 조각(점이 든 무리)이 많아야 j개 늘어난다는 것으로 가지를 친다. 한 번 막힌 모습은 적어 둔다.

/** 판의 크기(정수 자리): 한 변 16, 칸은 8개 */
export const SIDE = 16;
export const CELLS = 8;
/** 변마다 표시의 수, 모든 표시의 수 */
export const PER_SIDE = 7;
export const MARKS = 4 * PER_SIDE;
/** 점의 수 범위, 한 판에 그을 수 있는 직선의 위 끝 */
export const MIN_DOTS = 2;
export const MAX_DOTS = 10;
export const MAX_LINES = 10;
/** 점에 닿는 거리: 직선까지의 거리 제곱이 REACH_NUM / REACH_DEN(0.49)보다 작으면 닿는다 */
const REACH_NUM = 49;
const REACH_DEN = 100;
/** 그림에서 점의 반지름(정수 자리) */
export const DOT_RADIUS = 0.5;
/** 직접 만들기에서 선생님이 따지는 갈래의 위 끝 */
export const MAKE_LIMIT = 400000;

/** k개의 직선으로 판을 나눌 수 있는 가장 많은 조각: 1 + 1 + 2 + … + k */
export const mostPieces = (k) => 1 + (k * (k + 1)) / 2;
/** 점 n개를 모두 가르려면 적어도 몇 개의 직선이 있어야 하나(조각 수로 센 것) */
export function piecesBound(n) {
  let k = 0;
  while (mostPieces(k) < n) k += 1;
  return k;
}

/** 표시가 있는 변(0 위, 1 오른쪽, 2 아래, 3 왼쪽) */
export const sideOf = (mark) => Math.floor(mark / PER_SIDE);
/** 표시의 자리(정수) */
export function markSpot(mark) {
  const side = sideOf(mark);
  const t = 2 + 2 * (mark % PER_SIDE);
  if (side === 0) return [t, 0];
  if (side === 1) return [SIDE, t];
  if (side === 2) return [SIDE - t, SIDE];
  return [0, SIDE - t];
}
/** 점의 자리(정수) */
export const dotSpot = ([c, r]) => [2 * c + 1, 2 * r + 1];

const isCell = (dot) => Array.isArray(dot) && dot.length === 2 && dot.every((value) => Number.isInteger(value) && value >= 0 && value < CELLS);
const markOk = (mark) => Number.isInteger(mark) && mark >= 0 && mark < MARKS;
/** 직선 하나가 규격에 맞는가: 서로 다른 변의 표시 둘, 작은 번호가 앞 */
export const lineOk = (line) => Array.isArray(line) && line.length === 2 && markOk(line[0]) && markOk(line[1]) && line[0] < line[1] && sideOf(line[0]) !== sideOf(line[1]);
export const lineOf = (a, b) => (a < b ? [a, b] : [b, a]);
export const lineKey = ([a, b]) => `${a}-${b}`;

/** 판이 규격에 맞으면 null, 아니면 까닭(개발용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !Array.isArray(board.dots)) return 'board';
  const { dots } = board;
  if (dots.length < MIN_DOTS || dots.length > MAX_DOTS) return 'count';
  if (!dots.every(isCell)) return 'cell';
  if (new Set(dots.map((dot) => dot.join(','))).size !== dots.length) return 'same';
  return null;
}

export const copyBoard = (board) => ({ dots: board.dots.map((dot) => [...dot]) });
/** 같은 판이면 같은 글자(점의 차례는 따지지 않는다) */
export const boardKey = (board) => board.dots.map((dot) => dot.join(',')).sort().join(';');
export const sameBoard = (p, q) => boardKey(p) === boardKey(q);

/** 점 p가 직선의 어느 쪽인가를 정하는 정수 값(0이면 직선 위) */
function crossOf(line, p) {
  const [ax, ay] = markSpot(line[0]);
  const [bx, by] = markSpot(line[1]);
  return (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax);
}
const lengthSq = (line) => {
  const [ax, ay] = markSpot(line[0]);
  const [bx, by] = markSpot(line[1]);
  return (bx - ax) ** 2 + (by - ay) ** 2;
};

/** 직선이 점에 닿는가(거리가 0.7보다 가깝다) */
export function touches(line, dot) {
  const cross = crossOf(line, dotSpot(dot));
  return REACH_DEN * cross * cross < REACH_NUM * lengthSq(line);
}

/** 직선이 어느 점에든 닿는가 */
export const touchesAny = (board, line) => board.dots.some((dot) => touches(line, dot));

/** 점마다 직선의 어느 쪽인지 적은 수(점 i가 양의 쪽이면 i번째 비트가 1) */
export function sideMask(board, line) {
  let mask = 0;
  board.dots.forEach((dot, index) => {
    if (crossOf(line, dotSpot(dot)) > 0) mask |= 1 << index;
  });
  return mask;
}

/**
 * 직선을 더 그을 수 있는가: null이면 된다.
 * 'point'(한 표시를 두 번), 'side'(같은 변의 두 표시), 'same'(벌써 그은 직선), 'dot'(점에 닿는 직선), 'full'(더 그을 수 없다)
 */
export function lineProblem(board, lines, line) {
  if (!Array.isArray(line) || line.length !== 2 || !markOk(line[0]) || !markOk(line[1]) || line[0] === line[1]) return 'point';
  const [a, b] = lineOf(line[0], line[1]);
  if (sideOf(a) === sideOf(b)) return 'side';
  if (lines.some((item) => item[0] === a && item[1] === b)) return 'same';
  if (touchesAny(board, [a, b])) return 'dot';
  if (lines.length >= MAX_LINES) return 'full';
  return null;
}

/** 그은 직선들이 규격에 맞는가(같은 직선이 두 번 없고, 점에 닿지 않는다) */
export function linesOk(board, lines) {
  if (!Array.isArray(lines) || lines.length > MAX_LINES || !lines.every(lineOk)) return false;
  if (new Set(lines.map(lineKey)).size !== lines.length) return false;
  return lines.every((line) => !touchesAny(board, line));
}

/**
 * 조각마다 든 점: 점의 번호 묶음들. 같은 조각의 점끼리 묶는다(모든 직선에 대해 같은 쪽).
 * 차례: 묶음 안은 번호 차례, 묶음은 첫 번호 차례.
 */
export function groupsOf(board, lines) {
  const masks = lines.map((line) => sideMask(board, line));
  const byKey = new Map();
  board.dots.forEach((_, index) => {
    const key = masks.map((mask) => (mask >> index) & 1).join('');
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(index);
  });
  return [...byKey.values()];
}

/** 점이 둘 이상 든 조각의 점 묶음들 */
export const crowdedGroups = (board, lines) => groupsOf(board, lines).filter((group) => group.length > 1);
/** 모든 점이 갈라졌는가(조각마다 점이 하나를 넘지 않는다) */
export const isSplit = (board, lines) => crowdedGroups(board, lines).length === 0;

function gcd(a, b) {
  let [x, y] = [Math.abs(a), Math.abs(b)];
  while (y) [x, y] = [y, x % y];
  return x;
}

/**
 * 두 직선이 판 안(테두리가 아닌 곳)에서 만나는 점: 정확한 분수 { key }. 만나지 않으면 null.
 * 두 직선 모두 판을 끝에서 끝까지 가로지르므로, 만나는 점이 판 안에 있으면 두 직선 위에 있다.
 */
export function meetInside(p, q) {
  const [x1, y1] = markSpot(p[0]);
  const [x2, y2] = markSpot(p[1]);
  const [x3, y3] = markSpot(q[0]);
  const [x4, y4] = markSpot(q[1]);
  let den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (den === 0) return null;
  const first = x1 * y2 - y1 * x2;
  const second = x3 * y4 - y3 * x4;
  let xn = first * (x3 - x4) - (x1 - x2) * second;
  let yn = first * (y3 - y4) - (y1 - y2) * second;
  if (den < 0) [xn, yn, den] = [-xn, -yn, -den];
  if (!(xn > 0 && xn < SIDE * den && yn > 0 && yn < SIDE * den)) return null;
  const g = gcd(gcd(xn, yn), den) || 1;
  return { x: xn / den, y: yn / den, key: `${xn / g}/${yn / g}/${den / g}` };
}

/** 판 안의 만나는 점들 { key, x, y, lines: 지나는 직선의 차례 번호들 } */
export function meetsOf(lines) {
  const points = new Map();
  for (let i = 0; i < lines.length; i++) {
    for (let j = 0; j < i; j++) {
      const spot = meetInside(lines[i], lines[j]);
      if (!spot) continue;
      if (!points.has(spot.key)) points.set(spot.key, { key: spot.key, x: spot.x, y: spot.y, lines: new Set() });
      points.get(spot.key).lines.add(i).add(j);
    }
  }
  return [...points.values()].map((item) => ({ ...item, lines: [...item.lines].sort((a, b) => a - b) }));
}

/** 직선들이 판을 나눈 조각의 수 */
export function piecesOf(lines) {
  let pieces = 1 + lines.length;
  for (const item of meetsOf(lines)) pieces += item.lines.length - 1;
  return pieces;
}

/** 그을 수 있는 직선 모두(점에 닿지 않는, 서로 다른 변의 두 표시). 차례가 늘 같다 */
export function allowedLines(board) {
  const out = [];
  for (let a = 0; a < MARKS; a++) {
    for (let b = a + 1; b < MARKS; b++) {
      if (sideOf(a) === sideOf(b)) continue;
      if (!touchesAny(board, [a, b])) out.push([a, b]);
    }
  }
  return out;
}

/** 직선이 점에서 얼마나 떨어져 있는가(가장 가까운 점까지의 거리 제곱. 같은 가르기의 직선 가운데 그림에 쓸 것을 고를 때 쓴다) */
function clearance(board, line) {
  const length = lengthSq(line);
  let least = Infinity;
  for (const dot of board.dots) {
    const cross = crossOf(line, dotSpot(dot));
    least = Math.min(least, (cross * cross) / length);
  }
  return least;
}

/**
 * 점을 두 무리로 가르는 모양마다 직선 하나(점에서 가장 멀리 떨어진 것): { mask, line }.
 * mask는 0번 점이 들지 않은 쪽의 점들이다(뒤집은 모양은 같은 가르기). 모든 점을 한쪽에 두는 직선은 뺀다.
 */
export function cutsOf(board) {
  const n = board.dots.length;
  const full = (1 << n) - 1;
  const best = new Map();
  for (const line of allowedLines(board)) {
    let mask = sideMask(board, line);
    if (mask & 1) mask = full & ~mask;
    if (mask === 0) continue;
    const room = clearance(board, line);
    const had = best.get(mask);
    if (!had || room > had.room) best.set(mask, { mask, line, room });
  }
  return [...best.values()].sort((p, q) => p.mask - q.mask).map(({ mask, line }) => ({ mask, line }));
}

// ---- 아래 끝: 어떤 직선을 써도 이보다 적게는 안 된다 ----

/** 세 점이 한 줄에 있는가, 어느 쪽으로 도는가(정수) */
const turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

/** 점들이 모두 한 줄 위에 있는가 */
function allInLine(points) {
  for (let i = 2; i < points.length; i++) if (turn(points[0], points[1], points[i]) !== 0) return false;
  return true;
}

/** 점들이 모두 볼록한 둘레 위에 있는가(둘레 안쪽에 든 점이 없다. 둘레의 변 위에 놓인 점은 둘레 위로 친다) */
function allOnRim(points) {
  for (let i = 0; i < points.length; i++) {
    const others = points.filter((_, index) => index !== i);
    if (strictlyInsideHull(points[i], others)) return false;
  }
  return true;
}

/** 점 p가 점들의 볼록한 둘레 안쪽(둘레 위가 아닌 곳)에 있는가: 세 점이 만드는 세모의 안쪽에 있으면 그렇다 */
function strictlyInsideHull(p, others) {
  // 둘레 안쪽이면 p를 품는 세모가 있다(둘레를 세모로 나눌 수 있다). p가 어떤 세모의 변 위에만 있으면 둘레의 안쪽일 수도 있어서
  // 두 세모의 공통 변 위에 있는 경우도 본다: 그때는 p가 두 점을 잇는 선분 위에 있고 그 선분의 양쪽에 점이 있다.
  const n = others.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const [a, b, c] = [others[i], others[j], others[k]];
        const s1 = turn(a, b, p);
        const s2 = turn(b, c, p);
        const s3 = turn(c, a, p);
        if ((s1 > 0 && s2 > 0 && s3 > 0) || (s1 < 0 && s2 < 0 && s3 < 0)) return true;
      }
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const [a, b] = [others[i], others[j]];
      if (turn(a, b, p) !== 0) continue;
      const between = (p[0] - a[0]) * (p[0] - b[0]) + (p[1] - a[1]) * (p[1] - b[1]) < 0;
      if (!between) continue;
      const sides = others.map((q) => Math.sign(turn(a, b, q)));
      if (sides.includes(1) && sides.includes(-1)) return true;
    }
  }
  return false;
}

/**
 * 아래 끝과 그 까닭: { pieces, row, ring, best, rowDots, ringDots }
 *   pieces 조각 수로 센 아래 끝, row 한 줄로 선 가장 많은 점(셋 이상)에서 센 아래 끝(없으면 0), ring 볼록한 둘레 위의 가장 많은 점(넷 이상)에서 센 아래 끝(없으면 0)
 *   rowDots, ringDots 그 점들의 번호(그림과 테스트에 쓴다)
 */
export function lowerBound(board) {
  const n = board.dots.length;
  const spots = board.dots.map(dotSpot);
  let rowDots = [];
  let ringDots = [];
  for (let set = 1; set < 1 << n; set++) {
    const members = [];
    for (let index = 0; index < n; index++) if (set & (1 << index)) members.push(index);
    if (members.length < 3) continue;
    const points = members.map((index) => spots[index]);
    if (allInLine(points)) {
      if (members.length > rowDots.length) rowDots = members;
    } else if (members.length >= 4 && members.length > ringDots.length && allOnRim(points)) ringDots = members;
  }
  const pieces = piecesBound(n);
  const row = rowDots.length >= 3 ? rowDots.length - 1 : 0;
  const ring = ringDots.length >= 4 ? Math.ceil(ringDots.length / 2) : 0;
  return { pieces, row, ring, best: Math.max(pieces, row, ring, n >= 2 ? 1 : 0), rowDots, ringDots };
}

// ---- 풀이 ----

/**
 * 가장 적은 직선으로 모든 점을 가른다.
 * @param {object} board
 * @param {{limit?: number}} options limit: 해 볼 갈래 수의 위 끝(넘으면 done: false)
 * @returns {{done: boolean, best: number|null, lines: number[][], nodes: number}}
 */
export function solveBoard(board, { limit = Infinity } = {}) {
  const n = board.dots.length;
  const cuts = cutsOf(board);
  // 두 점 (i, j)마다 그 사이를 지나는 가르기들
  const between = [];
  for (let i = 0; i < n; i++) {
    between.push([]);
    for (let j = 0; j < n; j++) between[i].push([]);
  }
  cuts.forEach((cut, index) => {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (((cut.mask >> i) & 1) !== ((cut.mask >> j) & 1)) {
          between[i][j].push(index);
          between[j][i].push(index);
        }
      }
    }
  });
  let nodes = 0;
  let stopped = false;
  const chosen = [];

  /** 무리들(비트)을 가르기 하나로 나눈다 */
  const splitBy = (groups, mask) => {
    const out = [];
    for (const group of groups) {
      const a = group & mask;
      const b = group & ~mask;
      if (a) out.push(a);
      if (b) out.push(b);
    }
    return out;
  };
  const sizeOf = (bits) => {
    let count = 0;
    for (let x = bits; x; x &= x - 1) count += 1;
    return count;
  };

  function search(groups, used, k, failed) {
    nodes += 1;
    if (nodes > limit) {
      stopped = true;
      return false;
    }
    const crowded = groups.filter((group) => group & (group - 1));
    if (crowded.length === 0) return true;
    const left = k - used;
    if (left <= 0) return false;
    // 남은 직선으로 늘릴 수 있는 무리의 수: (used + 1) + … + k
    if (groups.length + (k * (k + 1) - used * (used + 1)) / 2 < n) return false;
    const largest = Math.max(...crowded.map(sizeOf));
    if (largest > mostPieces(left)) return false;
    const key = `${left}|${[...groups].sort((p, q) => p - q).join(',')}`;
    if (failed.has(key)) return false;
    // 사이를 지나는 가르기가 가장 적은 짝을 고른다
    let pick = null;
    for (const group of crowded) {
      const members = [];
      for (let index = 0; index < n; index++) if (group & (1 << index)) members.push(index);
      for (let x = 0; x < members.length; x++) {
        for (let y = x + 1; y < members.length; y++) {
          const list = between[members[x]][members[y]];
          if (!pick || list.length < pick.length) pick = list;
        }
      }
    }
    for (const index of pick) {
      chosen.push(index);
      if (search(splitBy(groups, cuts[index].mask), used + 1, k, failed)) return true;
      chosen.pop();
      if (stopped) return false;
    }
    if (!stopped) failed.add(key);
    return false;
  }

  const all = [(1 << n) - 1];
  for (let k = lowerBound(board).best; k <= MAX_LINES; k++) {
    chosen.length = 0;
    if (search(all, 0, k, new Set())) {
      const lines = chosen.map((index) => [...cuts[index].line]);
      return { done: true, best: lines.length, lines, nodes };
    }
    if (stopped) return { done: false, best: null, lines: [], nodes };
  }
  // 점 n개는 많아야 n − 1개의 직선으로 가를 수 있어서 여기에 오지 않는다(테스트가 여러 판에서 확인한다)
  return { done: false, best: null, lines: [], nodes };
}

/** 풀이: { possible, best, lines }(사다리와 판 화면이 쓴다) */
export function solve(board) {
  const found = solveBoard(board);
  return { possible: found.done, best: found.best, lines: found.lines };
}

// ---- 도구: 한 조각에 든 점들을 가는 실로 잇는다 ----

/**
 * 조각마다 든 점들을 가장 짧게 잇는 실들(점이 둘 이상 든 조각만): [[i, j], …].
 * 조각은 볼록해서 같은 조각의 두 점을 잇는 실은 어떤 직선과도 만나지 않는다.
 */
export function threadsOf(board, lines) {
  const spots = board.dots.map(dotSpot);
  const far = (i, j) => (spots[i][0] - spots[j][0]) ** 2 + (spots[i][1] - spots[j][1]) ** 2;
  const out = [];
  for (const group of crowdedGroups(board, lines)) {
    // 가장 짧은 것부터 이어 가는 나무(프림)
    const inTree = [group[0]];
    const rest = group.slice(1);
    while (rest.length > 0) {
      let pick = null;
      for (const a of inTree) {
        for (const b of rest) {
          const d = far(a, b);
          if (!pick || d < pick.d || (d === pick.d && (a < pick.a || (a === pick.a && b < pick.b)))) pick = { a, b, d };
        }
      }
      out.push(pick.a < pick.b ? [pick.a, pick.b] : [pick.b, pick.a]);
      inTree.push(pick.b);
      rest.splice(rest.indexOf(pick.b), 1);
    }
  }
  return out;
}

// ---- 그림에 쓰는 조각 모양(소수. 셈에는 쓰지 않는다) ----

const EPS = 1e-9;

/** 볼록 다각형 하나를 직선 하나로 가른다: [양의 쪽, 음의 쪽](없는 쪽은 null) */
function splitPolygon(polygon, line) {
  const [ax, ay] = markSpot(line[0]);
  const [bx, by] = markSpot(line[1]);
  const values = polygon.map(([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax));
  const plus = values.some((v) => v > EPS);
  const minus = values.some((v) => v < -EPS);
  if (!plus || !minus) return plus ? [polygon, null] : [null, polygon];
  const left = [];
  const right = [];
  for (let index = 0; index < polygon.length; index++) {
    const p = polygon[index];
    const q = polygon[(index + 1) % polygon.length];
    const vp = values[index];
    const vq = values[(index + 1) % polygon.length];
    if (vp >= -EPS) left.push(p);
    if (vp <= EPS) right.push(p);
    if ((vp > EPS && vq < -EPS) || (vp < -EPS && vq > EPS)) {
      const t = vp / (vp - vq);
      const cross = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      left.push(cross);
      right.push(cross);
    }
  }
  return [left, right];
}

/**
 * 조각의 모양들(그림에 쓴다): { points: [[x, y], …](정수 자리의 소수), center: [x, y], dots: 든 점의 번호들, odd: 이웃한 조각과 늘 다른 값 }.
 * 판을 직선마다 차례로 가르면서 조각마다 어느 쪽인지 적어 두고, 점은 정수 셈으로 구한 쪽과 견주어 넣는다.
 */
export function shapesOf(board, lines) {
  let pieces = [{ points: [[0, 0], [SIDE, 0], [SIDE, SIDE], [0, SIDE]], key: '' }];
  for (const line of lines) {
    pieces = pieces.flatMap((piece) => {
      const [plus, minus] = splitPolygon(piece.points, line);
      const out = [];
      if (plus) out.push({ points: plus, key: `${piece.key}1` });
      if (minus) out.push({ points: minus, key: `${piece.key}0` });
      return out;
    });
  }
  const masks = lines.map((line) => sideMask(board, line));
  const keyOfDot = (index) => masks.map((mask) => (mask >> index) & 1).join('');
  return pieces.map((piece) => {
    let area = 0;
    let cx = 0;
    let cy = 0;
    const { points } = piece;
    for (let index = 0; index < points.length; index++) {
      const [x1, y1] = points[index];
      const [x2, y2] = points[(index + 1) % points.length];
      const cross = x1 * y2 - x2 * y1;
      area += cross;
      cx += (x1 + x2) * cross;
      cy += (y1 + y2) * cross;
    }
    const center = Math.abs(area) > 1e-12 ? [cx / (3 * area), cy / (3 * area)] : points[0];
    const dots = board.dots.map((_, index) => index).filter((index) => keyOfDot(index) === piece.key);
    const odd = [...piece.key].filter((bit) => bit === '1').length % 2 === 1;
    return { points, center, dots, odd, area: Math.abs(area) / 2 };
  });
}
