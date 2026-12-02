// 몇 줄에 몇 개씩의 밭과 풀이 프로그램 점검.
// 곧은 줄, 세는 줄과 세지 않는 줄, 두 점을 지나는 줄, 가장 많은 줄의 수를 다른 방법(tests/helpers/brute-orchard.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkBoard, countRows, isPlainSlope, lineThrough, linesOf, needsSlant, plainMax, rowsAt, rowsOf, solve, validTrees } from '../src/core/orchard.js';
import { createRng, randInt } from '../src/core/rng.js';
import { bruteLines, bruteMax, bruteRows, cappedMax, collinear, plainGroup } from './helpers/brute-orchard.js';

const field = (w, h, trees, per = 3) => ({ w, h, trees, per });
const keys = (groups) => groups.map((group) => group.join(',')).sort();

test('밭의 규격: 크기(3~5), 한 줄에 설 나무 수(3~5, 밭의 긴 변까지), 나무 수(한 줄의 수부터 점의 수까지)', () => {
  assert.equal(checkBoard(field(3, 3, 4)), null);
  assert.equal(checkBoard(field(5, 5, 25, 5)), null);
  assert.equal(checkBoard(field(5, 3, 9, 5)), null);
  assert.notEqual(checkBoard(field(2, 3, 3)), null);
  assert.notEqual(checkBoard(field(6, 5, 9)), null);
  assert.notEqual(checkBoard(field(3, 3, 4, 4)), null);
  assert.notEqual(checkBoard(field(4, 4, 3, 4)), null);
  assert.notEqual(checkBoard(field(3, 3, 10)), null);
  assert.notEqual(checkBoard(field(3, 3, 5, 2)), null);
  assert.notEqual(checkBoard({ w: 3, h: 3, trees: 4 }), null);
  assert.ok(validTrees(field(3, 3, 4), [0, 4, 8]));
  assert.equal(validTrees(field(3, 3, 4), [4, 0]), false);
  assert.equal(validTrees(field(3, 3, 2), [0, 1, 2]), false);
  assert.equal(validTrees(field(3, 3, 4), [0, 9]), false);
});

test('곧은 줄: 점 세 개 이상을 지나는 줄이 세 점씩 견주어 모은 것과 같다. 줄마다 점이 한 곧은 줄 위에 있고, 두 점은 꼭 한 줄에 함께 있다', () => {
  for (let w = 3; w <= 5; w++) {
    for (let h = 3; h <= 5; h++) {
      const lines = linesOf(w, h);
      assert.deepEqual(keys(lines.filter((line) => line.points.length >= 3).map((line) => line.points)), keys(bruteLines(w, h).filter((group) => group.length >= 3)), `${w}×${h}`);
      const pairs = new Map();
      for (const line of lines) {
        for (const c of line.points) assert.ok(collinear(w, line.points[0], line.points[1], c));
        assert.equal(isPlainSlope(line), plainGroup(w, line.points));
        for (const a of line.points) for (const b of line.points) if (a < b) pairs.set(`${a},${b}`, (pairs.get(`${a},${b}`) ?? 0) + 1);
      }
      assert.equal(pairs.size, (w * h * (w * h - 1)) / 2);
      assert.ok([...pairs.values()].every((value) => value === 1));
    }
  }
  // 5×5 밭에서 점 세 개 이상을 지나는 줄은 32개, 네 개 이상은 16개다
  assert.equal(linesOf(5, 5).filter((line) => line.points.length >= 3).length, 32);
  assert.equal(linesOf(5, 5).filter((line) => line.points.length >= 4).length, 16);
});

