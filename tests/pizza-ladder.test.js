// 직선으로 피자 자르기의 사다리, 판 내기, 더 작은 판. 판마다 선생님이 하는 말(가장 많은 조각, 조각의 수, 될 수 있는 수)을 다른 방법으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BOARDS, LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard, nextSeed, recordMode, rungOf, smallBoards, solveOnce } from '../src/core/pizza-ladder.js';
import { boardKey, checkBoard, countCuts, cutKey, mostOf, readCuts } from '../src/core/pizza.js';
import { smallerPizza } from '../src/core/smaller.js';
import { eulerPieces, splitPieces } from './helpers/brute-pizza.js';

const hasCrowd = (cuts) => countCuts(cuts).points.some((spot) => spot.cuts.length > 2);

test('사다리: 여섯 단계, 맨 위는 직접 만들기. 기본·기본·응용·응용·도전·도전', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['most', 'table', 'count', 'exact', 'six', 'make']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.equal(recordMode('most'), true);
  assert.equal(recordMode('six'), true);
  assert.equal(recordMode('exact'), false);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => rungOf(7));
});

test('단계마다 정해 둔 판: 모두 규격에 맞고, 선생님이 말하는 수가 다른 방법으로 센 것과 같다', () => {
  for (const [level, list] of Object.entries(BOARDS)) {
    const rung = rungOf(Number(level));
    for (const board of list) {
      assert.equal(checkBoard(board), null, JSON.stringify(board));
      assert.ok(rung.kinds.includes(board.kind));
      const solution = solveOnce(board);
      assert.equal(solution.possible, true);
      if (board.kind === 'most') {
        // 가장 많은 조각은 1 + 1 + … + k이고, 미리 자른 선을 두고 그만큼 만드는 한 가지가 있다
        assert.equal(solution.most, mostOf(board.cuts));
        assert.equal(solution.example.length, board.cuts);
        assert.equal(eulerPieces(solution.example), solution.most);
        for (const cut of board.given) assert.ok(solution.example.some((item) => cutKey(item) === cutKey(cut)));
      } else if (board.kind === 'table') {
        assert.deepEqual(board.rows, [1, 2, 3, 4, 5]);
        assert.ok(board.guesses.includes(5));
        for (const row of solution.rows) {
          assert.equal(eulerPieces(row.example), row.most);
          assert.equal(row.most, mostOf(row.cuts));
          assert.equal(row.points, (row.cuts * (row.cuts - 1)) / 2);
        }
      } else if (board.kind === 'count') {
        assert.equal(solution.pieces, eulerPieces(board.given));
        assert.equal(solution.pieces, splitPieces(board.given));
        assert.ok(board.given.length >= 3 && board.given.length <= 5);
      } else {
        assert.equal(eulerPieces(board.example), board.target);
        // 가장 많은 조각을 묻지 않고, 자른 수 + 1보다 적은 수도 없다
        assert.ok(board.target < mostOf(board.cuts) && board.target >= board.cuts + 1);
      }
    }
  }
});

test('판의 꼴: 1단계는 2~3번, 5단계는 6번(미리 자른 지름이 있는 판도), 3단계는 셋에 하나쯤 세 선이 한 점에서 만나고 첫 판은 아니다', () => {
  for (const board of BOARDS[1]) assert.ok(board.cuts === 2 || board.cuts === 3);
  assert.deepEqual([BOARDS[1][0].cuts, BOARDS[1][0].given.length], [2, 0]);
  for (const board of BOARDS[5]) assert.equal(board.cuts, 6);
  assert.ok(BOARDS[5].some((board) => board.given.length === 2));
  const crowd = BOARDS[3].filter((board) => hasCrowd(board.given));
  assert.equal(hasCrowd(BOARDS[3][0].given), false);
  assert.equal(hasCrowd(BOARDS[3][1].given), true);
  assert.ok(crowd.length >= 2 && crowd.length <= BOARDS[3].length / 2, String(crowd.length));
  // 테두리에서 만나는 선이 있는 판도 있다
  assert.ok(BOARDS[3].some((board) => countCuts(board.given).rim > 0));
  // 꼭 맞게 자르기: 3번에 4·5·6조각, 4번에 7~10조각
  assert.deepEqual([...new Set(BOARDS[4].filter((board) => board.cuts === 3).map((board) => board.target))].sort(), [4, 5, 6]);
});

