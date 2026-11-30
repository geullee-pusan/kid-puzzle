// 직선으로 피자 자르기의 판과 셈. 순수 함수만 둔다.
// 피자는 반지름 169인 원이다. 테두리에 점 16개가 있고, 모두 좌표가 정수인 점이다(169² = 156² + 65² = 119² + 120²).
//   점 0은 (169, 0)이고, 번호는 시계 반대 방향으로 커진다(0°, 22.6°, 45.2°, 67.4°를 90°씩 돌린 것). 그래서 지름(마주 보는 두 점, 번호 차이 8)은 모두 가운데에서 만난다.
// 자른 선(cut)은 테두리의 두 점을 잇는 선분 [a, b](a < b)다.
//
// 계산은 정수로 한다(만나는 점은 BigInt 분수). 소수는 그림을 그릴 때만 쓴다.
//   두 선이 피자 안에서 만나는가: 네 끝점이 모두 다르고 원 위에서 번갈아 놓이면 만난다(원의 현). 끝점 하나를 함께 쓰면 테두리에서 만나서 세지 않는다.
//   만나는 점은 정확한 분수로 구해서 같은 점을 지나는 선들을 한데 묶는다(세 선이 한 점에서 만나는 것도 정확히 안다).
//   조각의 수 = 1 + 자른 선의 수 + Σ(피자 안의 만나는 점마다 (그 점을 지나는 선의 수 − 1)).
//     새 선이 앞의 선들과 피자 안의 m곳에서 만나면 m + 1도막이 되고, 도막마다 조각 하나를 둘로 나누기 때문이다.
//     테스트는 이것을 다른 방법(평면 그래프의 오일러 공식, 정확한 분수로 다각형을 잘라 세기)으로 다시 센다.
//
// 판의 종류(kind):
//   most  가장 많이 자르기: { kind: 'most', cuts: k, given: [[a, b], …] } 모두 k번 자르게 되도록 아이가 더 자른다(given은 선생님이 미리 자른 선).
//         given은 늘 "모두 서로 만나고 세 선이 한 점에서 만나지 않게" 마저 자를 수 있는 것만 둔다. 그래서 가장 많은 조각은 1 + k + k(k − 1)/2다
//   table 표 만들기: { kind: 'table', rows: [1, 2, …], guesses: [3, 5] } 줄마다 그 횟수로 가장 많이 자른다. guesses의 횟수는 자르기 전에 짐작한다
//   count 몇 조각일까요?: { kind: 'count', given: [[a, b], …] } 그어 둔 선으로 몇 조각인지 자물쇠에 넣는다
//   exact 꼭 맞게 자르기: { kind: 'exact', cuts: k, target: n, example: [[a, b], …] } k번 잘라서 꼭 n조각을 만든다. example은 그런 한 가지(풀이에 쓴다)

/** 테두리의 점(정수 좌표, 반지름 169). 첫째 사분면의 넷을 90°씩 돌린다 */
export const RADIUS = 169;
const QUARTER = [
  [169, 0],
  [156, 65],
  [119, 120],
  [65, 156],
];
export const RIM = (() => {
  const out = [];
  for (let turn = 0; turn < 4; turn++) {
    for (const [x0, y0] of QUARTER) {
      let [x, y] = [x0, y0];
      for (let step = 0; step < turn; step++) [x, y] = [-y, x];
      out.push([x + 0, y + 0]); // -0을 0으로
    }
  }
  return out;
})();
export const POINTS = RIM.length;

/** 자를 수 있는 횟수의 위 끝(판 하나), 직접 만들기의 위 끝. 7번까지는 가장 많은 조각(29)을 이 점들로 만들 수 있다(테스트로 확인한다) */
export const MAX_CUTS = 7;
/** 표 만들기의 줄(자르는 횟수)의 위 끝 */
export const TABLE_TOP = 6;

export const KINDS = ['most', 'table', 'count', 'exact'];

