// 서로 다른 직사각형으로 나누기 사다리 점검: 단계마다의 판이 조건에 맞는지, 첫 판, 더 작은 판, 직접 만든 판.
// 가장 많은 조각 수와 가장 작은 차이는 다른 방법(tests/helpers/brute-allrects.js)으로 다시 구한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardsOfRung, generateBoard, madeBoard, nextSeed, playable, rungOf, smallBoards, solveOnce } from '../src/core/allrects-ladder.js';
import { boardKey, checkBoard, sameBoard, smallFirst, valueOf } from '../src/core/allrects.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteDistinct, covers, distinct } from './helpers/brute-allrects.js';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);
const seen = new Map();
/** 다른 방법으로 따진 것(같은 판은 한 번만) */
const other = (board) => {
  const key = `${board.w}x${board.h}|${JSON.stringify(board.fixed)}`;
  if (!seen.has(key)) seen.set(key, bruteDistinct(board.w, board.h, board.fixed));
  return seen.get(key);
};
const bestOf = (board) => (board.goal === 'most' ? other(board).most : other(board).least);

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다. 1~4단계는 가장 많이, 5단계는 크기를 고르게', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['small', 'four', 'big', 'fixed', 'even', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.slice(0, 5).map((rung) => rung.goal), ['most', 'most', 'most', 'most', 'even']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 3×3 판(가장 많이 3개)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { w: 3, h: 3, goal: 'most', fixed: [] });
  assert.equal(solveOnce(first).best, 3);
  assert.equal(other(first).most, 3);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
});

test('정해 둔 판 모두: 규격에 맞고 놀 수 있으며, 가장 좋은 값이 다른 방법과 같고, 알려 준 나누기가 맞다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of boardsOfRung(rung)) {
      assert.equal(checkBoard(board), null, boardKey(board));
      assert.ok(playable(board), boardKey(board));
      const found = solveOnce(board);
      assert.equal(found.best, bestOf(board), boardKey(board));
      const all = [...board.fixed, ...found.pieces];
      assert.ok(covers(board.w, board.h, all) && distinct(all), boardKey(board));
      assert.equal(valueOf(board, found.pieces), found.best);
      // 판은 화면에 다 들어가는 크기다(6×6까지)
      assert.ok(board.w <= 6 && board.h <= 6);
    }
  }
  const values = (mode) => [...new Set(boardsOfRung(LADDER.find((rung) => rung.mode === mode)).map((board) => solveOnce(board).best))].sort((a, b) => a - b);
  assert.deepEqual(values('small'), [3, 4]);
  assert.deepEqual(values('four'), [5]);
  assert.deepEqual(values('big'), [6, 7, 8]);
  assert.deepEqual(values('fixed'), [3, 4, 5, 6, 7]);
  assert.deepEqual(values('even'), [2, 3, 4, 5]);
});

test('1~3단계: 빈 판은 칸이 적은 조각부터 더해 본 수만큼 나뉜다. 4단계: 그 수에 닿는 판 여섯, 닿지 않는 판 둘(4×3 판 귀퉁이의 2×2, 5×4 판을 둘로 가르는 1×4)', () => {
  for (const rung of LADDER.filter((item) => ['small', 'four', 'big'].includes(item.mode))) {
    for (const board of boardsOfRung(rung)) assert.equal(other(board).most, smallFirst(board).fits, boardKey(board));
  }
  const fixed = boardsOfRung(rungOf(4));
  const below = fixed.filter((board) => other(board).most < smallFirst(board).fits);
  assert.equal(fixed.length, 8);
  assert.deepEqual(below.map((board) => [board.w, board.h, board.fixed]), [[4, 3, [[0, 0, 2, 2]]], [5, 4, [[2, 0, 1, 4]]]]);
  assert.deepEqual(below.map((board) => [other(board).most, smallFirst(board).fits]), [[3, 4], [4, 6]]);
  // 5×4 판의 1×4는 판을 2×4 둘로 가른다
  assert.equal(other({ w: 2, h: 4, fixed: [] }).most, 3);
});

test('판 내기: 같은 번호는 늘 같은 판, 다음 번호는 방금 한 판과 다르다. 단계의 판은 모두 나온다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    const keys = new Set();
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      assert.equal(board.goal, rung.goal);
      keys.add(boardKey(board));
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      assert.ok(!sameBoard(generateBoard(rung.level, next).board, board));
    }
    assert.equal(keys.size, boardsOfRung(rung).length, `${rung.mode}`);
  }
});

test('더 작은 판: 가로나 세로를 한 칸 줄이고 할 일은 그대로, 놀 수 있는 판만 둘까지. 더 줄일 수 없으면 없다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of boardsOfRung(rung)) {
      const { yes, no } = smallBoards({ board });
      assert.deepEqual(no, []);
      assert.ok(yes.length <= 2);
      for (const small of yes) {
        assert.ok(small.w * small.h < board.w * board.h);
        assert.equal(small.goal, board.goal);
        assert.ok(playable(small));
        assert.ok(bestOf(small) !== null);
      }
      assert.deepEqual(smallBoards({ board }), { yes, no });
    }
  }
  assert.deepEqual(smallBoards({ board: { w: 3, h: 3, goal: 'most', fixed: [] } }).yes, [{ w: 2, h: 3, goal: 'most', fixed: [] }, { w: 3, h: 2, goal: 'most', fixed: [] }]);
  assert.deepEqual(smallBoards({ board: { w: 2, h: 3, goal: 'most', fixed: [] } }).yes, []);
  assert.ok(SMALLER.allrects({ board: { w: 4, h: 4, goal: 'even', fixed: [] } }, 0));
  assert.equal(SMALLER.allrects({ board: { w: 2, h: 3, goal: 'most', fixed: [] } }, 0), null);
});

test('직접 만든 판: 규격에 맞고 서로 다른 조각 둘 이상으로 나눌 수 있어야 한다(2×2 판은 할 일이 무엇이든 안 된다)', () => {
  assert.deepEqual(madeBoard({ w: 4, h: 4, goal: 'even', fixed: [] }), { w: 4, h: 4, goal: 'even', fixed: [] });
  assert.equal(madeBoard({ w: 2, h: 2, goal: 'most', fixed: [] }), null);
  assert.equal(madeBoard({ w: 2, h: 2, goal: 'even', fixed: [] }), null);
  assert.equal(madeBoard({ w: 9, h: 2, goal: 'most', fixed: [] }), null);
  assert.equal(madeBoard(null), null);
  assert.equal(other({ w: 2, h: 2, fixed: [] }).most, 1);
  assert.equal(other({ w: 2, h: 2, fixed: [] }).least, null);
  for (const [w, h] of [[2, 3], [3, 2], [2, 4]]) assert.ok(madeBoard({ w, h, goal: 'even', fixed: [] }));
});