test('판 번호: 같은 번호는 같은 판이고, 정해 둔 판을 차례로 돈다. 이웃한 판은 다르다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const list = BOARDS[level];
    for (let seed = 1; seed <= list.length * 2; seed++) {
      const { board } = generateBoard(level, seed);
      assert.equal(boardKey(board), boardKey(generateBoard(level, seed).board));
      assert.equal(boardKey(board), boardKey(list[(seed - 1) % list.length]));
      if (list.length > 1) assert.notEqual(boardKey(board), boardKey(generateBoard(level, nextSeed(level, seed)).board));
    }
  }
  // 첫 판은 2번 자르기다. 작은 판을 달라고 해도 맨 아래 단계의 첫 판이다
  assert.deepEqual(generateBoard(1, 1).board, { kind: 'most', cuts: 2, given: [] });
  assert.deepEqual(generateBoard(1, 4, { small: true }).board, generateBoard(1, 1).board);
});

test('더 작은 판: 같은 종류로 자르는 횟수가 적고, 규격에 맞고, 말하는 수가 다른 방법으로 센 것과 같다', () => {
  for (const [level, list] of Object.entries(BOARDS)) {
    for (const board of list) {
      const { yes, no } = smallBoards({ mode: rungOf(Number(level)).mode, board });
      assert.deepEqual(no, []);
      for (const small of yes) {
        assert.equal(small.kind, board.kind);
        assert.equal(checkBoard(small), null);
        if (board.kind === 'most') {
          assert.ok(small.cuts < board.cuts && small.cuts >= 2);
          assert.equal(eulerPieces(solveOnce(small).example), mostOf(small.cuts));
        } else if (board.kind === 'table') {
          assert.ok(small.rows.length < board.rows.length && small.rows.length >= 3);
          assert.ok(small.guesses.includes(small.rows.at(-1)));
        } else if (board.kind === 'count') {
          assert.ok(small.given.length < board.given.length && small.given.length >= 2);
        } else {
          assert.ok(small.cuts < board.cuts && small.cuts >= 2);
          assert.equal(eulerPieces(small.example), small.target);
          // 가장 많은 조각보다 모자란 수는 될 수 있는 대로 같다
          assert.ok(mostOf(small.cuts) - small.target <= mostOf(board.cuts) - board.target);
        }
      }
    }
  }
  // 2번 자르는 판에는 더 작은 판이 없다. 있는 판은 차례마다 같은 판이 나온다
  assert.equal(smallerPizza({ mode: 'most', board: BOARDS[1][0] }, 0), null);
  const six = { mode: 'six', board: BOARDS[5][0] };
  assert.deepEqual(smallerPizza(six, 0).board, { kind: 'most', cuts: 5, given: [] });
  assert.deepEqual(smallerPizza(six, 1).board, { kind: 'most', cuts: 4, given: [] });
  assert.deepEqual(smallerPizza(six, 2).board, smallerPizza(six, 0).board);
});

test('직접 만든 판: 아이가 그은 선이 한 가지 방법인, 같은 횟수로 꼭 같은 조각 수를 만드는 판이다', () => {
  const cuts = readCuts('0-8 4-12 2-10 1-6');
  const board = madeBoard(cuts, countCuts(cuts).pieces);
  assert.equal(checkBoard(board), null);
  assert.deepEqual([board.kind, board.cuts, board.target], ['exact', 4, 9]);
  assert.equal(eulerPieces(board.example), 9);
  // 7번까지 잘라도 판이 된다. 더 작은 판은 정해 둔 자르기로 만든다
  const seven = readCuts('0-7 1-8 2-9 3-10 4-11 5-12 6-13');
  const big = madeBoard(seven, countCuts(seven).pieces);
  assert.equal(checkBoard(big), null);
  for (const small of smallBoards({ mode: 'made', board: big }).yes) assert.equal(eulerPieces(small.example), small.target);
});
