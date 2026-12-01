// 새 모으기의 사다리와 판 내기, 더 작은 판: 단계마다 나무 수와 새 수, 되는 판과 안 되는 판의 차례, 안 되는 판의 까닭을 아이가 볼 수 있는지 본다.
// 되는지와 가장 적은 수는 새마다 앉은 나무를 늘어놓아 다시 푸는 다른 방법(tests/helpers/brute-birds.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, awayOf, generateBoard, impossibleAt, kindOf, mixedShape, nextSeed, rowOf, rungOf, smallBoards } from '../src/core/birds-ladder.js';
import { boardKey, checkBoard, forcedTree, isGathered, onePerTree, solve, sumOf, totalOf } from '../src/core/birds.js';
import { smallerBirds } from '../src/core/smaller.js';
import { bruteSolve } from './helpers/brute-birds.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const inRange = (value, [lo, hi]) => value >= lo && value <= hi;

test('사다리: 여섯 단계, 표시는 기본·기본·응용·응용·도전·도전, 맨 위는 직접 만들기', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['gather', 'count', 'mixed', 'target', 'fewest', 'make']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판 번호 1~60: 같은 번호는 같은 판, 규격에 맞고, 이미 모인 판이 없다. 되는지와 가장 적은 수는 다른 방법으로 구한 것과 같고 단계의 범위 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      const where = `${level}단계 ${seed}번 ${boardKey(board)}`;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed).board, board, where);
      assert.ok(!isGathered(board.birds), where);
      const found = solve(board);
      const brute = bruteSolve(board);
      assert.equal(found.min, brute.min, where);
      assert.equal(found.possible, !impossibleAt(rung, seed), where);
      assert.equal(board.target !== null, rung.mode === 'target', where);
      const total = totalOf(board.birds);
      const sum = sumOf(board.birds);
      if (!found.possible) {
        // 안 되는 판: 번호의 합으로 까닭이 보인다
        if (board.target === null) assert.notEqual(sum % total, 0, where);
        else assert.notEqual(sum, total * (board.target + 1), where);
        continue;
      }
      assert.equal(found.tree, brute.trees[0], where);
      if (board.target !== null) assert.equal(found.tree, board.target, where);
      if (rung.mode === 'count') {
        assert.ok(onePerTree(board), where);
        assert.ok(rung.yes.includes(board.n), where);
        continue;
      }
      if (rung.mode === 'gather' && onePerTree(board)) {
        assert.ok([3, 5].includes(board.n), where);
        continue;
      }
      assert.ok(inRange(board.n, rung.trees), where);
      assert.ok(inRange(total, rung.birds), where);
      assert.ok(inRange(found.min, rung.min), `${where}: ${found.min}번`);
      if (rung.mode === 'mixed') assert.ok(mixedShape(board), where);
      // 5단계: 한 번에 한 마리씩 앉히면 가장 적은 수보다 더 든다(함께 앉는 짝을 찾아야 한다)
      if (rung.mode === 'fewest') assert.ok(awayOf(board, found.tree) - 1 - found.min >= 1, where);
    }
  }
});

test('안 되는 판은 여섯 판에 둘이고 연달아 나오지 않는다. 처음 만나는 판은 되는 판이다. 1단계와 5단계에는 안 되는 판이 없다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const pattern = SEEDS.map((seed) => !solve(generateBoard(rung.level, seed).board).possible);
    if (['gather', 'fewest'].includes(rung.mode)) {
      assert.ok(pattern.every((no) => !no));
      continue;
    }
    assert.equal(pattern[0], false);
    for (let at = 0; at < 60; at += 6) assert.equal(pattern.slice(at, at + 6).filter(Boolean).length, 2);
    for (let at = 1; at < 60; at++) assert.ok(!(pattern[at] && pattern[at - 1]), `${rung.level}단계 ${at + 1}번`);
  }
  // 2단계의 안 되는 판은 한 그루에 한 마리인 짝수 그루, 되는 판은 홀수 그루다
  for (const seed of SEEDS) {
    const { board } = generateBoard(2, seed);
    assert.equal(solve(board).possible, board.n % 2 === 1, `${seed}번`);
  }
  // 4단계의 안 되는 판: 2번 자리는 합으로는 다른 나무(정해 둔 나무에서 두 칸 안)에 모이는 판, 5번 자리는 어느 나무에도 모이지 않는 판
  for (const seed of SEEDS.filter((item) => impossibleAt(rungOf(4), item))) {
    const { board } = generateBoard(4, seed);
    const forced = forcedTree(board.birds);
    if ((seed - 1) % 6 === 1) {
      assert.ok(forced >= 0 && forced !== board.target && Math.abs(forced - board.target) <= 2, `${seed}번`);
      assert.equal(bruteSolve({ ...board, target: null }).min !== null, true, `${seed}번`);
    } else assert.equal(forced, -1, `${seed}번`);
  }
});