/** k번 잘라서 만들 수 있는 가장 많은 조각: 1 + 1 + 2 + … + k */
export const mostOf = (k) => 1 + (k * (k + 1)) / 2;

/** 두 점을 잇는 선(작은 번호가 앞) */
export const cutOf = (a, b) => (a < b ? [a, b] : [b, a]);
export const cutKey = ([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`;
export const sameCut = (p, q) => cutKey(p) === cutKey(q);

const pointOk = (p) => Number.isInteger(p) && p >= 0 && p < POINTS;
/** 선 하나가 규격에 맞는가: 서로 다른 두 테두리 점, 작은 번호가 앞 */
export const cutOk = (cut) => Array.isArray(cut) && cut.length === 2 && pointOk(cut[0]) && pointOk(cut[1]) && cut[0] < cut[1];
/** 선들이 규격에 맞고 같은 선이 두 번 없는가 */
export function cutsOk(cuts, most = MAX_CUTS) {
  if (!Array.isArray(cuts) || cuts.length > most || !cuts.every(cutOk)) return false;
  return new Set(cuts.map(cutKey)).size === cuts.length;
}

/** 두 선이 피자 안에서 만나는가(끝점이 모두 다르고 원 위에서 번갈아 놓인다) */
export function crossInside(p, q) {
  const [a, b] = p;
  const [c, d] = q;
  if (a === c || a === d || b === c || b === d) return false;
  const inside = (x) => a < x && x < b;
  return inside(c) !== inside(d);
}

/** 두 선이 테두리에서 만나는가(끝점 하나를 함께 쓴다) */
export const meetOnRim = (p, q) => !sameCut(p, q) && (p[0] === q[0] || p[0] === q[1] || p[1] === q[0] || p[1] === q[1]);

const big = (value) => BigInt(value);
function bigGcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y) [x, y] = [y, x % y];
  return x;
}

/**
 * 두 선(을 늘인 직선)이 만나는 점을 정확한 분수로: { x: [분자, 분모], y: [분자, 분모], key }. 나란하면 null.
 * 분모는 x와 y가 함께 쓰고, 늘 양수이며 약분해 둔다. key는 같은 점이면 같은 글자다.
 */
export function meetPoint(p, q) {
  const [x1, y1] = RIM[p[0]];
  const [x2, y2] = RIM[p[1]];
  const [x3, y3] = RIM[q[0]];
  const [x4, y4] = RIM[q[1]];
  let den = big((x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4));
  if (den === 0n) return null;
  const first = big(x1) * big(y2) - big(y1) * big(x2);
  const second = big(x3) * big(y4) - big(y3) * big(x4);
  let xn = first * big(x3 - x4) - big(x1 - x2) * second;
  let yn = first * big(y3 - y4) - big(y1 - y2) * second;
  if (den < 0n) [xn, yn, den] = [-xn, -yn, -den];
  const g = bigGcd(bigGcd(xn, yn), den) || 1n;
  [xn, yn, den] = [xn / g, yn / g, den / g];
  return { xn, yn, den, key: `${xn}/${yn}/${den}` };
}

/** 테두리 점의 자리(반지름 1인 원 위의 소수 좌표. 그림에 쓴다) */
export const spotOf = (point) => [RIM[point][0] / RADIUS, RIM[point][1] / RADIUS];

/**
 * 선들을 셈한다.
 * @param {number[][]} cuts 자른 선들(차례대로)
 * @returns {{pieces: number, points: {key: string, x: number, y: number, cuts: number[]}[], rim: number}}
 *   pieces 조각의 수, points 피자 안의 만나는 점(x, y는 반지름 1로 줄인 소수 좌표, cuts는 그 점을 지나는 선의 차례 번호),
 *   rim 테두리에서 만나는 두 선의 짝의 수
 */
export function countCuts(cuts) {
  const points = new Map();
  let rim = 0;
  for (let i = 0; i < cuts.length; i++) {
    for (let j = 0; j < i; j++) {
      if (meetOnRim(cuts[i], cuts[j])) rim += 1;
      if (!crossInside(cuts[i], cuts[j])) continue;
      const spot = meetPoint(cuts[i], cuts[j]);
      if (!points.has(spot.key)) {
        points.set(spot.key, { key: spot.key, x: Number(spot.xn) / Number(spot.den) / RADIUS, y: Number(spot.yn) / Number(spot.den) / RADIUS, cuts: new Set() });
      }
      points.get(spot.key).cuts.add(i).add(j);
    }
  }
  const list = [...points.values()].map((item) => ({ ...item, cuts: [...item.cuts].sort((a, b) => a - b) }));
  let pieces = 1 + cuts.length;
  for (const item of list) pieces += item.cuts.length - 1;
  return { pieces, points: list, rim };
}

/** 조각의 수만 */
export const piecesOf = (cuts) => countCuts(cuts).pieces;

/** 마지막 선이 앞의 선들과 피자 안에서 만나는 점들(같은 점은 하나로) */
export function newestMeets(cuts) {
  if (cuts.length < 2) return [];
  const last = cuts.length - 1;
  return countCuts(cuts).points.filter((item) => item.cuts.includes(last));
}

/** 세 선 이상이 지나는 만나는 점이 있는가 */
export const hasCrowd = (cuts) => countCuts(cuts).points.some((item) => item.cuts.length > 2);

/** 선을 더 그을 수 있는가: null이면 된다. 'same'(벌써 그은 선), 'point'(한 점) */
export function cutProblem(cuts, cut) {
  if (!Array.isArray(cut) || cut.length !== 2 || !pointOk(cut[0]) || !pointOk(cut[1])) return 'point';
  if (cut[0] === cut[1]) return 'point';
  const key = cutKey(cut);
  return cuts.some((item) => cutKey(item) === key) ? 'same' : null;
}

/** 크기가 k인 부분집합들(작은 번호부터) */
function* subsets(list, k, start = 0, acc = []) {
  if (acc.length === k) {
    yield acc.slice();
    return;
  }
  for (let index = start; index <= list.length - (k - acc.length); index++) {
    acc.push(list[index]);
    yield* subsets(list, k, index + 1, acc);
    acc.pop();
  }
}

/**
 * 미리 자른 선(given)에 선을 더 그어 모두 k번 잘랐을 때, 모든 선이 서로 피자 안에서 만나고 세 선이 한 점에서 만나지 않게 하는 한 가지.
 * 그런 것이 없으면 null. 모든 선이 서로 만나려면 끝점 2k개가 모두 다르고, 원 위의 차례로 i번째와 (i + k)번째가 이어져야 한다.
 * 그래서 끝점을 고르는 방법만 따지면 된다(16개에서 고른다).
 */
export function extendMost(given, k) {
  if (!cutsOk(given) || k < given.length || 2 * k > POINTS) return null;
  // 미리 자른 선이 없으면 정해 둔 것(보기 좋게 고른 것)을 쓴다
  if (given.length === 0 && exampleOf(k, mostOf(k))) return exampleOf(k, mostOf(k));
  const used = new Set(given.flat());
  if (used.size !== 2 * given.length) return k === given.length && countCuts(given).pieces === mostOf(k) ? given.map((cut) => cut.slice()) : null;
  const free = [];
  for (let point = 0; point < POINTS; point++) if (!used.has(point)) free.push(point);
  for (const more of subsets(free, 2 * (k - given.length))) {
    const ends = [...used, ...more].sort((a, b) => a - b);
    const cuts = [];
    for (let index = 0; index < k; index++) cuts.push([ends[index], ends[index + k]]);
    const keys = new Set(cuts.map(cutKey));
    if (!given.every((cut) => keys.has(cutKey(cut)))) continue;
    const added = cuts.filter((cut) => !given.some((item) => sameCut(item, cut)));
    const all = [...given.map((cut) => cut.slice()), ...added];
    if (countCuts(all).pieces === mostOf(k)) return all;
  }
  return null;
}

// ---- 정해 둔 자르기: k번 잘라서 꼭 n조각이 되는 한 가지(k = 1~7, n = k + 1 ~ 가장 많은 조각) ----
// 풀이 프로그램이 찾아 둔 것이다(세 선이 한 점에서 만나지 않고 끝점이 모두 다르며, 조각과 만나는 점이 너무 작거나 붙지 않게 고른 것).
// 이 점들로 k번 자르면 k + 1부터 가장 많은 조각까지 어느 수든 만들 수 있다는 것을 이 목록이 보인다(테스트가 다른 방법으로 다시 센다).
const EXAMPLE_TEXT = [
  ['1-10'],
  ['6-15 7-13', '4-12 0-8'],
  ['1-9 2-8 0-10', '7-15 0-4 5-13', '0-6 4-11 8-13', '5-13 8-14 4-10'],
  ['9-14 1-6 8-15 0-7', '5-13 6-10 4-12 3-15', '2-7 1-14 4-11 8-13', '5-15 6-11 3-9 2-13', '3-9 8-15 1-10 0-6', '10-15 2-7 3-11 6-14', '0-7 1-10 4-11 6-13'],
  ['2-7 0-10 1-9 3-6 11-15', '2-15 5-14 4-12 7-10 6-11', '7-13 0-5 9-12 8-15 1-6', '9-12 0-7 8-14 5-15 6-13', '4-9 3-14 1-12 6-11 5-13', '2-13 0-7 4-9 3-11 10-15', '0-10 3-14 7-12 5-13 1-8', '3-7 1-9 0-10 6-15 4-11', '1-9 6-15 5-10 3-14 2-8', '4-11 1-10 6-13 3-12 0-7', '0-7 1-10 2-11 5-12 6-15'],
  ['5-8 0-2 12-14 11-15 4-9 3-10', '6-12 7-11 5-13 8-10 3-15 0-4', '0-6 9-14 2-7 1-5 10-13 8-15', '9-14 1-4 8-12 5-15 7-13 0-6', '0-3 7-11 8-14 6-12 5-15 4-13', '5-14 1-6 7-12 0-4 9-13 8-15', '0-9 6-13 8-12 2-7 10-14 1-5', '2-11 1-13 7-12 4-9 3-15 5-14', '7-11 0-8 4-14 5-13 9-15 1-6', '1-7 4-10 3-11 9-15 2-12 0-8', '3-10 1-11 6-15 2-5 4-13 9-14', '4-11 3-12 5-14 8-15 2-9 7-10', '8-14 2-9 1-11 0-7 6-12 3-13', '2-11 7-14 5-9 6-13 3-12 1-8', '6-15 0-7 4-10 2-12 1-9 5-13', '4-10 1-7 6-12 2-8 3-9 5-11'],
  ['11-15 2-8 4-6 3-7 0-10 1-9 12-14', '2-14 5-11 1-15 3-12 4-13 6-10 7-9', '5-10 2-11 0-14 6-8 4-9 1-13 3-12', '0-2 7-12 3-14 6-10 4-15 8-11 5-13', '10-13 2-7 9-14 1-5 3-6 11-15 0-8', '2-6 8-14 11-15 9-13 1-10 0-7 3-5', '0-6 7-15 3-5 10-13 2-8 1-11 9-14', '10-13 2-6 1-9 0-4 8-12 5-15 7-14', '1-8 3-12 11-15 5-9 4-10 2-7 0-13', '10-12 5-14 4-15 3-7 2-8 6-13 0-9', '1-11 7-13 8-12 3-10 6-14 4-9 2-15', '4-15 6-12 5-13 1-8 10-14 0-9 2-7', '3-10 1-7 0-11 5-12 4-15 8-14 6-9', '8-12 6-14 1-10 2-15 0-7 3-11 5-9', '2-7 6-12 1-14 4-9 0-8 3-11 5-15', '0-10 3-13 4-14 2-8 1-7 9-15 6-12', '0-9 2-12 5-15 7-13 4-10 1-8 3-11', '4-9 2-10 1-7 5-14 6-12 3-11 8-15', '5-14 8-15 1-11 4-12 0-7 6-13 3-9', '5-13 4-9 2-11 1-8 3-12 0-7 6-14', '6-15 1-7 5-14 0-8 3-10 4-11 2-9', '4-11 3-10 1-8 6-15 5-14 2-9 0-7'],
];

/** 글자로 적은 선들('0-8 4-12')을 읽는다 */
export const readCuts = (text) => (text.trim() === '' ? [] : text.trim().split(/\s+/).map((item) => item.split('-').map(Number)).map(([a, b]) => cutOf(a, b)));

/** k번 잘라서 꼭 n조각이 되는 한 가지(정해 둔 것). 없으면 null */
export function exampleOf(k, n) {
  const row = EXAMPLE_TEXT[k - 1];
  const text = row ? row[n - k - 1] : undefined;
  return text === undefined ? null : readCuts(text);
}

// ---- 판 ----

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !KINDS.includes(board.kind)) return 'no-board';
  if (board.kind === 'most') {
    if (!Number.isInteger(board.cuts) || board.cuts < 1 || board.cuts > MAX_CUTS) return 'cuts';
    if (!cutsOk(board.given) || board.given.length >= board.cuts) return 'given';
    if (extendMost(board.given, board.cuts) === null) return 'most';
    return null;
  }
  if (board.kind === 'table') {
    const { rows, guesses } = board;
    if (!Array.isArray(rows) || rows.length < 2 || !rows.every((k) => Number.isInteger(k) && k >= 1 && k <= TABLE_TOP)) return 'rows';
    if (!rows.every((k, index) => index === 0 || k === rows[index - 1] + 1)) return 'rows';
    if (!Array.isArray(guesses) || !guesses.every((k) => rows.includes(k)) || new Set(guesses).size !== guesses.length) return 'guesses';
    return null;
  }
  if (board.kind === 'count') {
    if (!cutsOk(board.given) || board.given.length < 2) return 'given';
    return null;
  }
  if (!Number.isInteger(board.cuts) || board.cuts < 1 || board.cuts > MAX_CUTS) return 'cuts';
  if (!Number.isInteger(board.target) || board.target < board.cuts + 1 || board.target > mostOf(board.cuts)) return 'target';
  if (!cutsOk(board.example) || board.example.length !== board.cuts || piecesOf(board.example) !== board.target) return 'example';
  return null;
}

const copyCuts = (cuts) => cuts.map((cut) => cut.slice());

export function copyBoard(board) {
  if (board.kind === 'most') return { kind: 'most', cuts: board.cuts, given: copyCuts(board.given) };
  if (board.kind === 'table') return { kind: 'table', rows: board.rows.slice(), guesses: board.guesses.slice() };
  if (board.kind === 'count') return { kind: 'count', given: copyCuts(board.given) };
  return { kind: 'exact', cuts: board.cuts, target: board.target, example: copyCuts(board.example) };
}

const cutsText = (cuts) => cuts.map(cutKey).join(',');

/** 판을 글자 하나로(같은 판이면 같은 글자) */
export function boardKey(board) {
  if (board.kind === 'most') return `most:${board.cuts}:${cutsText(board.given)}`;
  if (board.kind === 'table') return `table:${board.rows.join('.')}:${board.guesses.join('.')}`;
  if (board.kind === 'count') return `count:${cutsText(board.given)}`;
  return `exact:${board.cuts}:${board.target}`;
}

export const sameBoard = (p, q) => boardKey(p) === boardKey(q);

/** 판마다 자르는 횟수(표는 줄마다) */
export const stepsOf = (board) => (board.kind === 'table' ? board.rows.slice() : board.kind === 'count' ? [] : [board.cuts]);

/**
 * 풀이: 모두 되는 판이다.
 *   most  { possible, most: 가장 많은 조각, example: 그렇게 자른 한 가지 }
 *   table { possible, rows: [{ cuts, most, points, example }] }
 *   count { possible, pieces, points: 만나는 점의 수 }
 *   exact { possible, target, example }
 */
export function solve(board) {
  if (board.kind === 'most') return { possible: true, most: mostOf(board.cuts), example: extendMost(board.given, board.cuts) };
  if (board.kind === 'table') {
    return {
      possible: true,
      rows: board.rows.map((k) => {
        const example = exampleOf(k, mostOf(k));
        return { cuts: k, most: mostOf(k), points: countCuts(example).points.length, example };
      }),
    };
  }
  if (board.kind === 'count') {
    const { pieces, points } = countCuts(board.given);
    return { possible: true, pieces, points: points.length };
  }
  return { possible: true, target: board.target, example: copyCuts(board.example) };
}

// ---- 그림에 쓰는 조각 모양(소수. 셈에는 쓰지 않는다) ----

/** 테두리 점 사이마다 더 넣는 점의 수(원을 다각형으로 그릴 때) */
const BETWEEN = 7;
const EPS = 1e-9;

/** 피자를 다각형으로: 테두리 점 16개와 그 사이의 점들(반지름 1) */
function rimPolygon() {
  const out = [];
  for (let point = 0; point < POINTS; point++) {
    const [x, y] = spotOf(point);
    out.push([x, y]);
    const from = Math.atan2(y, x);
    const [nx, ny] = spotOf((point + 1) % POINTS);
    let to = Math.atan2(ny, nx);
    if (to <= from) to += 2 * Math.PI;
    for (let step = 1; step <= BETWEEN; step++) {
      const angle = from + ((to - from) * step) / (BETWEEN + 1);
      out.push([Math.cos(angle), Math.sin(angle)]);
    }
  }
  return out;
}

/** 볼록 다각형 하나를 직선 하나로 가른다. 직선이 다각형 안을 지나지 않으면 그대로 */
function splitPolygon(polygon, [ax, ay], [bx, by]) {
  const side = (x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const values = polygon.map(([x, y]) => side(x, y));
  if (!values.some((v) => v > EPS) || !values.some((v) => v < -EPS)) return [polygon];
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
 * 조각의 모양들(그림에 쓴다): { points: [[x, y], …](반지름 1), center: [x, y], odd: 이웃한 조각과 늘 다른 무늬를 고르는 값, area }
 * 피자를 다각형으로 놓고 선마다 차례로 가른다. 조각의 차례는 위에서 아래로, 왼쪽에서 오른쪽으로다.
 */
export function shapesOf(cuts) {
  let pieces = [rimPolygon()];
  for (const cut of cuts) {
    const [a, b] = [spotOf(cut[0]), spotOf(cut[1])];
    pieces = pieces.flatMap((polygon) => splitPolygon(polygon, a, b));
  }
  const shapes = pieces.map((points) => {
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let index = 0; index < points.length; index++) {
      const [x1, y1] = points[index];
      const [x2, y2] = points[(index + 1) % points.length];
      const cross = x1 * y2 - x2 * y1;
      area += cross;
      cx += (x1 + x2) * cross;
      cy += (y1 + y2) * cross;
    }
    const center = Math.abs(area) > 1e-12 ? [cx / (3 * area), cy / (3 * area)] : points[0];
    // 선마다 어느 쪽에 있는지 세어 홀짝을 본다. 이웃한 두 조각은 꼭 한 선의 양쪽이라 홀짝이 다르다
    let odd = 0;
    for (const cut of cuts) {
      const [ax, ay] = spotOf(cut[0]);
      const [bx, by] = spotOf(cut[1]);
      if ((bx - ax) * (center[1] - ay) - (by - ay) * (center[0] - ax) > 0) odd ^= 1;
    }
    return { points, center, odd: odd === 1, area: Math.abs(area) / 2 };
  });
  return shapes.sort((p, q) => q.center[1] - p.center[1] || p.center[0] - q.center[0]);
}
