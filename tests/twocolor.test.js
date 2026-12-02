// 두 색 칠하기의 판과 풀이 프로그램(src/core/twocolor.js)을 다른 방법(tests/helpers/brute-twocolor.js)으로 다시 따진다.
//   조각과 이웃은 모눈 칠하기로, 두 색은 빠짐없는 찾기로, 만나는 점의 조각 수는 소수 셈으로 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRng, randInt } from '../src/core/rng.js';
import {
  MAX_LINES,
  NONE,
  SHEET_H,
  SHEET_W,
  addLine,
  arrange,
  changedCount,
  checkBoard,
  clashes,
  crossCounts,
  edgeDots,
  freshInfo,
  isDone,
  lineDots,
  measure,
  nextColour,
  paintAfter,
  ringOffsets,
  solve,
  twoColouring,
} from '../src/core/twocolor.js';
import { bruteColourings, bruteMeets, bruteRing, rasterPieces } from './helpers/brute-twocolor.js';

const board = (lines, rings = [], fresh = null, flip = 0) => ({ lines, rings, fresh, flip });

/** 가장자리의 아무 정수 자리(구석은 빼고) */
function edgePoint(rng) {
  const side = randInt(rng, 0, 3);
  if (side === 0) return [randInt(rng, 1, SHEET_W - 1), 0];
  if (side === 1) return [SHEET_W, randInt(rng, 1, SHEET_H - 1)];
  if (side === 2) return [randInt(rng, 1, SHEET_W - 1), SHEET_H];
  return [0, randInt(rng, 1, SHEET_H - 1)];
}
/** 끝에서 끝까지 그은 아무 직선(두 끝이 다른 변) */
function anyLine(rng) {
  for (;;) {
    const a = edgePoint(rng);
    const b = edgePoint(rng);
    const sameSide = (a[0] === b[0] && (a[0] === 0 || a[0] === SHEET_W)) || (a[1] === b[1] && (a[1] === 0 || a[1] === SHEET_H));
    if (!sameSide) return [...a, ...b];
  }
}
/** 아무 직선 n개로 만든 규격에 맞는 판 */
function randomBoard(rng, n, rings = 0) {
  for (;;) {
    const candidate = board(
      Array.from({ length: n }, () => anyLine(rng)),
      Array.from({ length: rings }, () => {
        const r = [50, 65][randInt(rng, 0, 1)];
        return [randInt(rng, r + 1, SHEET_W - r - 1), randInt(rng, r + 1, SHEET_H - r - 1), r];
      }),
    );
    if (checkBoard(candidate) === null) return candidate;
  }
}

/** 이웃 목록이 같은가(모눈 칠하기의 덩어리를 풀이 프로그램의 조각에 이어서 견준다). 아주 짧은 토막으로만 닿는 이웃은 모눈이 못 볼 수 있다 */
function sameAsRaster(b, where) {
  const map = arrange(b);
  const raster = rasterPieces(b);
  assert.equal(raster.count, map.pieces.length, `${where}: 조각 수`);
  // 조각마다 둘레에서 가장 먼 자리가 든 덩어리
  const name = measure(b).map(({ label }) => raster.of(label[0], label[1]));
  assert.equal(new Set(name).size, map.pieces.length, `${where}: 조각과 덩어리가 하나씩 맞는다`);
  const mine = new Set(map.pairs.map(([a, b2]) => (name[a] < name[b2] ? `${name[a]},${name[b2]}` : `${name[b2]},${name[a]}`)));
  for (const pair of raster.pairs) assert.ok(mine.has(pair), `${where}: 모눈이 본 이웃 ${pair}`);
  const long = new Set();
  for (const border of map.borders) if (border.length >= 4) long.add(name[border.a] < name[border.b] ? `${name[border.a]},${name[border.b]}` : `${name[border.b]},${name[border.a]}`);
  for (const pair of long) assert.ok(raster.pairs.has(pair), `${where}: 풀이 프로그램의 이웃 ${pair}`);
  return { raster, name };
}