test('정해 둔 판: 첫 판은 나무 세 그루에 한 마리씩(한 번에 모인다), 처음 만나는 안 되는 판은 네 그루에 한 마리씩이다', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, rowOf(3));
  assert.equal(bruteSolve(first).min, 1);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
  assert.deepEqual(generateBoard(1, 4).board, rowOf(5));
  const no = generateBoard(2, 2).board;
  assert.deepEqual(no, rowOf(4));
  assert.equal(bruteSolve(no).min, null);
  assert.equal(sumOf(no.birds), 10);
});

test('다음 판 번호는 방금 한 판과 같은 판을 건너뛴다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notDeepEqual(generateBoard(level, next).board, generateBoard(level, seed).board);
    }
  }
  assert.equal(nextSeed(MAKE_LEVEL, 4), 5);
});

test('더 작은 판: 나무가 적거나 새가 적다. 되는 판에서는 가장 적은 수가 많지 않은 되는 판만, 안 되는 판에서는 되는 판부터 같은 종류의 안 되는 판과 번갈아 낸다', () => {
  let none = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const { board } = generateBoard(level, seed);
      const from = solve(board);
      const where = `${level}단계 ${seed}번 ${boardKey(board)}`;
      const lists = smallBoards({ board });
      assert.deepEqual(smallBoards({ board }), lists, where);
      if (!from.possible) assert.ok(lists.yes.length > 0 && lists.no.length > 0, where);
      const turns = [0, 1, 2, 3].map((turn) => smallerBirds({ mode: 'x', board }, turn));
      if (turns[0] === null) {
        none += 1;
        assert.deepEqual(lists, { yes: [], no: [] }, where);
        continue;
      }
      for (const [turn, small] of turns.entries()) {
        const s = small.board;
        const at = `${where} → ${boardKey(s)}`;
        assert.equal(checkBoard(s), null, at);
        assert.ok(!isGathered(s.birds), at);
        assert.ok(s.n < board.n || totalOf(s.birds) < totalOf(board.birds), at);
        assert.ok(s.n <= board.n && totalOf(s.birds) <= totalOf(board.birds), at);
        assert.equal(s.target !== null, board.target !== null, at);
        assert.equal(onePerTree(s), onePerTree(board), at);
        const depth = bruteSolve(s).min;
        if (from.possible) {
          assert.notEqual(depth, null, at);
          assert.ok(depth <= from.min, at);
        } else if (turn === 0) assert.notEqual(depth, null, at);
        else if (turn === 1) {
          assert.equal(depth, null, at);
          assert.equal(kindOf(s), kindOf(board), at);
        }
      }
    }
  }
  // 더 줄일 수 없는 판(나무 세 그루에 한 마리씩)이 있다
  assert.ok(none > 0);
  assert.equal(smallerBirds({ mode: 'gather', board: rowOf(3) }, 0), null);
  // 네 그루에 한 마리씩인 판: 세 그루에 한 마리씩(되는 판)부터, 그다음은 두 그루에 한 마리씩(안 되는 판)
  assert.deepEqual(smallerBirds({ mode: 'count', board: rowOf(4) }, 0).board, rowOf(3));
  assert.deepEqual(smallerBirds({ mode: 'count', board: rowOf(4) }, 1).board, rowOf(2));
});
