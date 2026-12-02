// 서로 다른 직사각형으로 나누기의 판 규격, 조각 다루기, 풀이 프로그램을 확인한다.
// 가장 많은 조각 수와 가장 작은 차이는 풀이 프로그램과 다른 방법(tests/helpers/brute-allrects.js: 세로 줄 먼저, 칸 수로 가지를 치지 않고 모두 센다)으로 다시 구해 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAKE_LIMIT, MAX_SIDE, MIN_SIDE, better, checkBoard, coverOf, emptyCells, evenest, isDone, mostPieces, sameShapes, shapeKey, shapesFor, smallFirst, solve, solveBoard, validPieces, valueOf } from '../src/core/allrects.js';
import { allPartitions, bruteDistinct, covers, distinct } from './helpers/brute-allrects.js';

const plain = (w, h, goal = 'most', fixed = []) => ({ w, h, goal, fixed });
const memo = new Map();
/** 다른 방법으로 따진 것(같은 판은 한 번만) */
function brute(w, h, fixed = []) {
  const key = `${w}x${h}|${JSON.stringify(fixed)}`;
  if (!memo.has(key)) memo.set(key, bruteDistinct(w, h, fixed));
  return memo.get(key);
}

test('판의 규격: 크기는 가로세로 2~8칸, 할 일은 둘, 놓인 조각은 판 안에서 겹치지 않고 서로 다르다', () => {
  assert.deepEqual([MIN_SIDE, MAX_SIDE], [2, 8]);
  assert.equal(checkBoard(plain(4, 4)), null);
  assert.equal(checkBoard(plain(1, 4)), 'size');
  assert.equal(checkBoard(plain(9, 4)), 'size');
  assert.equal(checkBoard({ ...plain(4, 4), goal: 'least' }), 'goal');
  assert.equal(checkBoard(plain(4, 4, 'most', [[3, 3, 2, 1]])), 'outside');
  assert.equal(checkBoard(plain(4, 4, 'most', [[0, 0, 2, 2], [1, 1, 1, 1]])), 'overlap');
  assert.equal(checkBoard(plain(4, 4, 'most', [[0, 0, 1, 2], [2, 0, 2, 1]])), 'same');
  assert.equal(checkBoard(plain(2, 2, 'most', [[0, 0, 2, 2]])), 'full');
  assert.equal(checkBoard(plain(4, 4, 'most', [[0, 0, 1, 2], [2, 0, 1, 3]])), null);
});

test('모양: 돌려서 같아지는 조각은 같은 모양이다. 판에 들어가는 모양은 칸이 적은 것부터 늘어놓는다', () => {
  assert.equal(shapeKey([0, 0, 2, 1]), '1×2');
  assert.equal(shapeKey([3, 1, 1, 2]), '1×2');
  assert.deepEqual(shapesFor(4, 4).map((shape) => shape.join('×')), ['1×1', '1×2', '1×3', '1×4', '2×2', '2×3', '2×4', '3×3', '3×4', '4×4']);
  // 3×5 판에는 1×5가 들어가고 4×4는 들어가지 않는다(돌린 판도 같다)
  for (const [w, h] of [[3, 5], [5, 3]]) {
    const keys = shapesFor(w, h).map((shape) => shape.join('×'));
    assert.ok(keys.includes('1×5') && keys.includes('3×5') && !keys.includes('4×4'));
  }
});

test('조각 다루기: 덮인 칸, 겹침, 같은 모양, 빈칸, 다 나눈 판과 그 값', () => {
  const board = plain(3, 3);
  assert.deepEqual(coverOf(board, [[0, 0, 1, 1], [1, 0, 2, 1]]).slice(0, 3), [0, 1, 1]);
  assert.equal(coverOf(board, [[0, 0, 2, 2], [1, 1, 2, 2]]), null);
  assert.equal(validPieces(board, [[2, 2, 2, 1]]), false);
  const twins = [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 1, 1], [0, 1, 3, 2]];
  assert.deepEqual(sameShapes(board, twins), [0, 1, 2]);
  assert.equal(emptyCells(board, [[0, 0, 1, 1]]), 8);
  assert.equal(isDone(board, twins), false);
  const three = [[0, 0, 1, 1], [1, 0, 2, 1], [0, 1, 3, 2]];
  assert.equal(isDone(board, three), true);
  assert.equal(valueOf(board, three), 3);
  assert.equal(valueOf({ ...board, goal: 'even' }, three), 5);
  // 크기를 고르게 하는 판은 조각이 둘 이상이어야 한다(판 하나짜리는 다 나눈 것이 아니다)
  assert.equal(isDone({ ...board, goal: 'even' }, [[0, 0, 3, 3]]), false);
  assert.equal(isDone(board, [[0, 0, 3, 3]]), true);
  // 놓인 조각도 조각으로 센다
  const fixed = plain(3, 3, 'most', [[0, 1, 3, 2]]);
  assert.equal(isDone(fixed, [[0, 0, 1, 1], [1, 0, 2, 1]]), true);
  assert.equal(valueOf(fixed, [[0, 0, 1, 1], [1, 0, 2, 1]]), 3);
  assert.ok(better('most', 4, 3) && !better('most', 3, 3) && better('even', 2, 3) && better('most', 1, null));
});

