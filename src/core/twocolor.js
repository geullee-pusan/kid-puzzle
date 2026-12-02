// 두 색 칠하기: 판(직선과 멈춘 선, 동그라미로 나뉜 종이), 조각과 이웃, 선이 만나는 점, 두 색 칠하기 풀이. 순수 함수만 둔다.
//
// 판은 { lines, rings, fresh }다.
//   종이는 가로 SHEET_W, 세로 SHEET_H인 직사각형이다(왼쪽 위가 (0, 0), 아래로 갈수록 y가 커진다).
//   lines  선 [x1, y1, x2, y2]의 목록. 끝점은 정수 자리다. 두 끝이 모두 종이 가장자리에 있으면 끝에서 끝까지 그은 직선이고,
//          한 끝이나 두 끝이 다른 선 위에 있으면 거기서 멈춘 선이다. 끝은 늘 가장자리나 다른 선(또는 동그라미) 위에 있다.
//   rings  동그라미 [cx, cy, r]의 목록. r은 RADII 가운데 하나다. 동그라미는 둘레 위의 정수 자리(격자점)를 차례로 이은 여러모꼴로 따진다
//          (반지름 50이면 20개, 65면 36개. 화면에 그린 동그라미와는 한 픽셀쯤만 다르다).
//   fresh  "선 하나 더" 판에서 새로 그은 선의 번호(lines 안). 없으면 null
//   flip   "선 하나 더" 판에서 처음 칠해 둔 모습이 구석 조각부터 둘째 색인가(0 또는 1)
// 모든 따짐(선끼리 만나는 점, 선 위의 차례, 점 둘레의 차례)은 정수와 분수로 정확하게 한다. 넓이와 조각 안의 가장 큰 동그라미만 소수로 잰다.
//
// 조각: 선으로 나뉜 종이의 한 칸. 이웃: 둘레의 한 토막(길이가 있는 것)을 함께 쓰는 두 조각. 한 점에서만 닿으면 이웃이 아니다.
// 만나는 점: 종이 안에서 서로 다른 선(동그라미)이 만나는 점. 그 점에 모이는 조각의 수는 그 점에서 뻗은 토막의 수와 같다.
// 판은 이어져 있어야 한다(떠 있는 선이 없다). 그러면 조각마다 둘레가 하나뿐이다.

export const SHEET_W = 240;
export const SHEET_H = 180;
/** 사다리의 선 끝이 놓이는 격자 간격 */
export const GRID = 20;
/** 직접 만들기에서 누를 수 있는 점의 간격 */
export const MAKE_GRID = 30;
/** 동그라미의 반지름 */
export const RADII = [50, 65];
export const MAX_LINES = 12;
export const MAX_RINGS = 2;
/** 칠하지 않은 조각 */
export const NONE = -1;

const gcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
const cross = (ax, ay, bx, by) => ax * by - ay * bx;

/** 분수 점 [X, Y, D](D > 0, 약분한 것) */
function point(X, Y, D) {
  if (D < 0) [X, Y, D] = [-X, -Y, -D];
  const g = gcd(gcd(X, Y), D) || 1;
  return [X / g, Y / g, D / g];
}
const keyOf = ([X, Y, D]) => `${X},${Y},${D}`;

// ---- 동그라미의 격자점 ----

const ringMemo = new Map();
/** 가운데 (0, 0), 반지름 r인 동그라미 둘레의 정수 자리를 각도 차례로 */
export function ringOffsets(r) {
  if (!ringMemo.has(r)) {
    const list = [];
    for (let x = -r; x <= r; x++) {
      const rest = r * r - x * x;
      const y = Math.round(Math.sqrt(rest));
      if (y * y !== rest) continue;
      list.push([x, y]);
      if (y !== 0) list.push([x, -y]);
    }
    const half = ([x, y]) => (y < 0 || (y === 0 && x < 0) ? 1 : 0);
    list.sort((a, b) => half(a) - half(b) || -Math.sign(cross(a[0], a[1], b[0], b[1])));
    ringMemo.set(r, list);
  }
  return ringMemo.get(r);
}

/** 동그라미를 이루는 정수 자리 */
export const ringPoints = ([cx, cy, r]) => ringOffsets(r).map(([x, y]) => [cx + x, cy + y]);

// ---- 판 ----

