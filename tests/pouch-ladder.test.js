// 가장 나쁜 주머니의 사다리와 판 내기, 더 작은 판: 단계마다 색의 수, 구슬 수, 물음, 가장 적은 수의 범위,
// 판이 한 가지 셈으로 끝나지 않게 섞여 있는지 본다. 가장 적은 수는 다른 방법(tests/helpers/brute-pouch.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, smallBoards } from '../src/core/pouch-ladder.js';
import { boardKey, checkBoard, needOf, totalOf } from '../src/core/pouch.js';
import { smallerPouch } from '../src/core/smaller.js';
import { bruteNeed } from './helpers/brute-pouch.js';

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const inRange = (value, [lo, hi]) => value >= lo && value <= hi;

test('사다리: 여섯 단계, 표시는 기본·기본·응용·응용·도전·도전, 맨 위는 직접 만들기', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['pair', 'many', 'named', 'short', 'mixed', 'make']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('판 번호 1~40: 같은 번호는 같은 판, 규격에 맞고, 반드시가 있다. 가장 적은 수는 다른 방법과 같고 단계의 범위 안이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      const where = `${level}단계 ${seed}번 ${boardKey(board)}`;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed).board, board, where);
      const need = needOf(board);
      // 판마다 다른 방법으로 다시 푼다
      assert.equal(bruteNeed(board).need, need, where);
      assert.ok(rung.colors.includes(board.counts.length), where);
      assert.ok(totalOf(board.counts) <= rung.top, where);
      if (level === 1 && seed === 1) continue;
      assert.ok(need !== null && inRange(need, rung.need), `${where}: ${need}`);
      const { kind, k, color } = board.goal;
      if (rung.mode === 'pair') assert.deepEqual(board.goal, { kind: 'same', k: 2, color: null }, where);
      if (rung.mode === 'many') {
        assert.ok(kind === 'same' && k >= 3, where);
        assert.ok(board.counts.every((value) => value >= k), where);
      }
      if (rung.mode === 'named') {
        assert.ok(kind === 'color' || kind === 'mixed', where);
        if (kind === 'color') assert.ok(board.counts[color] > k && totalOf(board.counts) - board.counts[color] >= 3, where);
      }
      if (rung.mode === 'short' || (rung.mode === 'mixed' && kind === 'same')) {
        assert.ok(kind === 'same' && k >= 3, where);
        // 물음의 수보다 하나 이상 적은 색이 있다(그 색이 빨리 바닥난다)
        assert.ok(board.counts.some((value) => value < k - 1), where);
        assert.ok(need < board.counts.length * (k - 1) + 1, where);
      }
    }
  }
});

test('첫 판은 빨강 3개, 파랑 4개에서 같은 색 둘이다. 판이 한 가지 셈으로 끝나지 않게 섞여 있다', () => {
  assert.deepEqual(generateBoard(1, 1).board, { counts: [3, 4], hues: [0, 1], goal: { kind: 'same', k: 2, color: null } });
  assert.equal(needOf(generateBoard(1, 1).board), 3);
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, generateBoard(1, 1).board);
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const boards = SEEDS.slice(0, 12).map((seed) => generateBoard(level, seed).board);
    // 가장 적은 수가 여러 가지이고, 색의 수도 여러 가지다
    assert.ok(new Set(boards.map(needOf)).size >= 3, `${level}단계`);
    assert.ok(new Set(boards.map((board) => board.counts.length)).size >= 2, `${level}단계`);
  }
  // 3단계는 정한 색과 서로 다른 색 둘, 5단계는 네 가지 물음이 모두 나온다
  assert.deepEqual([...new Set(SEEDS.slice(0, 6).map((seed) => generateBoard(3, seed).board.goal.kind))].sort(), ['color', 'mixed']);
  assert.deepEqual([...new Set(SEEDS.slice(0, 8).map((seed) => generateBoard(5, seed).board.goal.kind))].sort(), ['color', 'every', 'mixed', 'same']);
  // 다음 판 번호는 방금 한 판과 다른 판이다
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 10)) assert.notEqual(boardKey(generateBoard(level, nextSeed(level, seed)).board), boardKey(generateBoard(level, seed).board));
  }
});

test('더 작은 판: 물음의 종류가 같고, 반드시가 있고, 가장 적은 수가 원래보다 크지 않다. 더 줄일 수 없으면 없다', () => {
  let some = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 15)) {
      const { board } = generateBoard(level, seed);
      const from = needOf(board);
      const { yes, no } = smallBoards({ board });
      assert.deepEqual(no, []);
      for (const small of yes) {
        const where = `${level}단계 ${seed}번 ${boardKey(board)} → ${boardKey(small)}`;
        assert.equal(checkBoard(small), null, where);
        assert.equal(small.goal.kind, board.goal.kind, where);
        assert.notEqual(boardKey(small), boardKey(board), where);
        const need = needOf(small);
        assert.ok(need !== null && need <= from, where);
        assert.ok(small.counts.length < board.counts.length || totalOf(small.counts) < totalOf(board.counts) || small.goal.k < board.goal.k, where);
        if (small.goal.kind === 'color') assert.equal(small.hues[small.goal.color], board.hues[board.goal.color], where);
        some += 1;
      }
      for (const turn of [0, 1, 2]) {
        const picked = smallerPouch({ mode: rungOf(level).mode, board }, turn);
        if (yes.length === 0) assert.equal(picked, null);
        else assert.deepEqual(picked.board, yes[turn % yes.length]);
      }
    }
  }
  assert.ok(some > 100);
  // 빨강 2개, 파랑 2개에서 같은 색 둘은 더 줄일 수 없다
  assert.equal(smallerPouch({ board: { counts: [2, 2], hues: [0, 1], goal: { kind: 'same', k: 2, color: null } } }), null);
  assert.equal(smallerPouch({ board: { counts: [2], hues: [0], goal: null } }), null);
});