test('작은 조각부터 늘어놓기: 칸이 적은 것부터 더해 판의 칸 수를 넘는 첫 모양까지 적는다. 놓인 조각은 먼저 쓴 것으로 센다', () => {
  const { rows, fits } = smallFirst(plain(4, 4));
  assert.deepEqual(rows.map((row) => [row.shape.join('×'), row.total, row.over]), [['1×1', 1, false], ['1×2', 3, false], ['1×3', 6, false], ['1×4', 10, false], ['2×2', 14, false], ['2×3', 20, true]]);
  assert.equal(fits, 5);
  const withFixed = smallFirst(plain(4, 3, 'most', [[0, 0, 2, 2]]));
  assert.deepEqual(withFixed.rows.map((row) => [row.shape.join('×'), row.total, row.fixed]), [['2×2', null, true], ['1×1', 5, false], ['1×2', 7, false], ['1×3', 10, false], ['1×4', 14, false]]);
  assert.deepEqual(withFixed.rows.map((row) => row.over), [false, false, false, false, true]);
  assert.equal(withFixed.fits, 4);
});

test('다른 방법이 직사각형 나누기를 빠짐없이 센다(같은 모양을 써도 되는 나누기의 수: 2×2는 8, 3×3은 322, 3×4는 3164)', () => {
  assert.deepEqual([allPartitions(2, 2), allPartitions(3, 3), allPartitions(3, 4), allPartitions(4, 3)], [8, 322, 3164, 3164]);
});

test('가장 많이와 가장 고르게: 가로세로 2~5칸 판과 6×4, 6×5, 6×6 판이 다른 방법으로 따진 것과 같다. 그렇게 나눈 한 가지도 맞다', () => {
  const sizes = [];
  for (let w = 2; w <= 5; w++) for (let h = 2; h <= 5; h++) sizes.push([w, h]);
  sizes.push([6, 4], [4, 6], [6, 5], [6, 6]);
  for (const [w, h] of sizes) {
    const other = brute(w, h);
    const most = mostPieces(plain(w, h));
    assert.equal(most.most, other.most, `${w}×${h}`);
    assert.ok(covers(w, h, most.pieces) && distinct(most.pieces) && most.pieces.length === most.most, `${w}×${h}`);
    const even = evenest(plain(w, h, 'even'));
    assert.equal(even.least, other.least, `${w}×${h}`);
    if (other.least === null) assert.equal(even.possible, false);
    else {
      assert.ok(covers(w, h, even.pieces) && distinct(even.pieces) && even.pieces.length >= 2, `${w}×${h}`);
      assert.equal(valueOf(plain(w, h, 'even'), even.pieces), even.least);
    }
  }
});

test('풀이 프로그램이 알려 준 것: 빈 판은 2×2 말고는 칸이 적은 조각부터 더해 본 수만큼 나뉜다(2×2는 나눌 수 없다)', () => {
  // 다른 방법으로: 6×6까지
  for (let w = 2; w <= 6; w++) {
    for (let h = 2; h <= 6; h++) {
      if (w * h > 30 && !(w === 6 && h === 6)) continue;
      const fits = smallFirst(plain(w, h)).fits;
      assert.equal(brute(w, h).most, w === 2 && h === 2 ? 1 : fits, `${w}×${h}`);
    }
  }
  // 풀이 프로그램으로: 8×8까지
  for (let w = 2; w <= 8; w++) for (let h = 2; h <= 8; h++) assert.equal(solve(plain(w, h)).best, w === 2 && h === 2 ? 1 : smallFirst(plain(w, h)).fits, `${w}×${h}`);
  assert.deepEqual([4, 5, 6, 7, 8].map((n) => solve(plain(n, n)).best), [5, 7, 8, 10, 12]);
  // 2×2 판은 서로 다른 조각 둘 이상으로 나눌 수 없다
  assert.equal(brute(2, 2).least, null);
  assert.equal(solve(plain(2, 2, 'even')).possible, false);
});

