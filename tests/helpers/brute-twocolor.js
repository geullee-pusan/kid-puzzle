// 두 색 칠하기를 풀이 프로그램과 다른 방법으로 따진다(테스트에서만 쓴다).
//   조각: 종이를 촘촘한 점으로 훑어 이웃한 두 점 사이를 선이 가로막지 않으면 이어 붙인 덩어리(모눈 칠하기). 이웃: 선 하나만 사이에 둔 두 덩어리.
//   두 색: 조각마다 두 색을 모두 넣어 보며 되돌아가는 빠짐없는 찾기. 만나는 점: 선끼리 만나는 점을 소수로 구해 점마다 뻗은 팔을 센다.
//   점은 정수 자리에서 무리수만큼 비켜 두어서 선 위에 놓이지 않는다.
// 동그라미는 둘레의 정수 자리를 이은 여러모꼴이다(풀이 프로그램과 같은 약속). 그 자리는 여기서 따로 찾는다.

const W = 240;
const H = 180;

/** 동그라미 둘레의 정수 자리(각도 차례) */
export function bruteRing([cx, cy, r]) {
  const list = [];
  for (let x = -r; x <= r; x++) {
    for (let y = -r; y <= r; y++) if (x * x + y * y === r * r) list.push([x, y]);
  }
  list.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  return list.map(([x, y]) => [cx + x, cy + y]);
}

/** 판의 선 토막들(가장자리는 빼고): { a, b, curve } */
export function bruteSegments(board) {
  const segs = board.lines.map(([x1, y1, x2, y2], at) => ({ a: [x1, y1], b: [x2, y2], curve: at }));
  (board.rings ?? []).forEach((ring, at) => {
    const points = bruteRing(ring);
    points.forEach((p, k) => segs.push({ a: p, b: points[(k + 1) % points.length], curve: board.lines.length + at }));
  });
  return segs;
}

const orient = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));

/** 두 토막이 닿거나 엇갈리는가(정수 자리) */
function crosses(p1, p2, q1, q2) {
  const d1 = orient(q1, q2, p1);
  const d2 = orient(q1, q2, p2);
  const d3 = orient(p1, p2, q1);
  const d4 = orient(p1, p2, q2);
  if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  const on = (a, b, c) => Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1]);
  return (d1 === 0 && on(q1, q2, p1)) || (d2 === 0 && on(q1, q2, p2)) || (d3 === 0 && on(p1, p2, q1)) || (d4 === 0 && on(p1, p2, q2));
}

/**
 * 모눈 칠하기로 조각과 이웃을 찾는다. 점은 1단위 간격이고, 선의 정수 자리와 겹치지 않게 무리수만큼 비켜 둔다.
 * 선이 아주 비스듬히 만나는 구석에는 이웃 점과 이어지지 않는 부스러기(점 몇 개)가 생긴다. 점이 crumb개보다 적은 덩어리는 빼고 센다.
 * @returns {{ count: number, of: (x, y) => number, pairs: Set<string> }} of는 종이 위의 점이 든 덩어리(부스러기면 -1), pairs는 'a,b'(a < b)
 */
export function rasterPieces(board, crumb = 6) {
  const segs = bruteSegments(board);
  const nx = W;
  const ny = H;
  const at = (i, j) => [i + 0.5 + Math.SQRT2 / 40, j + 0.5 + Math.PI / 60];
  const parent = Array.from({ length: nx * ny }, (_, k) => k);
  const find = (k) => {
    while (parent[k] !== k) {
      parent[k] = parent[parent[k]];
      k = parent[k];
    }
    return k;
  };
  const steps = [];
  const blockers = (p, q) => {
    let n = 0;
    for (const seg of segs) if (crosses(p, q, seg.a, seg.b)) n += 1;
    return n;
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const p = at(i, j);
      if (i + 1 < nx) steps.push([j * nx + i, j * nx + i + 1, blockers(p, at(i + 1, j))]);
      if (j + 1 < ny) steps.push([j * nx + i, (j + 1) * nx + i, blockers(p, at(i, j + 1))]);
    }
  }
  for (const [a, b, n] of steps) if (n === 0) parent[find(a)] = find(b);
  const size = new Map();
  for (let k = 0; k < nx * ny; k++) size.set(find(k), (size.get(find(k)) ?? 0) + 1);
  const names = new Map();
  const label = (k) => {
    const root = find(k);
    if (size.get(root) < crumb) return -1;
    if (!names.has(root)) names.set(root, names.size);
    return names.get(root);
  };
  for (let k = 0; k < nx * ny; k++) label(k);
  const pairs = new Set();
  for (const [a, b, n] of steps) {
    if (n !== 1) continue;
    const p = label(a);
    const q = label(b);
    if (p !== q && p >= 0 && q >= 0) pairs.add(p < q ? `${p},${q}` : `${q},${p}`);
  }
  const of = (x, y) => label(Math.min(ny - 1, Math.floor(y)) * nx + Math.min(nx - 1, Math.floor(x)));
  return { count: names.size, of, pairs };
}

