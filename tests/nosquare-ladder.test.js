// 점 지워 네모 없애기 사다리 점검: 단계마다의 판이 조건에 맞는지, 첫 판, 더 작은 판.
// 가장 적게 지우는 수는 다른 방법(tests/helpers/brute-nosquare.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardsOfRung, generateBoard, madeBoard, nextSeed, rungOf, smallBoards, solveOnce } from '../src/core/nosquare-ladder.js';
import { boardKey, boardSquares, checkBoard, sameBoard } from '../src/core/nosquare.js';
import { SMALLER } from '../src/core/smaller.js';
import { breaksAll, bruteSquares, pointFewest } from './helpers/brute-nosquare.js';

const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);
/** 다른 방법으로 센 가장 적게 지우는 수(같은 판은 한 번만 센다) */
const seen = new Map();
const otherFewest = (board) => {
  const key = boardKey(board);
  if (!seen.has(key)) seen.set(key, pointFewest(board));
  return seen.get(key);
};

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다. 1~3단계는 반듯한 것만, 4단계는 비스듬한 것도 센다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['small', 'four', 'holes', 'tilt', 'big', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
  for (const level of [1, 2, 3]) for (const seed of SEEDS) assert.equal(generateBoard(level, seed).board.tilt, false);
  for (const seed of SEEDS) assert.equal(generateBoard(4, seed).board.tilt, true);
});

test('첫 판: 1단계 1번은 빠진 점이 없는 3×3 판(반듯한 것만, 가장 적게 지우는 수 2개)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { n: 3, tilt: false, holes: [] });
  assert.equal(solveOnce(first).fewest, 2);
  assert.equal(otherFewest(first), 2);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
});

test('정해 둔 판 모두: 규격에 맞고, 가장 적게 지우는 수가 다른 방법과 같고, 알려 준 지우기로 정사각형이 모두 깨진다', () => {
  const fewest = {};
  for (const rung of LADDER.filter((item) => item.boards)) {
    fewest[rung.mode] = new Set();
    for (const board of boardsOfRung(rung)) {
      assert.equal(checkBoard(board), null, boardKey(board));
      const found = solveOnce(board);
      assert.equal(found.fewest, otherFewest(board), boardKey(board));
      assert.ok(breaksAll(board, found.removed), boardKey(board));
      fewest[rung.mode].add(found.fewest);
    }
  }
  const sorted = (set) => [...set].sort((a, b) => a - b);
  assert.deepEqual(sorted(fewest.small), [1, 2]);
  assert.deepEqual(sorted(fewest.four), [3, 4]);
  assert.deepEqual(sorted(fewest.tilt), [3, 5, 6]);
  assert.deepEqual(sorted(fewest.big), [8, 9, 10, 12]);
});

test('3단계(빠진 점이 있는 판): 5×5 판, 반듯한 것만, 빠진 점 3~5개, 가장 적게 지우는 수 4~6개(다른 방법과 같다)', () => {
  for (const seed of SEEDS) {
    const { board } = generateBoard(3, seed);
    assert.equal(checkBoard(board), null);
    assert.equal(board.n, 5);
    assert.ok(board.holes.length >= 3 && board.holes.length <= 5, boardKey(board));
    const found = solveOnce(board);
    assert.ok(found.fewest >= 4 && found.fewest <= 6, boardKey(board));
    assert.equal(found.fewest, otherFewest(board), boardKey(board));
  }
});

test('판 번호마다: 같은 번호는 같은 판이고, 다음 판 번호는 방금 한 판과 다른 판을 낸다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const list = boardsOfRung(rung).map(boardKey);
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      if (rung.boards) assert.ok(list.includes(boardKey(board)));
      assert.ok(!sameBoard(generateBoard(rung.level, nextSeed(rung.level, seed)).board, board));
    }
  }
});

test('풀이 프로그램이 알려 준 것: 4×4 판(반듯한 것만)에서 점 하나가 빠지면 귀퉁이나 가운데 넷일 때만 3개로 준다. 5×5 판은 어디가 빠져도 꼭 하나 준다', () => {
  for (let hole = 0; hole < 16; hole++) {
    const [x, y] = [hole % 4, Math.floor(hole / 4)];
    const corner = (x === 0 || x === 3) && (y === 0 || y === 3);
    const inner = x > 0 && x < 3 && y > 0 && y < 3;
    assert.equal(otherFewest({ n: 4, tilt: false, holes: [hole] }), corner || inner ? 3 : 4, String(hole));
  }
  for (const tilt of [false, true]) {
    const full = otherFewest({ n: 5, tilt, holes: [] });
    for (let hole = 0; hole < 25; hole += 3) assert.equal(solveOnce({ n: 5, tilt, holes: [hole] }).fewest, full - 1);
  }
});

test('더 작은 판: 반듯한 것만 세거나 한 줄이 작고, 정사각형이 있고, 지울 점이 원래 판보다 많지 않다. 같은 판에는 같은 작은 판이 나온다', () => {
  let none = 0;
  const all = [...LADDER.filter((item) => item.boards).flatMap(boardsOfRung), ...SEEDS.map((seed) => generateBoard(3, seed).board)];
  for (const board of all) {
    const { yes, no } = smallBoards({ board });
    assert.equal(no.length, 0);
    assert.ok(yes.length <= 2);
    for (const small of yes) {
      assert.equal(checkBoard(small), null);
      assert.ok(small.n < board.n || (small.n === board.n && (board.tilt && !small.tilt || small.holes.length > board.holes.length)), boardKey(small));
      assert.ok(!small.tilt || board.tilt);
      assert.ok(bruteSquares(small.n, { tilt: small.tilt, gone: small.holes }).length > 0);
      assert.ok(solveOnce(small).fewest <= solveOnce(board).fewest);
    }
    assert.deepEqual(smallBoards({ board }), { yes, no });
    const first = SMALLER.nosquare({ mode: 'small', board }, 0);
    if (yes.length === 0) {
      assert.equal(first, null);
      none += 1;
    } else assert.deepEqual(first, { board: yes[0] });
  }
  // 더 줄일 수 없는 판은 점이 하나 빠진 3×3 판(반듯한 것만)뿐이다
  assert.equal(none, 8);
  assert.equal(SMALLER.nosquare({ board: null }), null);
  assert.deepEqual(SMALLER.nosquare({ board: { n: 3, tilt: false, holes: [] } }, 0), { board: { n: 3, tilt: false, holes: [0] } });
  assert.deepEqual(SMALLER.nosquare({ board: { n: 4, tilt: true, holes: [] } }, 1), { board: { n: 3, tilt: true, holes: [] } });
});

test('직접 만든 판: 규격에 맞고 정사각형이 하나라도 있어야 풀어 볼 수 있다', () => {
  assert.deepEqual(madeBoard({ n: 4, tilt: true, holes: [5] }), { n: 4, tilt: true, holes: [5] });
  assert.equal(madeBoard({ n: 3, tilt: false, holes: [4] }) === null, false);
  assert.equal(madeBoard({ n: 3, tilt: false, holes: [0, 4] }), null);
  assert.equal(boardSquares({ n: 3, tilt: false, holes: [0, 4] }).length, 0);
  assert.equal(madeBoard({ n: 8, tilt: false, holes: [] }), null);
  assert.equal(madeBoard(null), null);
});