test('두 점을 지나는 줄: 두 점과 한 곧은 줄 위의 밭의 점 모두다. 4×4 밭에서 점을 건너뛰는 줄은 점을 둘까지만 지난다', () => {
  for (const [w, h] of [[3, 3], [4, 4], [5, 3], [5, 5]]) {
    for (let a = 0; a < w * h; a++) {
      assert.equal(lineThrough(w, h, a, a), null);
      for (let b = 0; b < w * h; b++) {
        if (a === b) continue;
        const want = [];
        for (let c = 0; c < w * h; c++) if (c === a || c === b || collinear(w, a, b, c)) want.push(c);
        assert.deepEqual(lineThrough(w, h, a, b).points, want);
      }
    }
  }
  for (const line of linesOf(4, 4)) if (!isPlainSlope(line)) assert.equal(line.points.length, 2);
  assert.ok(linesOf(5, 3).some((line) => !isPlainSlope(line) && line.points.length === 3));
});

test('세는 줄과 세지 않는 줄: 아무렇게나 심은 밭 400가지에서 나무 둘마다 한 줄의 나무를 모은 것과 같다. 나무마다 지나는 줄의 수를 더하면 줄의 수 × 한 줄의 나무 수다', () => {
  const rng = createRng(20261202);
  for (let round = 0; round < 400; round++) {
    const w = randInt(rng, 3, 5);
    const h = randInt(rng, 3, 5);
    const per = randInt(rng, 3, Math.max(w, h));
    const count = randInt(rng, 0, w * h);
    const here = new Set();
    while (here.size < count) here.add(randInt(rng, 0, w * h - 1));
    const planted = [...here].sort((a, b) => a - b);
    const board = field(w, h, Math.max(per, count), per);
    const rows = rowsOf(board, planted);
    const brute = bruteRows(board, planted);
    assert.deepEqual(keys(rows.counted.map((line) => line.on)), keys(brute.counted), JSON.stringify({ board, planted }));
    assert.deepEqual(keys(rows.over.map((line) => line.on)), keys(brute.over), JSON.stringify({ board, planted }));
    assert.equal(countRows(board, planted), brute.counted.length);
    assert.equal(rowsAt(board, planted).reduce((sum, value) => sum + value, 0), brute.counted.length * per);
  }
});

test('가장 많은 줄: 3×3, 3×4, 4×3 밭(모든 나무 수)과 4×4, 5×3 밭(몇 가지)에서 모든 경우를 해 본 것과 같고, 풀이의 한 가지가 그 줄의 수를 만든다', () => {
  const boards = [];
  for (const [w, h] of [[3, 3], [3, 4], [4, 3]]) for (let trees = 3; trees <= w * h; trees++) boards.push(field(w, h, trees));
  for (const trees of [4, 7, 12, 13]) boards.push(field(4, 4, trees), field(4, 4, trees + 1, 4));
  for (const trees of [8, 9, 11, 12]) boards.push(field(5, 3, trees));
  for (const board of boards) {
    const found = solve(board);
    assert.equal(found.max, bruteMax(board), JSON.stringify(board));
    assert.equal(found.planted.length, board.trees);
    assert.equal(bruteRows(board, found.planted).counted.length, found.max);
  }
  // 3×3 밭: 나무 3~9그루로 1, 1, 2, 3, 5, 6, 8줄
  assert.deepEqual([3, 4, 5, 6, 7, 8, 9].map((trees) => solve(field(3, 3, trees)).max), [1, 1, 2, 3, 5, 6, 8]);
});

test('점을 건너뛰는 줄: 5×3 밭의 9그루는 10줄이고, 가로, 세로, 45도 줄만으로는 8줄이다. 4×4 밭에는 그런 밭이 없다', () => {
  const nine = field(5, 3, 9);
  assert.equal(solve(nine).max, 10);
  assert.equal(plainMax(nine), 8);
  assert.equal(cappedMax(nine, { plain: true }), 8);
  assert.ok(needsSlant(nine));
  for (let trees = 3; trees <= 16; trees++) assert.equal(needsSlant(field(4, 4, trees)), false);
  // 9그루 10줄 그림: 가로 셋, 세로 하나, 45도 넷, 점을 건너뛰는 줄 둘
  const planted = [0, 2, 4, 6, 7, 8, 10, 12, 14];
  const { counted } = rowsOf(nine, planted);
  assert.equal(counted.length, 10);
  assert.equal(counted.filter((line) => !isPlainSlope(line)).length, 2);
});