test('판의 규격: 끝이 떠 있는 선, 겹치는 선, 구석의 끝, 가장자리를 따라 그은 선, 떨어진 동그라미는 받지 않는다', () => {
  assert.equal(checkBoard(board([[0, 90, 240, 90]])), null);
  assert.equal(checkBoard(board([[0, 90, 240, 90], [120, 0, 120, 50]])), 'loose');
  assert.equal(checkBoard(board([[0, 90, 240, 90], [0, 90, 120, 90]])), 'overlap');
  assert.equal(checkBoard(board([[0, 0, 240, 90]])), 'shape');
  assert.equal(checkBoard(board([[0, 30, 0, 90]])), 'shape');
  assert.equal(checkBoard(board([[0, 30, 240, 30]], [[120, 110, 50]])), 'apart');
  assert.equal(checkBoard(board([[0, 90, 240, 90]], [[120, 90, 40]])), 'shape');
  assert.equal(checkBoard(board([[0, 90, 240, 90]], [[30, 90, 50]])), 'shape');
  assert.equal(checkBoard(board([[0, 90.5, 240, 90]])), 'shape');
  assert.equal(checkBoard(board(Array.from({ length: MAX_LINES + 1 }, (_, k) => [10 + 10 * k, 0, 10 + 10 * k, 180]))), 'shape');
  assert.equal(checkBoard({ ...board([[0, 90, 240, 90], [120, 0, 120, 90]]), fresh: 1 }), 'shape');
  assert.equal(checkBoard({ ...board([[0, 90, 240, 90]]), flip: 2 }), 'shape');
  assert.equal(checkBoard(null), 'shape');
});

test('동그라미 둘레의 정수 자리: 반지름 50은 20개, 65는 36개. 다른 방법으로 찾은 것과 같다', () => {
  assert.equal(ringOffsets(50).length, 20);
  assert.equal(ringOffsets(65).length, 36);
  const order = (list) => [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const r of [50, 65]) assert.deepEqual(order(ringOffsets(r).map(([x, y]) => [x + 100, y + 90])), order(bruteRing([100, 90, r])));
});

test('작은 판: 엇갈린 두 선은 조각 넷, 한 점에서만 닿는 두 조각은 이웃이 아니다. 멈춘 선은 조각 셋이 모이고 두 색으로 안 된다', () => {
  const cross = board([[0, 90, 240, 90], [120, 0, 120, 180]]);
  const map = arrange(cross);
  assert.equal(map.pieces.length, 4);
  // 왼쪽 위 0, 오른쪽 위 1, 왼쪽 아래 2, 오른쪽 아래 3. 대각선끼리(0과 3, 1과 2)는 한 점에서만 닿는다
  assert.deepEqual(map.pairs, [[0, 1], [0, 2], [1, 3], [2, 3]]);
  assert.equal(map.corner, 0);
  assert.deepEqual(map.meets.map((item) => item.count), [4]);
  assert.deepEqual(solve(cross).colours, [0, 1, 1, 0]);
  const tee = board([[0, 100, 240, 100], [120, 0, 120, 100]]);
  assert.equal(arrange(tee).pieces.length, 3);
  assert.deepEqual(arrange(tee).pairs, [[0, 1], [0, 2], [1, 2]]);
  assert.deepEqual(arrange(tee).meets.map((item) => item.count), [3]);
  assert.deepEqual(solve(tee), { possible: false, colours: null, odd: [0], pieces: 3 });
  // 세 직선이 한 점에서 만나면 조각 여섯이 모인다(정확히 한 점으로 센다)
  const six = board([[0, 90, 240, 90], [120, 0, 120, 180], [30, 0, 210, 180]]);
  assert.deepEqual(arrange(six).meets.map((item) => item.count), [6]);
  assert.equal(arrange(six).pieces.length, 6);
  // 멈춘 선 둘이 직선 위 한 점에서 함께 멈추면 조각 넷이 모이고 두 색으로 된다
  const vee = board([[0, 90, 240, 90], [60, 0, 120, 90], [180, 0, 120, 90]]);
  assert.deepEqual(arrange(vee).meets.map((item) => item.count), [4]);
  assert.equal(solve(vee).possible, true);
  // 가운데 네모: 구석에는 조각 둘, 직선이 지나는 곳에는 넷
  const square = board([[0, 90, 240, 90], [80, 60, 140, 60], [140, 60, 140, 120], [140, 120, 80, 120], [80, 120, 80, 60]]);
  assert.deepEqual(arrange(square).meets.map((item) => item.count).sort(), [2, 2, 2, 2, 4, 4]);
  assert.equal(solve(square).possible, true);
});

test('끝에서 끝까지 그은 직선만 있는 판은 늘 두 색으로 된다(아무 직선 1~9개, 400가지). 건넌 선의 수의 홀짝으로 칠해도 된다', () => {
  const rng = createRng(20261202);
  for (let k = 0; k < 400; k++) {
    const b = randomBoard(rng, randInt(rng, 1, 9));
    const found = solve(b);
    assert.ok(found.possible, JSON.stringify(b.lines));
    assert.ok(isDone(b, found.colours));
    assert.ok(arrange(b).meets.every((item) => item.count % 2 === 0));
    assert.ok(isDone(b, crossCounts(b).map((value) => value % 2)), JSON.stringify(b.lines));
    // 다른 방법: 이웃 목록에서 두 색을 빠짐없이 찾으면 꼭 두 가지(서로 뒤집은 것)다
    const { pieces, pairs } = arrange(b);
    assert.equal(bruteColourings(pieces.length, pairs).length, 2);
  }
});

