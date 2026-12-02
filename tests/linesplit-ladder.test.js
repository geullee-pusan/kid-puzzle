// 직선으로 가르기 사다리 점검: 단계마다의 판이 조건에 맞는지, 첫 판, 더 작은 판, 직접 만든 판.
// 가장 적은 직선의 수는 다른 방법(tests/helpers/brute-linesplit.js)으로 다시 구하고, 알려 준 직선은 판을 분수로 잘라 따진다.
// 정해 둔 판은 모두 가장 적은 수가 아래 끝(조각 수, 한 줄, 동그라미)과 같다. 그래서 표시가 아닌 어디에 직선을 그어도 이보다 적게는 안 된다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardsOfRung, generateBoard, madeBoard, nextSeed, rungOf, smallBoards, solveOnce, tight } from '../src/core/linesplit-ladder.js';
import { boardKey, checkBoard, linesOk, lowerBound, piecesBound, sameBoard } from '../src/core/linesplit.js';
import { SMALLER } from '../src/core/smaller.js';
import { axisOnly, bruteMin, collinear, convexCorners, splitByRegions } from './helpers/brute-linesplit.js';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);
const seen = new Map();
/** 다른 방법으로 구한 가장 적은 수(같은 판은 한 번만) */
const other = (board) => {
  const key = boardKey(board);
  if (!seen.has(key)) seen.set(key, bruteMin(board.dots).best);
  return seen.get(key);
};
const rungBoards = (mode) => boardsOfRung(LADDER.find((rung) => rung.mode === mode));

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['small', 'line', 'scatter', 'long', 'many', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 점 3개(직선 2개)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { dots: [[1, 1], [6, 2], [3, 6]] });
  assert.equal(solveOnce(first).best, 2);
  assert.equal(other(first), 2);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
});

test('정해 둔 판 모두: 규격에 맞고, 가장 적은 수가 다른 방법과 같고 아래 끝과도 같다. 알려 준 직선은 조각으로 따져도 모든 점을 가른다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    const keys = new Set();
    for (const board of boardsOfRung(rung)) {
      assert.equal(checkBoard(board), null, boardKey(board));
      keys.add(boardKey(board));
      const found = solveOnce(board);
      assert.equal(found.best, other(board), boardKey(board));
      assert.equal(found.best, lowerBound(board).best, boardKey(board));
      assert.ok(tight(board));
      assert.ok(linesOk(board, found.lines));
      assert.ok(splitByRegions(board.dots, found.lines), boardKey(board));
    }
    assert.equal(keys.size, rung.boards.length, rung.mode);
  }
});

test('단계마다: 작은 판은 점 3~4개에 2개, 한 줄은 점 수 − 1, 동그라미는 점 수의 절반을 올림, 흩어진 점은 3개, 긴 줄과 큰 동그라미는 조각 수보다 많이, 점이 많은 판은 4개', () => {
  for (const board of rungBoards('small')) {
    assert.ok([3, 4].includes(board.dots.length));
    assert.equal(other(board), 2);
  }
  const lines = rungBoards('line');
  const rows = lines.filter((board) => collinear(board.dots));
  const rings = lines.filter((board) => !collinear(board.dots));
  assert.deepEqual(rows.map((board) => [board.dots.length, other(board)]), [[3, 2], [4, 3], [4, 3], [4, 3], [5, 4]]);
  assert.deepEqual(rings.map((board) => [board.dots.length, other(board)]), [[4, 2], [5, 3], [6, 3]]);
  for (const board of rings) assert.ok(convexCorners(board.dots));
  for (const board of rungBoards('scatter')) {
    assert.ok(board.dots.length >= 5 && board.dots.length <= 7);
    assert.equal(other(board), 3);
    assert.equal(piecesBound(board.dots.length), 3);
    // 가로세로 직선만으로는 3개로 안 된다
    assert.equal(axisOnly(board.dots, 3), false, boardKey(board));
  }
  for (const board of rungBoards('long')) {
    const bound = lowerBound(board);
    assert.ok(other(board) > piecesBound(board.dots.length), boardKey(board));
    // 까닭이 판에 보인다: 한 줄로 선 점이나 둥글게 놓인 점
    assert.equal(other(board), Math.max(bound.row, bound.ring));
    if (bound.ring > bound.row) assert.ok(convexCorners(bound.ringDots.map((index) => board.dots[index])));
    else assert.ok(collinear(bound.rowDots.map((index) => board.dots[index])));
  }
  assert.deepEqual(rungBoards('long').map((board) => [board.dots.length, other(board)]), [[6, 4], [7, 4], [6, 5], [7, 5], [7, 4], [7, 4], [9, 5], [7, 6]]);
  for (const board of rungBoards('many')) {
    assert.ok(board.dots.length >= 8 && board.dots.length <= 10);
    assert.equal(other(board), 4);
  }
});

test('판 내기: 같은 번호는 늘 같은 판, 다음 번호는 방금 한 판과 다르다. 단계의 판은 모두 나온다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    const keys = new Set();
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      keys.add(boardKey(board));
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      assert.ok(!sameBoard(generateBoard(rung.level, next).board, board));
    }
    assert.equal(keys.size, rung.boards.length, rung.mode);
  }
});

test('더 작은 판: 점 하나를 뺀 판, 가장 적은 수가 아래 끝과 같은 판만 둘까지. 점이 둘뿐이면 없다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of boardsOfRung(rung)) {
      const { yes, no } = smallBoards({ board });
      assert.deepEqual(no, []);
      assert.ok(yes.length >= 1 && yes.length <= 2, boardKey(board));
      for (const small of yes) {
        assert.equal(small.dots.length, board.dots.length - 1);
        assert.ok(small.dots.every(([c, r]) => board.dots.some(([x, y]) => x === c && y === r)));
        assert.ok(tight(small));
      }
      assert.deepEqual(smallBoards({ board }), { yes, no });
    }
  }
  assert.deepEqual(smallBoards({ board: { dots: [[1, 1], [6, 2], [3, 6]] } }).yes, [{ dots: [[1, 1], [6, 2]] }, { dots: [[1, 1], [3, 6]] }]);
  assert.deepEqual(smallBoards({ board: { dots: [[1, 1], [6, 2]] } }).yes, []);
  assert.ok(SMALLER.linesplit({ board: { dots: [[1, 1], [6, 2], [3, 6]] } }, 0));
  assert.equal(SMALLER.linesplit({ board: { dots: [[1, 1], [6, 2]] } }, 0), null);
});

test('직접 만든 판: 규격에 맞으면(점 2~10개) 모두 가를 수 있다', () => {
  assert.deepEqual(madeBoard({ dots: [[1, 1], [2, 2]] }), { dots: [[1, 1], [2, 2]] });
  assert.equal(madeBoard({ dots: [[1, 1]] }), null);
  assert.equal(madeBoard({ dots: [[1, 1], [9, 2]] }), null);
  assert.equal(madeBoard(null), null);
});