export const copyBoard = (board) => ({ lines: board.lines.map((line) => [...line]), rings: (board.rings ?? []).map((ring) => [...ring]), fresh: board.fresh ?? null, flip: board.flip ?? 0 });
export const boardKey = (board) => JSON.stringify([board.lines, board.rings ?? [], board.fresh ?? null, board.flip ?? 0]);
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

const onEdge = (x, y) => x === 0 || y === 0 || x === SHEET_W || y === SHEET_H;
const isCorner = (x, y) => (x === 0 || x === SHEET_W) && (y === 0 || y === SHEET_H);
/** 가장자리의 어느 변(0 위, 1 오른쪽, 2 아래, 3 왼쪽). 가장자리가 아니면 -1 */
export function sideOf(x, y) {
  if (y === 0) return 0;
  if (x === SHEET_W) return 1;
  if (y === SHEET_H) return 2;
  if (x === 0) return 3;
  return -1;
}
/** 두 끝이 모두 가장자리에 있는 선(끝에서 끝까지 그은 직선) */
export const isFull = (line) => onEdge(line[0], line[1]) && onEdge(line[2], line[3]);

/** 판의 토막들: 가장자리 넷(선 번호 0), 선(1부터), 동그라미의 변 */
function segmentsOf(board) {
  const list = [
    { p: [0, 0], q: [SHEET_W, 0], curve: 0 },
    { p: [SHEET_W, 0], q: [SHEET_W, SHEET_H], curve: 0 },
    { p: [SHEET_W, SHEET_H], q: [0, SHEET_H], curve: 0 },
    { p: [0, SHEET_H], q: [0, 0], curve: 0 },
  ];
  board.lines.forEach(([x1, y1, x2, y2], index) => list.push({ p: [x1, y1], q: [x2, y2], curve: 1 + index }));
  (board.rings ?? []).forEach((ring, index) => {
    const points = ringPoints(ring);
    points.forEach((p, at) => list.push({ p, q: points[(at + 1) % points.length], curve: 1 + board.lines.length + index }));
  });
  return list;
}

/** 정수 점 (x, y)가 토막 위에 있는가(끝점 포함) */
function onSegment(seg, x, y) {
  const [px, py] = seg.p;
  const [qx, qy] = seg.q;
  if (cross(qx - px, qy - py, x - px, y - py) !== 0) return false;
  return Math.min(px, qx) <= x && x <= Math.max(px, qx) && Math.min(py, qy) <= y && y <= Math.max(py, qy);
}

/**
 * 두 토막이 만나는 점. 겹치면(한 직선 위에서 길이가 있게 겹치면) 'overlap'.
 * 평행하면서 끝점만 닿으면 그 끝점, 만나지 않으면 null.
 */
function meet(a, b) {
  const [px, py] = a.p;
  const rx = a.q[0] - px;
  const ry = a.q[1] - py;
  const [sx0, sy0] = b.p;
  const sx = b.q[0] - sx0;
  const sy = b.q[1] - sy0;
  let den = cross(rx, ry, sx, sy);
  const wx = sx0 - px;
  const wy = sy0 - py;
  if (den === 0) {
    if (cross(wx, wy, rx, ry) !== 0) return null;
    // 한 직선 위: a 위의 차례(r 방향의 내적)로 겹침을 본다
    const rr = rx * rx + ry * ry;
    const t0 = wx * rx + wy * ry;
    const t1 = (b.q[0] - px) * rx + (b.q[1] - py) * ry;
    const lo = Math.max(0, Math.min(t0, t1));
    const hi = Math.min(rr, Math.max(t0, t1));
    if (lo < hi) return 'overlap';
    if (lo > hi) return null;
    // 한 점에서만 닿는다: 그 점은 a의 끝점이다
    return lo === 0 ? point(px, py, 1) : point(a.q[0], a.q[1], 1);
  }
  let tn = cross(wx, wy, sx, sy);
  let un = cross(wx, wy, rx, ry);
  if (den < 0) [den, tn, un] = [-den, -tn, -un];
  if (tn < 0 || tn > den || un < 0 || un > den) return null;
  return point(px * den + rx * tn, py * den + ry * tn, den);
}