test('직선에 동그라미를 더해도 두 색으로 된다(200가지)', () => {
  const rng = createRng(77);
  for (let k = 0; k < 200; k++) {
    const b = randomBoard(rng, randInt(rng, 1, 5), randInt(rng, 1, 2));
    assert.ok(solve(b).possible, JSON.stringify(b));
    assert.ok(isDone(b, crossCounts(b).map((value) => value % 2)), JSON.stringify(b));
  }
});

test('멈춘 선이 있는 판: 만나는 점마다 조각이 짝수 개 모일 때만 두 색으로 된다. 조각 수는 소수 셈으로 센 것과 같다(300가지)', () => {
  const rng = createRng(5);
  let yes = 0;
  let no = 0;
  for (let k = 0; k < 300; k++) {
    const b = randomBoard(rng, randInt(rng, 1, 4));
    // 직선 위의 정수 자리에서 멈추는 선을 하나나 둘 더한다(같은 점이면 조각 넷)
    const extra = [];
    const twice = randInt(rng, 0, 2) === 0;
    const host = b.lines[randInt(rng, 0, b.lines.length - 1)];
    const [x1, y1, x2, y2] = host;
    const g = (function gcd(a, c) {
      return c === 0 ? Math.abs(a) : gcd(c, a % c);
    })(x2 - x1, y2 - y1);
    if (g < 2) continue;
    const step = randInt(rng, 1, g - 1);
    const p = [x1 + ((x2 - x1) / g) * step, y1 + ((y2 - y1) / g) * step];
    for (let n = 0; n < (twice ? 2 : 1); n++) extra.push([...edgePoint(rng), ...p]);
    const c = board([...b.lines, ...extra]);
    if (checkBoard(c) !== null) continue;
    const found = solve(c);
    const map = arrange(c);
    const even = map.meets.every((item) => item.count % 2 === 0);
    assert.equal(found.possible, even, JSON.stringify(c.lines));
    assert.equal(found.odd.length > 0, !even);
    assert.equal(bruteColourings(map.pieces.length, map.pairs).length > 0, found.possible);
    const brute = bruteMeets(c)
      .filter((item) => item.curves >= 2)
      .map((item) => item.arms)
      .sort((a, b2) => a - b2);
    assert.deepEqual(map.meets.map((item) => item.count).sort((a, b2) => a - b2), brute, JSON.stringify(c.lines));
    if (found.possible) yes += 1;
    else no += 1;
  }
  assert.ok(yes > 20 && no > 50, `${yes} ${no}`);
});

test('모눈 칠하기로 찾은 조각과 이웃이 풀이 프로그램의 것과 같다(직선, 동그라미, 멈춘 선, 가운데 네모)', () => {
  const boards = [
    board([[0, 60, 240, 120], [100, 0, 140, 180]]),
    board([[0, 100, 240, 100], [120, 0, 120, 100]]),
    board([[0, 60, 240, 120], [100, 0, 140, 180]], [[120, 90, 65]]),
    board([[0, 120, 240, 60], [90, 60, 150, 60], [150, 60, 150, 120], [150, 120, 90, 120], [90, 120, 90, 60]]),
    board([[0, 40, 240, 100], [0, 150, 240, 120], [60, 0, 100, 180], [160, 0, 200, 180]], [[150, 80, 50]]),
  ];
  boards.forEach((b, at) => {
    const { raster } = sameAsRaster(b, `${at}번`);
    assert.equal(bruteColourings(raster.count, raster.pairs, 1).length > 0, solve(b).possible, `${at}번`);
  });
});

