// 두 거울 사다리 점검: 단계마다의 판이 조건에 맞는지, 첫 판, 판 번호, 더 작은 판, 직접 만든 판.
// 맞출 수가 되는 각은 다른 방법(tests/helpers/brute-mirrors.js의 광선 추적)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardsOfRung, generateBoard, madeBoard, nextSeed, rungOf, smallBoards, solveOnce } from '../src/core/mirrors-ladder.js';
import { ANGLES, SPOTS, boardKey, checkBoard, countOf, sameBoard } from '../src/core/mirrors.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteCount } from './helpers/brute-mirrors.js';

const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);
/** 다른 방법으로 센 수(같은 각과 자리는 한 번만 센다) */
const seen = new Map();
const otherCount = (angle, spot) => {
  const key = `${angle}:${spot}`;
  if (!seen.has(key)) seen.set(key, bruteCount(angle, spot));
  return seen.get(key);
};
const otherAngles = (target, spot) => ANGLES.filter((angle) => otherCount(angle, spot) === target);
const allBoards = () => LADDER.filter((rung) => rung.boards).flatMap((rung) => boardsOfRung(rung).map((board) => ({ rung, board })));

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['four', 'more', 'table', 'every', 'all', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 가운데 물고기를 120도에서 시작해 모두 4마리로 보이게 하는 판(90도 하나뿐)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { goal: 'count', targets: [4], spot: 'mid', move: false, start: 120 });
  assert.deepEqual(solveOnce(first).angles, [90]);
  assert.deepEqual(otherAngles(4, 'mid'), [90]);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
});

test('정해 둔 판 모두: 규격에 맞고, 맞출 수가 되는 각이 광선 추적으로 센 것과 같다. 처음 각으로는 끝나지 않는다', () => {
  for (const { rung, board } of allBoards()) {
    const where = `${rung.mode} ${boardKey(board)}`;
    assert.equal(checkBoard(board), null, where);
    const found = solveOnce(board);
    if (board.goal === 'every') {
      const every = ANGLES.filter((angle) => SPOTS.every((spot) => otherCount(angle, spot) === board.targets[0]));
      assert.deepEqual(found.angles, every, where);
    } else {
      assert.deepEqual(found.rows, board.targets.map((target) => otherAngles(target, board.spot)), where);
      for (const target of board.targets) assert.notEqual(otherCount(board.start, board.spot), target, where);
    }
  }
});

test('단계마다의 조건: 1~3단계는 가운데 물고기, 4단계는 옮길 수 있고 처음 자리에서는 이미 그 수인데 가운데로 옮기면 달라진다, 5단계는 찾을 각이 둘에서 여섯', () => {
  for (const { rung, board } of allBoards()) {
    const where = `${rung.mode} ${boardKey(board)}`;
    if (['four', 'more', 'table'].includes(rung.mode)) assert.deepEqual([board.spot, board.move], ['mid', false], where);
    if (rung.mode === 'four') {
      assert.ok([4, 6].includes(board.targets[0]), where);
      assert.equal(solveOnce(board).angles.length, 1, where);
    }
    if (rung.mode === 'more') assert.ok([2, 3, 8, 9, 12, 18].includes(board.targets[0]), where);
    if (rung.mode === 'table') assert.equal(board.targets.length, 3, where);
    if (rung.mode === 'every') {
      const [target] = board.targets;
      assert.equal(board.goal, 'every', where);
      assert.equal(board.move, true, where);
      assert.notEqual(board.spot, 'mid', where);
      assert.equal(otherCount(board.start, board.spot), target, where);
      assert.notEqual(otherCount(board.start, 'mid'), target, where);
      assert.deepEqual(solveOnce(board).angles, [360 / target], where);
    }
    if (rung.mode === 'all') {
      assert.equal(board.goal, 'all', where);
      const size = solveOnce(board).angles.length;
      assert.ok(size >= 2 && size <= 6, where);
    }
  }
});

test('판 번호마다: 같은 번호는 같은 판이고, 다음 판 번호는 방금 한 판과 다른 판을 낸다. 단계마다 판이 여러 가지 나온다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const kinds = new Set();
    for (const seed of SEEDS) {
      const { board } = generateBoard(level, seed);
      assert.deepEqual(generateBoard(level, seed).board, board);
      assert.equal(checkBoard(board), null);
      kinds.add(boardKey(board));
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.ok(!sameBoard(generateBoard(level, next).board, board), `${level}단계 ${seed}번`);
    }
    assert.ok(kinds.size >= 4, `${level}단계 ${kinds.size}가지`);
  }
});

test('더 작은 판: 규격에 맞고 보이는 물고기가 더 적다(표는 줄이 적고, 모두 찾기는 찾을 각이 적다). 같은 판에는 같은 작은 판이 나온다', () => {
  let none = 0;
  for (const { rung, board } of allBoards()) {
    const where = `${rung.mode} ${boardKey(board)}`;
    const { yes, no } = smallBoards({ board });
    assert.deepEqual(no, []);
    assert.ok(yes.length <= 2, where);
    if (yes.length === 0) none += 1;
    for (const small of yes) {
      assert.equal(checkBoard(small), null, where);
      assert.ok(!sameBoard(small, board), where);
      assert.equal(small.spot, board.spot, where);
      if (board.goal === 'table') assert.ok(small.targets.length < board.targets.length, where);
      else if (board.goal === 'all') assert.ok(solveOnce(small).angles.length < solveOnce(board).angles.length, where);
      else assert.ok(small.targets[0] < board.targets[0], where);
    }
    for (const turn of [0, 1, 2, 3]) {
      const small = SMALLER.mirrors({ mode: rung.mode, board }, turn);
      if (yes.length === 0) assert.equal(small, null, where);
      else assert.deepEqual(small, { board: yes[turn % yes.length] }, where);
    }
  }
  // 더 작은 판이 없는 것은 가장 적은 수(2마리)를 맞추는 판뿐이다
  assert.ok(none >= 1 && none <= 4, `없는 판 ${none}개`);
  assert.equal(SMALLER.mirrors({ board: null }), null);
});

test('직접 만든 판: 정한 자리에서 정한 각과 같은 수가 되는 각을 모두 찾는 판. 처음 각은 다른 수로 보이는 각이다', () => {
  for (const angle of ANGLES) {
    for (const spot of SPOTS) {
      const board = madeBoard({ angle, spot });
      assert.equal(checkBoard(board), null, `${angle} ${spot}`);
      assert.deepEqual([board.goal, board.targets, board.spot, board.move], ['all', [countOf(angle, spot)], spot, false]);
      assert.ok(solveOnce(board).angles.includes(angle));
      assert.notEqual(countOf(board.start, spot), countOf(angle, spot));
    }
  }
  assert.equal(madeBoard({ angle: 22, spot: 'mid' }), null);
  assert.equal(madeBoard({ angle: 90, spot: 'top' }), null);
  assert.equal(madeBoard(null), null);
});
