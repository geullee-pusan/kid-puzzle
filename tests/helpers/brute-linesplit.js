// 직선으로 가르기를 풀이 프로그램(src/core/linesplit.js)과 다른 방법으로 다시 따지는 도구. 테스트에서만 쓴다.
//   - 표시와 점의 자리, 그을 수 있는 직선(점까지의 거리)을 직선의 식 a·x + b·y = c로 따로 구한다.
//   - 조각은 판(네모)을 직선마다 정확한 분수(BigInt)로 잘라 만든 볼록 다각형들이고, 점은 다각형의 변마다 안쪽에 있는지 보고 넣는다.
//     (풀이 프로그램은 점마다 직선의 어느 쪽인지만 본다.)
//   - 가장 적은 직선의 수는 점을 두 무리로 가르는 모양들에서 k개를 고르는 모든 경우를 k = 1부터 차례로 다 해 본다(가지를 치지 않는다).

const SIDE = 16;
const PER = 7;

/** 표시의 자리: 위 변 왼쪽에서 시계 방향 */
export function markAt(mark) {
  const side = Math.floor(mark / PER);
  const step = 2 * ((mark % PER) + 1);
  return [
    [step, 0],
    [SIDE, step],
    [SIDE - step, SIDE],
    [0, SIDE - step],
  ][side];
}
const dotAt = ([c, r]) => [2 * c + 1, 2 * r + 1];
const sideOfMark = (mark) => Math.floor(mark / PER);

/** 직선의 식 a·x + b·y = c(정수) */
function equation([m1, m2]) {
  const [x1, y1] = markAt(m1);
  const [x2, y2] = markAt(m2);
  const a = y2 - y1;
  const b = x1 - x2;
  return { a, b, c: a * x1 + b * y1 };
}

/** 그을 수 있는 직선 모두: 서로 다른 변, 모든 점까지의 거리가 0.7 이상 */
export function linesFor(dots) {
  const out = [];
  for (let m1 = 0; m1 < 4 * PER; m1++) {
    for (let m2 = m1 + 1; m2 < 4 * PER; m2++) {
      if (sideOfMark(m1) === sideOfMark(m2)) continue;
      const { a, b, c } = equation([m1, m2]);
      const ok = dots.every((dot) => {
        const [x, y] = dotAt(dot);
        const v = a * x + b * y - c;
        return 100 * v * v >= 49 * (a * a + b * b);
      });
      if (ok) out.push([m1, m2]);
    }
  }
  return out;
}

/** 점마다 직선의 식이 양수인 쪽인가 */
const sideBits = (dots, line) => {
  const { a, b, c } = equation(line);
  return dots.map((dot) => {
    const [x, y] = dotAt(dot);
    return a * x + b * y - c > 0;
  });
};

/** 점을 두 무리로 가르는 모양(뒤집은 것은 같다)마다 직선 하나 */
export function dichotomies(dots) {
  const seen = new Map();
  for (const line of linesFor(dots)) {
    const bits = sideBits(dots, line);
    const flip = bits[0];
    const key = bits.map((bit) => (bit !== flip ? '1' : '0')).join('');
    if (!key.includes('1')) continue;
    if (!seen.has(key)) seen.set(key, { key, line });
  }
  return [...seen.values()];
}

/** 고른 가르기들이 모든 두 점을 가르는가 */
function separatesAll(dots, keys) {
  for (let i = 0; i < dots.length; i++) {
    for (let j = i + 1; j < dots.length; j++) {
      if (!keys.some((key) => key[i] !== key[j])) return false;
    }
  }
  return true;
}

/**
 * 가장 적은 직선의 수(테두리의 표시를 잇는 직선만). k = 0부터 늘리며 k개를 고르는 모든 경우를 해 본다.
 * @returns {{best: number, lines: number[][]}}
 */
export function bruteMin(dots, most = 9) {
  const list = dichotomies(dots);
  for (let k = 0; k <= most; k++) {
    const pick = [];
    let found = null;
    const walk = (start) => {
      if (found) return;
      if (pick.length === k) {
        if (separatesAll(dots, pick.map((index) => list[index].key))) found = pick.map((index) => list[index].line);
        return;
      }
      for (let index = start; index <= list.length - (k - pick.length); index++) {
        pick.push(index);
        walk(index + 1);
        pick.pop();
        if (found) return;
      }
    };
    walk(0);
    if (found) return { best: k, lines: found };
  }
  return { best: null, lines: [] };
}

// ---- 조각 만들기: 정확한 분수로 판을 자른다 ----

const frac = (n, d = 1n) => {
  let [p, q] = [BigInt(n), BigInt(d)];
  if (q < 0n) [p, q] = [-p, -q];
  const g = gcd(p < 0n ? -p : p, q) || 1n;
  return [p / g, q / g];
};
function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}
const sub = ([a, b], [c, d]) => frac(a * d - c * b, b * d);
const add = ([a, b], [c, d]) => frac(a * d + c * b, b * d);
const mul = ([a, b], [c, d]) => frac(a * c, b * d);
const div = ([a, b], [c, d]) => frac(a * d, b * c);
const sign = ([a]) => (a > 0n ? 1 : a < 0n ? -1 : 0);

