// 판 속 정사각형 세기의 사다리: 단계마다 나오는 판, 판 번호, 더 작은 판. 판의 수는 네 점의 모든 묶음으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, smallBoards, solveOnce } from '../src/core/squares-ladder.js';
import { checkBoard, makeBoard, playable, sameBoard, solve } from '../src/core/squares.js';
import { smallerSquares } from '../src/core/smaller.js';
import { bruteSquares } from './helpers/brute-squares.js';

const SEEDS = Array.from({ length: 12 }, (_, index) => index + 1);

test('사다리: 다섯 단계와 직접 만들기. 단계마다 표시와 판의 종류가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => [rung.level, rung.tag, rung.mode]), [
    [1, 'basic', 'find'],
    [2, 'basic', 'guess'],
    [3, 'applied', 'lock'],
    [4, 'applied', 'rect'],
    [5, 'challenge', 'tilt'],
    [6, 'challenge', 'make'],
  ]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(MAKE_LEVEL, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('단계마다의 판과 정사각형 수(네 점의 모든 묶음으로 다시 센다). 짐작하는 판과 자물쇠 판이 정해져 있다', () => {
  const totals = {};
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const seen = new Map();
    for (const seed of SEEDS) {
      const { board, seed: same } = generateBoard(rung.level, seed);
      assert.equal(same, seed);
      assert.equal(checkBoard(board), null);
      assert.equal(playable(board), true);
      assert.equal(board.guess, rung.mode === 'guess' || rung.mode === 'tilt', `${rung.level}단계`);
      assert.equal(board.lock, rung.mode === 'lock', `${rung.level}단계`);
      assert.deepEqual(board.holes, []);
      // 같은 번호는 늘 같은 판
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      seen.set(JSON.stringify(board), board);
    }
    totals[rung.mode] = [...seen.values()].map((board) => {
      const total = solveOnce(board).total;
      if (board.w * board.h <= 25) assert.equal(bruteSquares(board).total, total);
      return total;
    });
  }
  assert.deepEqual(totals, { find: [5, 14], guess: [30], lock: [55, 91], rect: [8, 20, 14, 26], tilt: [6, 20] });
  // 직사각형 판은 가로가 세로보다 길다(판이 옆으로 넓게 놓인다)
  for (const seed of SEEDS) {
    const { board } = generateBoard(4, seed);
    assert.ok(board.w > board.h);
  }
  // 점 판에서 반듯한 것만 세면 금 판의 1단계 수와 같다(5, 14). 비스듬한 것이 1개, 6개 더 있다
  assert.deepEqual([1, 2].map((seed) => solve(generateBoard(5, seed).board)).map((item) => [item.upright, item.tilted]), [[5, 1], [14, 6]]);
  // 수준 맞추기의 작은 판은 1단계의 2×2 판
  assert.deepEqual(generateBoard(1, 9, { small: true }), { level: 1, seed: 9, small: true, board: makeBoard('grid', 2, 2) });
  assert.equal(generateBoard(3, 1, { small: true }).small, false);
});

test('다음 판 번호: 방금 한 판과 같은 판은 건너뛴다(판이 한 가지뿐인 단계는 다음 번호)', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS) {
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      if (rung.boards.length > 1) assert.equal(sameBoard(generateBoard(rung.level, next).board, generateBoard(rung.level, seed).board), false);
      else assert.equal(next, seed + 1);
    }
  }
});

test('더 작은 판: 같은 종류의 짐작도 자물쇠도 없는 판이고 정사각형이 원래 판보다 적다. 사다리의 모든 판에 있고, 같은 판에는 늘 같은 판이 나온다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of [1, 2, 3, 4]) {
      const { board } = generateBoard(rung.level, seed);
      const list = smallBoards(board);
      assert.ok(list.length > 0, `${rung.level}단계 ${seed}번`);
      for (const small of list) {
        assert.equal(checkBoard(small), null);
        assert.equal(small.kind, board.kind);
        assert.equal(small.guess || small.lock, false);
        assert.ok(small.w <= board.w && small.h <= board.h && small.w * small.h < board.w * board.h);
        assert.ok(solveOnce(small).total > 0 && solveOnce(small).total < solveOnce(board).total);
      }
      for (const turn of [0, 1, 2]) {
        const made = smallerSquares({ mode: rung.mode, board }, turn);
        assert.deepEqual(made, { board: list[turn % list.length] });
        assert.deepEqual(smallerSquares({ mode: rung.mode, board }, turn), made);
      }
    }
  }
  // 정사각형 판은 한 칸, 두 칸 작은 정사각형 판, 직사각형 판은 한쪽을 한 칸 줄인 판
  assert.deepEqual(smallBoards(makeBoard('grid', 6, 6, { lock: true })).map((item) => [item.w, item.h]), [[5, 5], [4, 4]]);
  assert.deepEqual(smallBoards(makeBoard('grid', 5, 3)).map((item) => [item.w, item.h]), [[4, 3], [5, 2]]);
  // 빠진 칸은 남는 자리에 그대로 있다
  assert.deepEqual(smallBoards(makeBoard('grid', 3, 3, { holes: [1, 8] }))[0], makeBoard('grid', 2, 2, { holes: [1] }));
  assert.deepEqual(smallBoards(makeBoard('dots', 3, 3, { holes: [5, 15] }))[0], makeBoard('dots', 2, 2, { holes: [4] }));
  // 가장 작은 판과 규격에 맞지 않는 판에는 없다
  assert.deepEqual(smallBoards(makeBoard('grid', 1, 1)), []);
  assert.equal(smallerSquares({ board: makeBoard('grid', 1, 1) }), null);
  assert.equal(smallerSquares({ board: null }), null);
  assert.equal(smallerSquares({ board: makeBoard('grid', 9, 9) }), null);
});