/**
 * 판이 규격에 맞는가. 맞으면 null, 아니면 까닭:
 *   'shape'   값의 꼴이 틀렸다(정수가 아니다, 종이 밖, 끝이 구석, 가장자리를 따라 그은 선, 선과 동그라미가 너무 많다, 새 선 번호)
 *   'overlap' 두 선이 한 직선 위에서 겹친다
 *   'loose'   선의 끝이 가장자리에도 다른 선 위에도 없다
 *   'apart'   종이와 이어지지 않은 선이나 동그라미가 있다
 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !Array.isArray(board.lines)) return 'shape';
  const rings = board.rings ?? [];
  if (!Array.isArray(rings) || board.lines.length > MAX_LINES || rings.length > MAX_RINGS) return 'shape';
  const int = (v) => Number.isInteger(v);
  for (const line of board.lines) {
    if (!Array.isArray(line) || line.length !== 4 || !line.every(int)) return 'shape';
    const [x1, y1, x2, y2] = line;
    if ([x1, x2].some((x) => x < 0 || x > SHEET_W) || [y1, y2].some((y) => y < 0 || y > SHEET_H)) return 'shape';
    if (x1 === x2 && y1 === y2) return 'shape';
    if (isCorner(x1, y1) || isCorner(x2, y2)) return 'shape';
    // 가장자리를 따라 그은 선
    if ((x1 === x2 && (x1 === 0 || x1 === SHEET_W)) || (y1 === y2 && (y1 === 0 || y1 === SHEET_H))) return 'shape';
  }
  for (const ring of rings) {
    if (!Array.isArray(ring) || ring.length !== 3 || !ring.every(int) || !RADII.includes(ring[2])) return 'shape';
    const [cx, cy, r] = ring;
    if (cx - r <= 0 || cy - r <= 0 || cx + r >= SHEET_W || cy + r >= SHEET_H) return 'shape';
  }
  if (rings.length === 2 && rings[0].every((v, i) => v === rings[1][i])) return 'overlap';
  if (![undefined, 0, 1].includes(board.flip)) return 'shape';
  const fresh = board.fresh ?? null;
  if (fresh !== null && (!int(fresh) || fresh < 0 || fresh >= board.lines.length || !isFull(board.lines[fresh]))) return 'shape';
  const segs = segmentsOf(board);
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      if (segs[i].curve === segs[j].curve) continue;
      if (meet(segs[i], segs[j]) === 'overlap') return 'overlap';
    }
  }
  // 선의 끝은 가장자리나 다른 선 위에 있다
  for (let index = 0; index < board.lines.length; index++) {
    const [x1, y1, x2, y2] = board.lines[index];
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      if (onEdge(x, y)) continue;
      if (!segs.some((seg) => seg.curve !== 1 + index && onSegment(seg, x, y))) return 'loose';
    }
  }
  const map = build(board, segs);
  return map.connected ? null : 'apart';
}

// ---- 조각 나누기 ----

const half = ([x, y]) => (y < 0 || (y === 0 && x < 0) ? 1 : 0);
/** 방향 a가 b보다 먼저인가(양의 x축에서 반시계 방향으로 잰 각도의 차례) */
const angleOrder = (a, b) => half(a) - half(b) || -Math.sign(cross(a[0], a[1], b[0], b[1]));