/** 점 p가 직선 (a, b)의 어느 쪽인가: (b − a) × (p − a) */
function crossAt(line, p) {
  const [ax, ay] = markAt(line[0]).map((v) => frac(v));
  const [bx, by] = markAt(line[1]).map((v) => frac(v));
  return sub(mul(sub(bx, ax), sub(p[1], ay)), mul(sub(by, ay), sub(p[0], ax)));
}

/** 볼록 다각형을 직선으로 자른다(양쪽 모두 넓이가 있을 때만 둘로) */
function cut(polygon, line) {
  const values = polygon.map((p) => crossAt(line, p));
  const signs = values.map(sign);
  if (!signs.includes(1) || !signs.includes(-1)) return [polygon];
  const plus = [];
  const minus = [];
  for (let index = 0; index < polygon.length; index++) {
    const p = polygon[index];
    const q = polygon[(index + 1) % polygon.length];
    const [sp, sq] = [signs[index], signs[(index + 1) % polygon.length]];
    if (sp >= 0) plus.push(p);
    if (sp <= 0) minus.push(p);
    if (sp * sq < 0) {
      const t = div(values[index], sub(values[index], values[(index + 1) % polygon.length]));
      const spot = [add(p[0], mul(sub(q[0], p[0]), t)), add(p[1], mul(sub(q[1], p[1]), t))];
      plus.push(spot);
      minus.push(spot);
    }
  }
  return [plus, minus];
}

/** 점이 볼록 다각형의 안(변 위가 아닌 곳)에 있는가: 모든 변에 대해 같은 쪽 */
function strictlyInside(polygon, point) {
  let side = 0;
  for (let index = 0; index < polygon.length; index++) {
    const p = polygon[index];
    const q = polygon[(index + 1) % polygon.length];
    const s = sign(sub(mul(sub(q[0], p[0]), sub(point[1], p[1])), mul(sub(q[1], p[1]), sub(point[0], p[0]))));
    if (s === 0) {
      // 같은 자리에 겹친 꼭짓점이 만든 길이 0인 변은 건너뛴다
      if (sign(sub(q[0], p[0])) === 0 && sign(sub(q[1], p[1])) === 0) continue;
      return false;
    }
    if (side === 0) side = s;
    else if (s !== side) return false;
  }
  return true;
}

/**
 * 직선들로 판을 잘라 만든 조각들과 조각마다 든 점(점의 번호).
 * @returns {{pieces: number, dotsIn: number[][]}}
 */
export function regionsOf(dots, lines) {
  let polygons = [[[frac(0), frac(0)], [frac(SIDE), frac(0)], [frac(SIDE), frac(SIDE)], [frac(0), frac(SIDE)]]];
  for (const line of lines) polygons = polygons.flatMap((polygon) => cut(polygon, line));
  const dotsIn = polygons.map((polygon) => dots.map((dot, index) => [index, dotAt(dot).map((v) => frac(v))]).filter(([, p]) => strictlyInside(polygon, p)).map(([index]) => index));
  return { pieces: polygons.length, dotsIn };
}

/** 직선들이 모든 점을 갈랐는가(조각으로 따져서): 모든 점이 어느 조각 안에 있고, 조각마다 점이 하나를 넘지 않는다 */
export function splitByRegions(dots, lines) {
  const { dotsIn } = regionsOf(dots, lines);
  const placed = dotsIn.flat();
  return placed.length === dots.length && new Set(placed).size === dots.length && dotsIn.every((list) => list.length <= 1);
}

/** 가로세로 직선만 써서 k개로 모든 점을 가를 수 있는가 */
export function axisOnly(dots, k) {
  const lines = linesFor(dots).filter((line) => {
    const [x1, y1] = markAt(line[0]);
    const [x2, y2] = markAt(line[1]);
    return x1 === x2 || y1 === y2;
  });
  const keys = lines.map((line) => sideBits(dots, line).map((bit) => (bit ? '1' : '0')).join(''));
  const pick = [];
  const walk = (start) => {
    if (separatesAll(dots, pick)) return true;
    if (pick.length === k) return false;
    for (let index = start; index < keys.length; index++) {
      pick.push(keys[index]);
      if (walk(index + 1)) return true;
      pick.pop();
    }
    return false;
  };
  return walk(0);
}

/** 점들이 모두 한 줄 위에 있는가 */
export function collinear(dots) {
  const spots = dots.map(dotAt);
  const [p, q] = spots;
  return spots.every((r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) === 0);
}

/** 점들이 모두 볼록한 둘레의 꼭짓점인가(세 점이 한 줄에 있지 않고, 어느 점도 다른 세 점의 세모 안에 있지 않다) */
export function convexCorners(dots) {
  const spots = dots.map(dotAt);
  const turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const n = spots.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) if (turn(spots[i], spots[j], spots[k]) === 0) return false;
  for (let p = 0; p < n; p++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        for (let k = j + 1; k < n; k++) {
          if ([i, j, k].includes(p)) continue;
          const s = [turn(spots[i], spots[j], spots[p]), turn(spots[j], spots[k], spots[p]), turn(spots[k], spots[i], spots[p])];
          if (s.every((v) => v > 0) || s.every((v) => v < 0)) return false;
        }
      }
    }
  }
  return true;
}
