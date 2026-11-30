// 직선으로 피자 자르기를 다른 방법으로 다시 센다(테스트 전용). src/core/pizza.js의 셈(번갈아 놓인 끝점, 만나는 점마다 지나는 선 − 1)을 쓰지 않는다.
//   eulerPieces: 선분끼리 실제로 만나는지를 정확한 분수(매개변수 t, u가 0과 1 사이)로 따지고, 만나는 점이 원 안에 있는지(x² + y² < r²)를 본 뒤,
//                꼭짓점(테두리 끝점, 피자 안의 만나는 점)과 변(선의 도막, 테두리의 호)으로 평면 그래프를 만들어 오일러 공식 F = E − V + 1로 조각을 센다.
//   splitPieces: 테두리 점 16개와 그 사이마다 원 위의 분수 점 하나를 더 넣은 32각형을 선마다 정확한 분수로 갈라서, 넓이가 있는 조각을 센다.
//                (테두리 점 사이마다 꼭짓점이 하나 있어서, 피자의 조각마다 32각형의 조각이 꼭 하나씩 있다.)
// 테두리 점의 좌표는 이 파일에서 다시 만든다(원 x² + y² = 169² 위의 정수 점을 모두 찾아 각도 차례로 고른다).

const R = 169n;

/** 원 x² + y² = 169² 위의 정수 점 가운데 0°, 22.6°, 45.2°, 67.4°와 그것을 90°씩 돌린 16개(각도 차례) */
export const BRUTE_RIM = (() => {
  const all = [];
  for (let x = -169; x <= 169; x++) {
    for (let y = -169; y <= 169; y++) if (x * x + y * y === 169 * 169) all.push([x, y]);
  }
  const angle = ([x, y]) => (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
  all.sort((p, q) => angle(p) - angle(q));
  // 45° 가까이의 두 점(44.8°, 45.2°) 가운데 45.2°쪽만 남긴다(90°마다 같게)
  const keep = all.filter(([x, y]) => {
    const deg = (angle([x, y]) * 180) / Math.PI;
    const rest = ((deg % 90) + 90) % 90;
    return rest < 44 || rest > 45;
  });
  if (keep.length !== 16) throw new Error(`테두리 점이 ${keep.length}개예요`);
  return keep.map(([x, y]) => [BigInt(x), BigInt(y)]);
})();

// ---- 분수: [분자, 분모](분모 > 0, 약분) ----
const abs = (a) => (a < 0n ? -a : a);
function gcd(a, b) {
  let x = abs(a);
  let y = abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1n;
}
const frac = (n, d = 1n) => {
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d);
  return [n / g, d / g];
};
const add = (a, b) => frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a, b) => frac(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => frac(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => frac(a[0] * b[1], a[1] * b[0]);
const sign = (a) => (a[0] > 0n ? 1 : a[0] < 0n ? -1 : 0);
const key = (p) => `${p[0][0]}/${p[0][1]},${p[1][0]}/${p[1][1]}`;
const pointOf = (index) => [frac(BRUTE_RIM[index][0]), frac(BRUTE_RIM[index][1])];

/** 두 선분(테두리 점 번호의 짝)이 만나는 점. 선분의 안쪽(끝을 뺀 곳)끼리 만날 때만, 아니면 null */
function segmentMeet([a, b], [c, d]) {
  const [p, p2, q, q2] = [pointOf(a), pointOf(b), pointOf(c), pointOf(d)];
  const r = [sub(p2[0], p[0]), sub(p2[1], p[1])];
  const s = [sub(q2[0], q[0]), sub(q2[1], q[1])];
  const cross = (u, v) => sub(mul(u[0], v[1]), mul(u[1], v[0]));
  const den = cross(r, s);
  if (sign(den) === 0) return null;
  const qp = [sub(q[0], p[0]), sub(q[1], p[1])];
  const t = div(cross(qp, s), den);
  const u = div(cross(qp, r), den);
  const inside = (v) => sign(v) > 0 && sign(sub(v, frac(1n))) < 0;
  if (!inside(t) || !inside(u)) return null;
  const spot = [add(p[0], mul(t, r[0])), add(p[1], mul(t, r[1]))];
  // 원 안에 있어야 한다(현의 안쪽끼리 만나면 늘 그렇다. 그래도 따로 본다)
  const r2 = add(mul(spot[0], spot[0]), mul(spot[1], spot[1]));
  if (sign(sub(r2, frac(R * R))) >= 0) return null;
  return spot;
}

/** 오일러 공식으로 센 조각의 수 */
export function eulerPieces(cuts) {
  if (cuts.length === 0) return 1;
  const ends = new Set(cuts.flat());
  const inner = new Map(); // 만나는 점 → 지나는 선들
  const onCut = cuts.map(() => new Set());
  for (let i = 0; i < cuts.length; i++) {
    for (let j = i + 1; j < cuts.length; j++) {
      const spot = segmentMeet(cuts[i], cuts[j]);
      if (!spot) continue;
      const k = key(spot);
      inner.set(k, true);
      onCut[i].add(k);
      onCut[j].add(k);
    }
  }
  const vertices = ends.size + inner.size;
  // 변: 선마다 (그 위의 만나는 점 수 + 1)도막, 테두리는 끝점 수만큼의 호
  const edges = onCut.reduce((sum, set) => sum + set.size + 1, 0) + ends.size;
  return edges - vertices + 1;
}

/** 피자 안에서 만나는 점의 수(같은 점은 하나로) */
export function bruteMeetCount(cuts) {
  const spots = new Set();
  for (let i = 0; i < cuts.length; i++) {
    for (let j = i + 1; j < cuts.length; j++) {
      const spot = segmentMeet(cuts[i], cuts[j]);
      if (spot) spots.add(key(spot));
    }
  }
  return spots.size;
}

/** 원 위의 분수 점: 각도 θ쯤에서 t = tan(θ/2)를 분모 1000인 분수로 잡아 ((1 − t²)/(1 + t²), 2t/(1 + t²)) × 169 */
function circlePoint(theta) {
  const t = frac(BigInt(Math.round(Math.tan(theta / 2) * 1000)), 1000n);
  const one = frac(1n);
  const t2 = mul(t, t);
  const den = add(one, t2);
  return [mul(div(sub(one, t2), den), frac(R)), mul(div(mul(frac(2n), t), den), frac(R))];
}

/** 32각형: 테두리 점과 그 사이마다 원 위의 분수 점 하나 */
function polygon32() {
  const out = [];
  for (let index = 0; index < 16; index++) {
    out.push(pointOf(index));
    const [x1, y1] = BRUTE_RIM[index].map(Number);
    const [x2, y2] = BRUTE_RIM[(index + 1) % 16].map(Number);
    let from = Math.atan2(y1, x1);
    let to = Math.atan2(y2, x2);
    if (to <= from) to += 2 * Math.PI;
    let mid = (from + to) / 2;
    if (mid > Math.PI) mid -= 2 * Math.PI;
    out.push(circlePoint(mid));
  }
  return out;
}

/** 볼록 다각형을 두 점을 지나는 직선으로 정확히 가른다 */
function split(poly, a, b) {
  const dx = sub(b[0], a[0]);
  const dy = sub(b[1], a[1]);
  const side = (p) => sub(mul(dx, sub(p[1], a[1])), mul(dy, sub(p[0], a[0])));
  const values = poly.map(side);
  if (!values.some((v) => sign(v) > 0) || !values.some((v) => sign(v) < 0)) return [poly];
  const left = [];
  const right = [];
  for (let index = 0; index < poly.length; index++) {
    const p = poly[index];
    const q = poly[(index + 1) % poly.length];
    const vp = values[index];
    const vq = values[(index + 1) % poly.length];
    if (sign(vp) >= 0) left.push(p);
    if (sign(vp) <= 0) right.push(p);
    if (sign(vp) * sign(vq) < 0) {
      const t = div(vp, sub(vp, vq));
      const cross = [add(p[0], mul(t, sub(q[0], p[0]))), add(p[1], mul(t, sub(q[1], p[1])))];
      left.push(cross);
      right.push(cross);
    }
  }
  return [left, right];
}

/** 32각형을 선마다 갈라 센 조각의 수 */
export function splitPieces(cuts) {
  let pieces = [polygon32()];
  for (const [a, b] of cuts) pieces = pieces.flatMap((poly) => split(poly, pointOf(a), pointOf(b)));
  // 넓이가 0인 조각은 없다(갈라진 두 쪽에는 늘 선 밖의 꼭짓점이 있다). 그래도 넓이로 한 번 더 거른다
  const area = (poly) => poly.reduce((sum, p, index) => {
    const q = poly[(index + 1) % poly.length];
    return add(sum, sub(mul(p[0], q[1]), mul(q[0], p[1])));
  }, frac(0n));
  return pieces.filter((poly) => sign(area(poly)) !== 0).length;
}