test('가장 고르게(몬드리안): 3×3에서 8×8까지 2, 4, 4, 5, 5, 6칸. 7×7과 8×8은 한 칸 작은 차이의 칸 수 범위마다 다른 방법으로 덮을 수 없음을 본다', () => {
  assert.deepEqual([3, 4, 5, 6, 7, 8].map((n) => solve(plain(n, n, 'even')).best), [2, 4, 4, 5, 5, 6]);
  for (const n of [3, 4, 5, 6]) assert.equal(brute(n, n).least, solve(plain(n, n, 'even')).best);
  for (const n of [7, 8]) {
    const { best, pieces } = solve(plain(n, n, 'even'));
    assert.ok(covers(n, n, pieces) && distinct(pieces) && valueOf(plain(n, n, 'even'), pieces) === best);
    // 차이가 best − 1 이하이려면 모든 조각의 칸 수가 lo부터 lo + best − 1 사이에 든다. 그런 모양의 칸 수를 다 더해도 판보다 적으면 덮을 수 없고, 아니면 모두 찾아본다
    for (let lo = 1; lo <= n * n; lo++) {
      const allowed = (pw, ph) => pw * ph >= lo && pw * ph <= lo + best - 1 && !(pw === n && ph === n);
      let sum = 0;
      for (let a = 1; a <= n; a++) for (let b = a; b <= n; b++) if (allowed(a, b)) sum += a * b;
      if (sum < n * n) continue;
      assert.equal(bruteDistinct(n, n, [], { allowed, first: true }).count, 0, `${n}×${n} lo ${lo}`);
    }
  }
});

test('놓인 조각이 하나 있는 판: 4×3, 4×4 판의 모든 자리와 모양에서 다른 방법과 같다. 나눌 수 없는 판도 맞힌다', () => {
  let impossible = 0;
  for (const [w, h] of [[4, 3], [4, 4]]) {
    for (let pw = 1; pw <= w; pw++) {
      for (let ph = 1; ph <= h; ph++) {
        for (let x = 0; x + pw <= w; x++) {
          for (let y = 0; y + ph <= h; y++) {
            const fixed = [[x, y, pw, ph]];
            if (checkBoard(plain(w, h, 'most', fixed)) !== null) continue;
            const other = brute(w, h, fixed);
            const most = mostPieces(plain(w, h, 'most', fixed));
            assert.equal(most.possible, other.count > 0, JSON.stringify(fixed));
            if (other.count === 0) {
              impossible += 1;
              continue;
            }
            assert.equal(most.most, other.most, JSON.stringify(fixed));
            assert.ok(covers(w, h, [...fixed, ...most.pieces]) && distinct([...fixed, ...most.pieces]));
            assert.equal(evenest(plain(w, h, 'even', fixed)).least, other.least, JSON.stringify(fixed));
          }
        }
      }
    }
  }
  // 4×4 판 가운데의 2×2처럼 둘레가 한 칸 너비라 나눌 수 없는 판이 있다
  assert.equal(mostPieces(plain(4, 4, 'most', [[1, 1, 2, 2]])).possible, false);
  assert.ok(impossible > 1);
});

test('직접 만들기의 위 끝: 갈래를 limit보다 많이 보면 멈추고 그렇다고 알린다. 가장 큰 8×8 판도 위 끝 안에서 끝난다', () => {
  assert.equal(solveBoard(plain(6, 6, 'even'), { limit: 10 }).done, false);
  assert.equal(solveBoard(plain(6, 6, 'most'), { limit: 10 }).done, false);
  for (const goal of ['most', 'even']) {
    const found = solveBoard(plain(8, 8, goal), { limit: MAKE_LIMIT });
    assert.equal(found.done, true, goal);
    assert.ok(found.tried < MAKE_LIMIT / 2, `${goal} ${found.tried}`);
  }
});
