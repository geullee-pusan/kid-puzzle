// 있는 만큼 받기의 사다리와 판 내기, 더 작은 판: 단계마다 그릇 수와 구슬 수, 되는 판과 안 되는 판의 차례,
// 안 되는 판의 까닭을 아이가 볼 수 있는지(모두 몇 개가 그릇 수로 나누어떨어지지 않는다) 본다.
// 되는지와 가장 적은 수는 다른 방법(tests/helpers/brute-piles.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, impossibleAt, kindOf, nextSeed, rungOf, smallBoards } from '../src/core/piles-ladder.js';
import { boardKey, checkBoard, isEqual, solve, totalOf } from '../src/core/piles.js';
import { smallerPiles } from '../src/core/smaller.js';
import { bruteSolve } from './helpers/brute-piles.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const inRange = (value, [lo, hi]) => value >= lo && value <= hi;

test('사다리: 여섯 단계, 표시는 기본·기본·응용·응용·도전·도전, 맨 위는 직접 만들기', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['equal', 'limit', 'maybe', 'fewest', 'four', 'make']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판 번호 1~60: 같은 번호는 같은 판, 규격에 맞고, 빈 그릇과 이미 똑같은 판이 없다. 가장 적은 수는 다른 방법과 같고 단계의 범위 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      const where = `${level}단계 ${seed}번 ${boardKey(board)}`;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed).board, board, where);
      assert.ok(!isEqual(board.heaps) && board.heaps.every((value) => value > 0), where);
      assert.equal(board.heaps.length, rung.bowls, where);
      const found = solve(board);
      const brute = bruteSolve(board);
      assert.equal(found.min, brute.min, where);
      assert.equal(found.possible, !impossibleAt(rung, seed), where);
      assert.equal(board.limit !== null, rung.mode === 'limit', where);
      const total = totalOf(board.heaps);
      if (!found.possible) {
        // 안 되는 판: 모두 몇 개가 그릇 수로 나누어떨어지지 않는다(도구로 볼 수 있는 까닭)
        assert.notEqual(total % rung.bowls, 0, where);
        assert.equal(found.reason, 'count', where);
        assert.ok(rung.noTotals.includes(total), where);
        continue;
      }
      if (level === 1 && seed === 1) continue;
      assert.ok(rung.totals.includes(total), where);
      assert.ok(inRange(found.min, rung.min), `${where}: ${found.min}번`);
      if (rung.mode === 'limit') assert.equal(board.limit, found.min, where);
    }
  }
});

test('안 되는 판은 여섯 판에 둘이고 연달아 나오지 않는다. 처음 만나는 판은 되는 판이다. 1, 2, 4단계에는 안 되는 판이 없다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const pattern = SEEDS.map((seed) => !solve(generateBoard(rung.level, seed).board).possible);
    if (!rung.mixesNo) {
      assert.ok(pattern.every((no) => !no), `${rung.level}단계`);
      continue;
    }
    assert.equal(pattern[0], false);
    for (let at = 0; at < 60; at += 6) assert.equal(pattern.slice(at, at + 6).filter(Boolean).length, 2);
    for (let at = 1; at < 60; at++) assert.ok(!(pattern[at] && pattern[at - 1]), `${rung.level}단계 ${at + 1}번`);
  }
  assert.deepEqual(LADDER.filter((rung) => rung.mixesNo).map((rung) => rung.mode), ['maybe', 'four']);
});

test('정해 둔 판: 첫 판은 4, 2, 6개(한 번에 똑같아진다), 처음 만나는 안 되는 판은 3, 5, 2개(모두 10개)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { heaps: [4, 2, 6], limit: null });
  assert.equal(bruteSolve(first).min, 1);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
  const no = generateBoard(3, 2).board;
  assert.deepEqual(no, { heaps: [3, 5, 2], limit: null });
  assert.equal(bruteSolve(no).min, null);
  assert.equal(totalOf(no.heaps), 10);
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

test('더 작은 판: 그릇 수가 같고 구슬이 적다. 되는 판에서는 가장 적은 수가 많지 않은 되는 판만, 안 되는 판에서는 되는 판부터 같은 까닭의 안 되는 판과 번갈아 낸다', () => {
  let none = 0;
  const made = [{ heaps: [2, 3, 4], limit: null }, { heaps: [3, 3, 6, 0], limit: null }, { heaps: [7, 9, 13], limit: null }];
  const boards = [...made.map((board) => ({ board, where: `만든 판 ${boardKey(board)}` }))];
  for (let level = 1; level <= TOP_LEVEL; level++) for (const seed of SEEDS.slice(0, 30)) boards.push({ board: generateBoard(level, seed).board, where: `${level}단계 ${seed}번` });
  for (const { board, where } of boards) {
    const from = solve(board);
    const lists = smallBoards({ board });
    assert.deepEqual(smallBoards({ board }), lists, where);
    // 모두 몇 개로 안 되는 판에는 늘 같은 까닭의 작은 판이 있다(모든 경우를 해 봐야 아는 판은 없을 수도 있다)
    if (!from.possible && from.reason === 'count') assert.ok(lists.no.length > 0, where);
    const turns = [0, 1, 2, 3].map((turn) => smallerPiles({ mode: 'x', board }, turn));
    if (turns[0] === null) {
      none += 1;
      assert.deepEqual(lists, { yes: [], no: [] }, where);
      continue;
    }
    for (const [turn, small] of turns.entries()) {
      const s = small.board;
      const at = `${where} ${boardKey(board)} → ${boardKey(s)}`;
      assert.equal(checkBoard(s), null, at);
      assert.ok(!isEqual(s.heaps) && s.heaps.every((value) => value > 0), at);
      assert.equal(s.heaps.length, board.heaps.length, at);
      assert.ok(totalOf(s.heaps) < totalOf(board.heaps), at);
      assert.equal(s.limit !== null, board.limit !== null, at);
      const depth = bruteSolve(s).min;
      if (s.limit !== null) assert.equal(s.limit, depth, at);
      if (from.possible) {
        assert.notEqual(depth, null, at);
        assert.ok(depth <= from.min, at);
      } else if (lists.no.length > 0 && (lists.yes.length === 0 || turn % 2 === 1)) {
        assert.equal(depth, null, at);
        assert.equal(kindOf(s), kindOf(board), at);
      } else assert.notEqual(depth, null, at);
    }
  }
  // 더 줄일 수 없는 판(그릇 셋에 구슬 6개)이 있다
  assert.ok(none > 0);
  assert.equal(smallerPiles({ mode: 'equal', board: { heaps: [3, 2, 1], limit: null } }, 0), null);
});
