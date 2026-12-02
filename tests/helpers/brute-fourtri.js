// 삼각형 네 개 놓기의 풀이 프로그램(src/core/fourtri.js)과 다른 방법으로 다시 따지는 도우미. 테스트에서만 쓴다.
// - 조각의 모양: 바탕 삼각형 (0,0), (a,0), (0,b)를 원점에 대해 90도씩 돌린 뒤 왼쪽 위가 (0,0)이 되게 옮긴다(풀이 프로그램은 돌린 수마다 적어 둔 표를 쓴다)
// - 겹침: 두 다각형을 잘라 겹친 넓이를 실수로 구해 0보다 크면 겹친다고 본다(풀이 프로그램은 나누는 줄을 정수로 찾는다)
// - 칸마다 덮인 넓이: 칸을 세로로 얇게 썰어 길이를 더한다(조각이 직선이라 꺾이는 곳 사이는 사다리꼴로 꼭 맞다)
// - 빈 곳의 모양: 판을 한 칸에 K × K개의 점으로 찍어 빈 점의 덩어리를 찾고, 꼭짓점이 판의 점인 정사각형이 찍는 점과 똑같은지 견준다

/** 바탕 삼각형을 돌린 것: 돌린 수 turn(시계 방향, 화면 좌표)마다 세 꼭짓점과 둘러싼 네모 */
export function shapeAt(a, b, turn) {
  let corners = [
    [0, 0],
    [a, 0],
    [0, b],
  ];
  // 화면 좌표(아래로 y가 커진다)에서 시계 방향 90도: (x, y) → (−y, x)
  for (let k = 0; k < turn; k++) corners = corners.map(([x, y]) => [-y, x]);
  const minX = Math.min(...corners.map(([x]) => x));
  const minY = Math.min(...corners.map(([, y]) => y));
  corners = corners.map(([x, y]) => [x - minX, y - minY]);
  return { corners, w: Math.max(...corners.map(([x]) => x)), h: Math.max(...corners.map(([, y]) => y)) };
}

export const placed = (a, b, turn, [x, y]) => shapeAt(a, b, turn).corners.map(([cx, cy]) => [cx + x, cy + y]);

/** 판(한 변 n)에 놓을 수 있는 모든 자리 */
export function allPlaces(a, b) {
  const n = a + b;
  const out = [];
  for (let turn = 0; turn < 4; turn++) {
    const { w, h } = shapeAt(a, b, turn);
    for (let x = 0; x + w <= n; x++) for (let y = 0; y + h <= n; y++) out.push({ turn, at: [x, y], corners: placed(a, b, turn, [x, y]) });
  }
  return out;
}

function signedArea(poly) {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

/** 넓이(신발끈 공식) */
export const areaOf = (poly) => Math.abs(signedArea(poly));

/** 볼록 다각형 subject를 볼록 다각형 clip으로 자른다(서덜랜드–호지먼) */
function clipPolygon(subject, clip) {
  const turn = signedArea(clip) > 0 ? 1 : -1;
  let out = subject;
  for (let i = 0; i < clip.length && out.length > 0; i++) {
    const p = clip[i];
    const q = clip[(i + 1) % clip.length];
    const side = (r) => turn * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const s = input[j];
      const e = input[(j + 1) % input.length];
      const fs = side(s);
      const fe = side(e);
      if (fs >= 0) out.push(s);
      if ((fs >= 0) !== (fe >= 0)) {
        const t = fs / (fs - fe);
        out.push([s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t]);
      }
    }
  }
  return out;
}

/** 두 볼록 다각형이 겹친 넓이 */
export const overlapArea = (one, two) => {
  const cut = clipPolygon(one, two);
  return cut.length < 3 ? 0 : areaOf(cut);
};

export const overlaps = (one, two) => overlapArea(one, two) > 1e-9;

/** 똑같은 조각 넷을 겹치지 않게 놓는 모든 방법(자리 번호 넷, 작은 번호부터) */
export function allArrangements(a, b) {
  const places = allPlaces(a, b);
  const count = places.length;
  const free = places.map((one, i) => places.map((two, j) => i !== j && !overlaps(one.corners, two.corners)));
  const out = [];
  for (let i = 0; i < count; i++)
    for (let j = i + 1; j < count; j++)
      if (free[i][j])
        for (let k = j + 1; k < count; k++)
          if (free[i][k] && free[j][k])
            for (let l = k + 1; l < count; l++) if (free[i][l] && free[j][l] && free[k][l]) out.push([i, j, k, l].map((at) => places[at]));
  return out;
}