test('칠하기: 누를 때마다 첫째 색, 둘째 색, 첫째 색… 이웃끼리 같은 색인 토막과 다 칠했는지', () => {
  assert.equal(nextColour(NONE), 0);
  assert.equal(nextColour(0), 1);
  assert.equal(nextColour(1), 0);
  const cross = board([[0, 90, 240, 90], [120, 0, 120, 180]]);
  assert.deepEqual(paintAfter([NONE, NONE, NONE, NONE], [0, 3, 1, 1, 2]), [0, 1, 0, 0]);
  assert.deepEqual(paintAfter([NONE, NONE, NONE, NONE], [0, 3, 3, 3, 1, 1, 2, 2]), [0, 1, 1, 0]);
  assert.ok(isDone(cross, [0, 1, 1, 0]));
  assert.ok(!isDone(cross, [0, 1, 1, NONE]));
  // 한 점에서만 닿는 두 조각(0과 3)은 같은 색이어도 겹친 것이 아니다
  assert.equal(clashes(cross, [0, 1, 1, 0]).length, 0);
  assert.deepEqual(clashes(cross, [0, 0, 1, NONE]).map((item) => [item.a, item.b]), [[0, 1]]);
  assert.equal(changedCount([0, 1, 1, 0], [1, 1, 1, 0]), 1);
});

test('선 하나 더: 처음 모습은 옛 판을 두 색으로 칠한 것이고, 가장 적게 바꾸는 수는 새 선 양쪽의 조각 수 가운데 작은 것이다(빠짐없는 찾기로 확인)', () => {
  const rng = createRng(31);
  for (let k = 0; k < 150; k++) {
    const old = randomBoard(rng, randInt(rng, 1, 5));
    const b = { ...old, lines: [...old.lines, anyLine(rng)], fresh: old.lines.length, flip: randInt(rng, 0, 1) };
    if (checkBoard(b) !== null) continue;
    const info = freshInfo(b);
    const map = arrange(b);
    // 처음 모습: 새 선을 사이에 둔 두 조각은 같은 색, 옛 선을 사이에 둔 두 조각은 다른 색
    for (const border of map.borders) {
      if (border.curve === 1 + b.fresh) assert.equal(info.start[border.a], info.start[border.b]);
      else assert.notEqual(info.start[border.a], info.start[border.b]);
    }
    assert.equal(info.start[map.corner], b.flip);
    // 빠짐없는 찾기: 다 칠한 모습은 두 가지뿐이고, 그 가운데 처음과 가장 적게 다른 것
    const all = bruteColourings(map.pieces.length, map.pairs);
    assert.equal(all.length, 2);
    const fewest = Math.min(...all.map((colours) => changedCount(info.start, colours)));
    assert.equal(info.fewest, fewest);
    assert.equal(info.fewest, Math.min(...info.counts));
    assert.equal(info.counts[0] + info.counts[1], map.pieces.length);
    // 가장 적게 바꾼 모습은 한쪽을 통째로 뒤집은 것이다
    const flipped = info.best.map((colour, at) => colour !== info.start[at]);
    const side = info.sides[flipped.indexOf(true)];
    assert.ok(info.sides.every((value, at) => flipped[at] === (value === side)));
  }
});

test('직접 만들기의 점과 선 긋기: 가장자리의 점, 선 위의 점, 그을 수 없는 까닭', () => {
  const dots = edgeDots();
  assert.equal(dots.length, 2 * (SHEET_W / 30 - 1) + 2 * (SHEET_H / 30 - 1));
  assert.ok(dots.every(([x, y]) => (x === 0 || y === 0 || x === SHEET_W || y === SHEET_H) && !((x === 0 || x === SHEET_W) && (y === 0 || y === SHEET_H))));
  const one = addLine(board([]), [0, 90], [240, 90]);
  assert.equal(one.why, null);
  assert.deepEqual(lineDots(one.board), [[30, 90], [60, 90], [90, 90], [120, 90], [150, 90], [180, 90], [210, 90]]);
  assert.equal(addLine(one.board, [120, 0], [120, 90]).why, null);
  assert.equal(addLine(one.board, [30, 0], [90, 0]).why, 'edge');
  assert.equal(addLine(one.board, [30, 90], [90, 90]).why, 'overlap');
  assert.equal(addLine(one.board, [30, 0], [30, 0]).why, 'same');
  // 끝이 다른 선 위에 없으면 그을 수 없다(점은 가장자리나 선 위에만 있지만, 판이 고쳐지는 사이를 막는다)
  assert.equal(addLine(one.board, [30, 0], [60, 60]).why, 'shape');
});

test('왼쪽 위 구석 조각은 늘 하나이고, 두 색으로 칠한 모습은 그 조각이 첫째 색이다', () => {
  const rng = createRng(9);
  for (let k = 0; k < 50; k++) {
    const b = randomBoard(rng, randInt(rng, 1, 6));
    const map = arrange(b);
    assert.equal(map.pieces.filter((piece) => piece.corner).length, 1);
    assert.equal(twoColouring(b)[map.corner], 0);
    assert.equal(twoColouring(b, 1)[map.corner], 1);
    assert.equal(crossCounts(b)[map.corner], 0);
  }
});