/** 토막들로 점과 변, 조각을 만든다(규격 검사 전에도 쓴다) */
function build(board, segs) {
  const vertices = [];
  const index = new Map();
  const vertexOf = (p) => {
    const key = keyOf(p);
    if (!index.has(key)) {
      index.set(key, vertices.length);
      const [X, Y, D] = p;
      vertices.push({ X, Y, D, x: X / D, y: Y / D, key, out: [], curves: new Set() });
    }
    return index.get(key);
  };
  // 토막마다 그 위의 점을 모은다
  const onSeg = segs.map((seg) => [point(seg.p[0], seg.p[1], 1), point(seg.q[0], seg.q[1], 1)]);
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const p = meet(segs[i], segs[j]);
      if (p === null || p === 'overlap') continue;
      onSeg[i].push(p);
      onSeg[j].push(p);
    }
  }
  const edges = [];
  const seen = new Set();
  const halves = [];
  segs.forEach((seg, at) => {
    const rx = seg.q[0] - seg.p[0];
    const ry = seg.q[1] - seg.p[1];
    const g = gcd(rx, ry);
    const dir = [rx / g, ry / g];
    // 토막 방향으로 차례를 세운다(더 많이 움직이는 축으로 견준다)
    const byX = Math.abs(rx) >= Math.abs(ry);
    const sign = byX ? Math.sign(rx) : Math.sign(ry);
    const list = [...new Map(onSeg[at].map((p) => [keyOf(p), p])).values()];
    list.sort((a, b) => (byX ? a[0] * b[2] - b[0] * a[2] : a[1] * b[2] - b[1] * a[2]) * sign);
    for (let k = 0; k + 1 < list.length; k++) {
      const u = vertexOf(list[k]);
      const v = vertexOf(list[k + 1]);
      const key = u < v ? `${u}-${v}` : `${v}-${u}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const edge = { u, v, curve: seg.curve, halves: [halves.length, halves.length + 1] };
      halves.push({ from: u, to: v, dir, edge: edges.length, twin: halves.length + 1 });
      halves.push({ from: v, to: u, dir: [-dir[0], -dir[1]], edge: edges.length, twin: halves.length - 1 });
      edges.push(edge);
      vertices[u].curves.add(seg.curve);
      vertices[v].curves.add(seg.curve);
    }
  });
  halves.forEach((he, at) => vertices[he.from].out.push(at));
  for (const vertex of vertices) {
    vertex.out.sort((a, b) => angleOrder(halves[a].dir, halves[b].dir));
    vertex.out.forEach((he, at) => {
      halves[he].pos = at;
    });
  }
  // 이어져 있는가
  const parent = vertices.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const edge of edges) parent[find(edge.u)] = find(edge.v);
  const connected = vertices.every((_, i) => find(i) === find(0));
  // 변을 따라 돌며 조각(면)을 찾는다: 들어온 변의 반대 방향에서 시계 방향으로 바로 다음 변으로 간다
  const faceOf = new Array(halves.length).fill(-1);
  const faces = [];
  for (let start = 0; start < halves.length; start++) {
    if (faceOf[start] !== -1) continue;
    const cycle = [];
    let he = start;
    do {
      faceOf[he] = faces.length;
      cycle.push(he);
      const twin = halves[halves[he].twin];
      const around = vertices[twin.from].out;
      he = around[(twin.pos - 1 + around.length) % around.length];
    } while (he !== start);
    let area = 0;
    for (const h of cycle) {
      const a = vertices[halves[h].from];
      const b = vertices[halves[h].to];
      area += a.x * b.y - b.x * a.y;
    }
    faces.push({ halves: cycle, area: area / 2 });
  }
  return { vertices, edges, halves, faces, faceOf, connected };
}

const arrangeMemo = new Map();
/** 적어 둔 것이 너무 많아지면 비운다(판을 고르며 많이 만들어 보아도 기억이 늘지 않게) */
function remember(memo, key, value) {
  if (memo.size >= 400) memo.clear();
  memo.set(key, value);
  return value;
}

/**
 * 판을 조각으로 나눈다(규격에 맞는 판만). 같은 판은 적어 둔 것을 돌려준다.
 * @returns {{
 *   pieces: {poly: number[][], area: number, centre: number[], corner: boolean}[],
 *   borders: {a: number, b: number, from: number[], to: number[], curve: number, length: number}[],  두 조각 사이의 토막(가장자리는 빼고)
 *   meets: {x: number, y: number, count: number, curves: number[]}[],  종이 안에서 서로 다른 선이 만나는 점
 *   pairs: number[][],  이웃한 두 조각 [a, b](a < b)
 *   corner: number,  왼쪽 위 구석의 조각
 * }}
 */
export function arrange(board) {
  const key = boardKey(board);
  if (arrangeMemo.has(key)) return arrangeMemo.get(key);
  const map = build(board, segmentsOf(board));
  const { vertices, edges, halves, faces, faceOf } = map;
  // 바깥 면(넓이가 음수)은 조각이 아니다
  const inner = faces.map((face, at) => ({ face, at })).filter(({ face }) => face.area > 0);
  const pieces = inner.map(({ face }) => {
    const poly = face.halves.map((he) => [vertices[halves[he].from].x, vertices[halves[he].from].y]);
    let cx = 0;
    let cy = 0;
    for (let k = 0; k < poly.length; k++) {
      const [ax, ay] = poly[k];
      const [bx, by] = poly[(k + 1) % poly.length];
      const c = ax * by - bx * ay;
      cx += (ax + bx) * c;
      cy += (ay + by) * c;
    }
    const corner = face.halves.some((he) => vertices[halves[he].from].key === '0,0,1');
    return { poly, area: face.area, centre: [cx / (6 * face.area), cy / (6 * face.area)], corner, face: inner.find((item) => item.face === face).at };
  });
  // 조각의 차례: 무게중심의 위에서 아래, 왼쪽에서 오른쪽(같은 판이면 늘 같다)
  pieces.sort((a, b) => Math.round(a.centre[1]) - Math.round(b.centre[1]) || a.centre[0] - b.centre[0]);
  const pieceOfFace = new Map(pieces.map((piece, at) => [piece.face, at]));
  const borders = [];
  const pairSet = new Map();
  for (const edge of edges) {
    if (edge.curve === 0) continue;
    const a = pieceOfFace.get(faceOf[edge.halves[0]]);
    const b = pieceOfFace.get(faceOf[edge.halves[1]]);
    if (a === undefined || b === undefined || a === b) continue;
    const from = [vertices[edge.u].x, vertices[edge.u].y];
    const to = [vertices[edge.v].x, vertices[edge.v].y];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    borders.push({ a: Math.min(a, b), b: Math.max(a, b), from, to, curve: edge.curve, length });
    const pair = a < b ? `${a},${b}` : `${b},${a}`;
    pairSet.set(pair, [Math.min(a, b), Math.max(a, b)]);
  }
  const meets = [];
  for (const vertex of vertices) {
    const inside = vertex.X !== 0 && vertex.Y !== 0 && vertex.X !== SHEET_W * vertex.D && vertex.Y !== SHEET_H * vertex.D;
    if (!inside || vertex.curves.size < 2) continue;
    meets.push({ x: vertex.x, y: vertex.y, count: vertex.out.length, curves: [...vertex.curves].sort((a, b) => a - b) });
  }
  meets.sort((a, b) => a.y - b.y || a.x - b.x);
  const result = {
    pieces: pieces.map(({ poly, area, centre, corner }) => ({ poly, area, centre, corner })),
    borders,
    meets,
    pairs: [...pairSet.values()].sort((p, q) => p[0] - q[0] || p[1] - q[1]),
    corner: pieces.findIndex((piece) => piece.corner),
  };
  return remember(arrangeMemo, key, result);
}

/** 조각마다 이웃한 조각들 */
export function neighboursOf(board) {
  const { pieces, pairs } = arrange(board);
  const list = pieces.map(() => []);
  for (const [a, b] of pairs) {
    list[a].push(b);
    list[b].push(a);
  }
  return list;
}

// ---- 칠하기 ----

/** 다음 색: 칠하지 않은 조각은 첫째 색, 그다음부터는 두 색을 오간다 */
export const nextColour = (colour) => (colour === 0 ? 1 : 0);

/** 처음 색(start)에서 누른 조각들(taps)을 차례로 칠한 색 */
export function paintAfter(start, taps) {
  const colours = [...start];
  for (const piece of taps) colours[piece] = nextColour(colours[piece]);
  return colours;
}

/** 이웃한 두 조각이 같은 색인 토막(둘 다 칠한 것만) */
export function clashes(board, colours) {
  return arrange(board).borders.filter((border) => colours[border.a] !== NONE && colours[border.a] === colours[border.b]);
}

/** 모든 조각을 칠했고 이웃한 조각끼리 색이 다른가 */
export function isDone(board, colours) {
  const { pieces, pairs } = arrange(board);
  return colours.length === pieces.length && colours.every((colour) => colour === 0 || colour === 1) && pairs.every(([a, b]) => colours[a] !== colours[b]);
}

/**
 * 조각마다 색을 매긴다. 왼쪽 위 구석 조각에서 시작해 이웃으로 퍼져 나가며 이웃마다 다른 색을 준다.
 * flip이면 구석 조각부터 둘째 색이다. 두 색으로 안 되면 null.
 */
export function twoColouring(board, flip = 0) {
  const { pieces, corner } = arrange(board);
  const near = neighboursOf(board);
  const colours = pieces.map(() => NONE);
  colours[corner] = flip;
  const queue = [corner];
  while (queue.length > 0) {
    const piece = queue.shift();
    for (const other of near[piece]) {
      if (colours[other] === NONE) {
        colours[other] = 1 - colours[piece];
        queue.push(other);
      } else if (colours[other] === colours[piece]) return null;
    }
  }
  return colours;
}

/** 조각 수가 홀수인 만나는 점의 차례 */
export const oddMeets = (board) => arrange(board).meets.flatMap((item, at) => (item.count % 2 === 1 ? [at] : []));

/**
 * 판을 푼다.
 * @returns {{ possible: boolean, colours: number[]|null, odd: number[], pieces: number }}
 *   possible 두 색으로 칠할 수 있는가, colours 칠한 한 가지(구석 조각이 첫째 색), odd 조각 수가 홀수인 만나는 점
 */
export function solve(board) {
  const colours = twoColouring(board);
  return { possible: colours !== null, colours, odd: oddMeets(board), pieces: arrange(board).pieces.length };
}

/**
 * 조각마다, 구석 조각에서 이웃을 건너 그 조각까지 가는 동안 넘는 선들(선 번호의 홀짝 묶음).
 * 끝에서 끝까지 그은 직선만 있는 판에서는 어느 길로 가도 같다. 넘는 선의 수를 센다(왜 그럴까의 그림).
 */
export function crossCounts(board) {
  const { pieces, borders, corner } = arrange(board);
  const sets = pieces.map(() => null);
  sets[corner] = new Set();
  const queue = [corner];
  while (queue.length > 0) {
    const piece = queue.shift();
    for (const border of borders) {
      const other = border.a === piece ? border.b : border.b === piece ? border.a : -1;
      if (other === -1 || sets[other] !== null) continue;
      const next = new Set(sets[piece]);
      if (next.has(border.curve)) next.delete(border.curve);
      else next.add(border.curve);
      sets[other] = next;
      queue.push(other);
    }
  }
  return sets.map((set) => set.size);
}

/**
 * "선 하나 더" 판: 새 선(fresh)을 긋기 전에 두 색으로 다 칠해 둔 모습과, 새 선의 어느 쪽에 있는지.
 *   start  조각마다의 처음 색. 새 선으로 둘로 나뉜 조각은 두 쪽이 같은 색이다(flip이면 구석 조각이 둘째 색)
 *   sides  조각마다 새 선의 어느 쪽인가(구석 조각 쪽이 0)
 *   counts 쪽마다 조각 수 [0쪽, 1쪽]
 *   fewest 처음 색에서 가장 적게 몇 조각의 색을 바꾸면 다 칠한 판이 되는가(두 가지 칠하기와 저마다 견준 것 가운데 작은 것)
 *   best   그때 칠한 모습
 */
export function freshInfo(board, flip = board.flip ?? 0) {
  const { pieces, borders, corner } = arrange(board);
  const fresh = 1 + board.fresh;
  const start = pieces.map(() => NONE);
  const sides = pieces.map(() => NONE);
  start[corner] = flip;
  sides[corner] = 0;
  const queue = [corner];
  while (queue.length > 0) {
    const piece = queue.shift();
    for (const border of borders) {
      const other = border.a === piece ? border.b : border.b === piece ? border.a : -1;
      if (other === -1 || sides[other] !== NONE) continue;
      const across = border.curve === fresh;
      start[other] = across ? start[piece] : 1 - start[piece];
      sides[other] = across ? 1 - sides[piece] : sides[piece];
      queue.push(other);
    }
  }
  const counts = [sides.filter((side) => side === 0).length, sides.filter((side) => side === 1).length];
  const ways = [twoColouring(board, 0), twoColouring(board, 1)].filter(Boolean);
  const changes = (colours) => colours.filter((colour, at) => colour !== start[at]).length;
  ways.sort((a, b) => changes(a) - changes(b));
  return { start, sides, counts, fewest: ways.length > 0 ? changes(ways[0]) : null, best: ways[0] ?? null };
}

/** 처음 색과 지금 색이 다른 조각의 수 */
export const changedCount = (start, colours) => colours.filter((colour, at) => colour !== start[at]).length;

// ---- 조각의 크기(누를 자리) ----

/** 점이 여러모꼴 안에 있는가 */
function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** 점에서 여러모꼴 둘레까지의 가장 짧은 거리 */
function edgeDistance(poly, x, y) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j];
    const [bx, by] = poly[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}

/** 둘레 길이 */
const perimeter = (poly) => poly.reduce((sum, [x, y], at) => sum + Math.hypot(poly[(at + 1) % poly.length][0] - x, poly[(at + 1) % poly.length][1] - y), 0);

/** 볼록한 여러모꼴인가 */
export function isConvex(poly) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const [cx, cy] = poly[(i + 2) % poly.length];
    const turn = Math.sign(cross(bx - ax, by - ay, cx - bx, cy - by));
    if (turn === 0) continue;
    if (sign === 0) sign = turn;
    else if (turn !== sign) return false;
  }
  return true;
}

/** 볼록한 조각 안에 들어가는 가장 큰 동그라미의 반지름의 위 끝(2 × 넓이 ÷ 둘레). 빨리 걸러 낼 때 쓴다 */
export const roughRadius = (piece) => (2 * piece.area) / perimeter(piece.poly);

const measureMemo = new Map();
/**
 * 조각마다 누를 자리: 둘레에서 가장 먼 점(label)과 그 거리(radius, 조각 안에 들어가는 가장 큰 동그라미의 반지름. 간격 step으로 훑어 잰 것).
 * 조각이 너무 작아 훑는 점이 하나도 들어가지 않으면 무게중심과 0.
 */
export function measure(board, step = 2) {
  const key = `${boardKey(board)}|${step}`;
  if (measureMemo.has(key)) return measureMemo.get(key);
  const { pieces } = arrange(board);
  const boxes = pieces.map(({ poly }) => [Math.min(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[1]))]);
  const best = pieces.map((piece) => ({ label: piece.centre, radius: 0 }));
  for (let y = step / 2; y < SHEET_H; y += step) {
    for (let x = step / 2; x < SHEET_W; x += step) {
      for (let at = 0; at < pieces.length; at++) {
        const [x0, y0, x1, y1] = boxes[at];
        if (x < x0 || x > x1 || y < y0 || y > y1 || !inside(pieces[at].poly, x, y)) continue;
        const d = edgeDistance(pieces[at].poly, x, y);
        if (d > best[at].radius) best[at] = { label: [x, y], radius: d };
        break;
      }
    }
  }
  return remember(measureMemo, key, best);
}

/** 가장 작은 조각의 누를 자리 반지름 */
export const smallestRadius = (board) => Math.min(...measure(board).map((item) => item.radius));

// ---- 직접 만들기의 점 ----

/** 가장자리의 점(구석은 빼고) */
export function edgeDots() {
  const list = [];
  for (let x = MAKE_GRID; x < SHEET_W; x += MAKE_GRID) list.push([x, 0]);
  for (let y = MAKE_GRID; y < SHEET_H; y += MAKE_GRID) list.push([SHEET_W, y]);
  for (let x = SHEET_W - MAKE_GRID; x > 0; x -= MAKE_GRID) list.push([x, SHEET_H]);
  for (let y = SHEET_H - MAKE_GRID; y > 0; y -= MAKE_GRID) list.push([0, y]);
  return list;
}

/** 종이 안의 점 가운데 이미 그은 선(동그라미) 위에 있는 것 */
export function lineDots(board) {
  const segs = segmentsOf(board).filter((seg) => seg.curve !== 0);
  const list = [];
  for (let y = MAKE_GRID; y < SHEET_H; y += MAKE_GRID) {
    for (let x = MAKE_GRID; x < SHEET_W; x += MAKE_GRID) if (segs.some((seg) => onSegment(seg, x, y))) list.push([x, y]);
  }
  return list;
}

/**
 * 직접 만들기에서 두 점을 이어 선을 하나 더한 판. 안 되면 까닭:
 *   'same'(같은 점) 'edge'(가장자리를 따라 간다) 'overlap'(그은 선과 겹친다) 'many'(선이 너무 많다) 'shape'
 */
export function addLine(board, a, b) {
  if (a[0] === b[0] && a[1] === b[1]) return { board: null, why: 'same' };
  if (board.lines.length >= MAX_LINES) return { board: null, why: 'many' };
  const next = { ...copyBoard(board), lines: [...board.lines.map((line) => [...line]), [a[0], a[1], b[0], b[1]]], fresh: null };
  const why = checkBoard(next);
  if (why === null) return { board: next, why: null };
  const sideA = sideOf(a[0], a[1]);
  if (why === 'shape' && sideA !== -1 && sideA === sideOf(b[0], b[1])) return { board: null, why: 'edge' };
  return { board: null, why: why === 'overlap' ? 'overlap' : 'shape' };
}