/** 칸 [X, X+1] × [Y, Y+1]에서 삼각형이 덮는 넓이: x로 썬 길이를 꺾이는 곳 사이마다 사다리꼴로 더한다 */
export function coveredByStrips(triangle, X, Y) {
  const edges = triangle.map((p, i) => [p, triangle[(i + 1) % 3]]);
  const xs = triangle.map(([x]) => x);
  const lowX = Math.min(...xs);
  const highX = Math.max(...xs);
  /** x에서 세로로 썬 조각의 길이(칸 안만) */
  const length = (x) => {
    if (x < lowX || x > highX) return 0;
    const ys = [];
    for (const [[x1, y1], [x2, y2]] of edges) {
      if (x1 === x2) {
        if (x === x1) ys.push(y1, y2);
        continue;
      }
      if (x < Math.min(x1, x2) || x > Math.max(x1, x2)) continue;
      ys.push(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1));
    }
    const lo = Math.max(Math.min(...ys), Y);
    const hi = Math.min(Math.max(...ys), Y + 1);
    return Math.max(0, hi - lo);
  };
  const breaks = new Set([X, X + 1]);
  for (const x of xs) if (x > X && x < X + 1) breaks.add(x);
  for (const [[x1, y1], [x2, y2]] of edges) {
    if (y1 === y2 || x1 === x2) continue;
    for (const level of [Y, Y + 1]) {
      const x = x1 + ((x2 - x1) * (level - y1)) / (y2 - y1);
      if (x > X && x < X + 1) breaks.add(x);
    }
  }
  const sorted = [...breaks].sort((p, q) => p - q);
  let sum = 0;
  // 세로 변이 있는 곳에서는 길이가 뛰므로 양 끝을 조금 안쪽에서 잰다
  const tiny = 1e-12;
  for (let i = 0; i + 1 < sorted.length; i++) {
    const left = sorted[i];
    const right = sorted[i + 1];
    sum += ((length(left + tiny) + length(right - tiny)) / 2) * (right - left);
  }
  return sum;
}

/** 칸마다 빈 넓이로 가른 수: whole(다 빔), half(꼭 반), part(조금), none(다 덮임) */
export function cellKinds(a, b, triangles) {
  const n = a + b;
  const tally = { whole: 0, half: 0, part: 0, none: 0, empty: 0, kinds: [] };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const empty = 1 - triangles.reduce((sum, triangle) => sum + coveredByStrips(triangle, x, y), 0);
      const kind = Math.abs(empty - 1) < 1e-9 ? 'whole' : Math.abs(empty) < 1e-9 ? 'none' : Math.abs(empty - 0.5) < 1e-9 ? 'half' : 'part';
      tally[kind] += 1;
      tally.empty += empty;
      tally.kinds.push(kind);
    }
  }
  return tally;
}

// ---- 점을 찍어 빈 곳의 모양 보기 ----

/** 점이 볼록 다각형 안에 있는가(점은 변 위에 오지 않게 찍는다) */
function insideConvex(poly, [px, py]) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const c = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
    const s = c > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** 한 칸에 K × K개 찍는 점(변 위에 오지 않게 조금 비켜 찍는다) */
const K = 8;
const OFFSET = [0.5 + 0.0137, 0.5 + 0.0291];
const sampleOf = (index, n) => {
  const i = index % (n * K);
  const j = Math.floor(index / (n * K));
  return [(i + OFFSET[0]) / K, (j + OFFSET[1]) / K];
};

/** 정사각형마다 찍히는 점의 모음(판마다 한 번만 만든다) */
const squareMaps = new Map();
function squaresByKey(n) {
  if (squareMaps.has(n)) return squareMaps.get(n);
  const map = new Map();
  const total = n * K * n * K;
  for (let p = 0; p <= n; p++) {
    for (let q = 0; q <= n; q++) {
      if (p === 0 && q === 0) continue;
      for (let x = -n; x <= n; x++) {
        for (let y = -n; y <= n; y++) {
          const corners = [
            [x, y],
            [x + p, y + q],
            [x + p - q, y + q + p],
            [x - q, y + p],
          ];
          if (!corners.every(([cx, cy]) => cx >= 0 && cy >= 0 && cx <= n && cy <= n)) continue;
          const inside = [];
          for (let index = 0; index < total; index++) if (insideConvex(corners, sampleOf(index, n))) inside.push(index);
          map.set(inside.join(','), { area: p * p + q * q, tilted: p !== 0 && q !== 0 });
        }
      }
    }
  }
  squareMaps.set(n, map);
  return map;
}

/**
 * 빈 곳의 모양을 점으로 본다: 'tilt'(정사각형 하나), 'two'(꼭짓점에서만 닿는 정사각형 둘), 'other'.
 * 빈 점의 수 / (K × K)도 함께 낸다(빈 곳의 넓이를 어림한 값).
 */
export function shapeBySamples(a, b, triangles) {
  const n = a + b;
  const side = n * K;
  const total = side * side;
  const empty = new Uint8Array(total);
  let count = 0;
  for (let index = 0; index < total; index++) {
    const point = sampleOf(index, n);
    if (!triangles.some((triangle) => insideConvex(triangle, point))) {
      empty[index] = 1;
      count += 1;
    }
  }
  // 이웃(위아래 양옆)으로 이어진 덩어리
  const seen = new Uint8Array(total);
  const groups = [];
  for (let start = 0; start < total; start++) {
    if (!empty[start] || seen[start]) continue;
    const stack = [start];
    seen[start] = 1;
    const group = [];
    while (stack.length > 0) {
      const at = stack.pop();
      group.push(at);
      const i = at % side;
      const j = Math.floor(at / side);
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= side || nj >= side) continue;
        const next = nj * side + ni;
        if (empty[next] && !seen[next]) {
          seen[next] = 1;
          stack.push(next);
        }
      }
    }
    groups.push(group.sort((p, q) => p - q));
  }
  const map = squaresByKey(n);
  const squares = groups.map((group) => map.get(group.join(',')) ?? null);
  let shape = 'other';
  if (squares.length === 1 && squares[0]) shape = 'tilt';
  if (squares.length === 2 && squares.every(Boolean)) shape = 'two';
  return { shape, squares, area: count / (K * K) };
}