/** 이웃 목록으로 두 색 칠하기를 빠짐없이 찾는다(되돌아가며 두 색을 모두 넣어 본다). 찾은 칠하기를 모두 돌려준다(많아야 limit개) */
export function bruteColourings(count, pairs, limit = 8) {
  const near = Array.from({ length: count }, () => []);
  for (const pair of pairs) {
    const [a, b] = typeof pair === 'string' ? pair.split(',').map(Number) : pair;
    near[a].push(b);
    near[b].push(a);
  }
  const colours = new Array(count).fill(-1);
  const found = [];
  const go = (k) => {
    if (found.length >= limit) return;
    if (k === count) {
      found.push([...colours]);
      return;
    }
    for (const colour of [0, 1]) {
      if (near[k].some((other) => colours[other] === colour)) continue;
      colours[k] = colour;
      go(k + 1);
      colours[k] = -1;
    }
  };
  go(0);
  return found;
}

/**
 * 종이 안에서 선끼리 만나는 점마다 뻗은 팔의 수(그 점에 모인 조각 수)를 소수 셈으로 센다.
 * 토막의 가운데를 지나면 팔 둘, 토막의 끝이면 팔 하나다(동그라미의 꼭짓점은 두 변의 끝이라 둘).
 * @returns {{x: number, y: number, arms: number, curves: number}[]}
 */
export function bruteMeets(board) {
  const segs = bruteSegments(board);
  const points = new Map();
  const keyOf = (x, y) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`;
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      if (segs[i].curve === segs[j].curve) continue;
      const [p, r] = [segs[i].a, [segs[i].b[0] - segs[i].a[0], segs[i].b[1] - segs[i].a[1]]];
      const [q, s] = [segs[j].a, [segs[j].b[0] - segs[j].a[0], segs[j].b[1] - segs[j].a[1]]];
      const den = r[0] * s[1] - r[1] * s[0];
      if (den === 0) continue;
      const t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den;
      const u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den;
      if (t < -1e-12 || t > 1 + 1e-12 || u < -1e-12 || u > 1 + 1e-12) continue;
      const x = p[0] + t * r[0];
      const y = p[1] + t * r[1];
      if (x < 1e-9 || y < 1e-9 || x > W - 1e-9 || y > H - 1e-9) continue;
      points.set(keyOf(x, y), [x, y]);
    }
  }
  return [...points.values()].map(([x, y]) => {
    let arms = 0;
    const curves = new Set();
    for (const seg of segs) {
      const [ax, ay] = seg.a;
      const [bx, by] = seg.b;
      const crossv = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      const len = Math.hypot(bx - ax, by - ay);
      if (Math.abs(crossv) / len > 1e-7) continue;
      const t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (len * len);
      if (t < -1e-9 || t > 1 + 1e-9) continue;
      arms += t < 1e-9 || t > 1 - 1e-9 ? 1 : 2;
      curves.add(seg.curve);
    }
    return { x, y, arms, curves: curves.size };
  });
}

/** 판이 모눈 칠하기로 두 색이 되는가 */
export function bruteTwoColourable(board) {
  const { count, pairs } = rasterPieces(board);
  return bruteColourings(count, pairs, 1).length > 0;
}
