// 선 그어 칸 차지의 사다리 점검: 단계마다 판이 그 단계의 조건에 맞는지 다른 방법(tests/helpers/brute-boxes.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardOf, generateBoard, nextSeed, openCount, rungOf, smallBoards, teacherOf } from '../src/core/boxes-ladder.js';
import { checkBoard, sameBoard, solve } from '../src/core/boxes.js';
import { closedBy, drawnSet, forcedVsSimple, geometry, memoSolver, sidesDrawn, worstAll } from './helpers/brute-boxes.js';

/** 단계의 모든 판(판 번호 1의 판, 차례로 도는 판, 작은 판) */
const boardsOf = (rung) => [rung.first, ...rung.boards, rung.small].filter(Boolean).map(boardOf);

/** 판의 크기마다 하나씩 쓰는 다른 방법의 탐색 */
const solvers = new Map();
const memoOf = (rows, cols) => {
  const key = `${rows}x${cols}`;
  if (!solvers.has(key)) solvers.set(key, memoSolver(geometry(rows, cols)));
  return solvers.get(key);
};
const forced = new Map();
const forcedOf = (rows, cols) => {
  const key = `${rows}x${cols}`;
  if (!forced.has(key)) forced.set(key, forcedVsSimple(geometry(rows, cols)));
  return forced.get(key);
};
/** 다른 방법으로 구한, 둘 차례인 쪽이 앞으로 상대보다 더 차지할 칸 수 */
const brute = (board, extra = []) => memoOf(board.rows, board.cols).value(drawnSet(board.rows, board.cols, [...board.drawn, ...extra]));
/** 아이의 자리에서, 쉬운 선생님이 어떻게 그어도 아이가 지킬 수 있는 칸 수의 차 */
const versusSimple = (board, first) => forcedOf(board.rows, board.cols)(drawnSet(board.rows, board.cols, board.drawn), first === 'kid');

test('사다리: 1~5단계는 판을 내고 6단계는 직접 만들기다. 판은 모두 쓸 수 있는 판이고 같은 번호는 같은 판이다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['play', 'end', 'cross', 'order', 'best', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.map((rung) => rung.teacher), ['simple', 'best', 'best', 'simple', 'best', 'best']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of boardsOf(rung)) assert.equal(checkBoard(board), null, JSON.stringify(board));
    for (let seed = 1; seed <= 12; seed++) {
      const a = generateBoard(rung.level, seed);
      assert.ok(sameBoard(a.board, generateBoard(rung.level, seed).board));
      assert.deepEqual(a.solution, solve(a.board));
      assert.notEqual(nextSeed(rung.level, seed), seed);
      assert.ok(!sameBoard(generateBoard(rung.level, nextSeed(rung.level, seed)).board, a.board));
    }
    if (rung.first) assert.ok(sameBoard(generateBoard(rung.level, 1).board, boardOf(rung.first)));
    assert.ok(sameBoard(generateBoard(rung.level, 3, { small: true }).board, boardOf(rung.small)));
  }
  assert.equal(teacherOf(1, false), 'simple');
  assert.equal(teacherOf(1, true), 'best');
  assert.equal(rungOf(4).mode, 'order');
});

test('1단계 작은 판: 판이 정한 차례에서 아이가 잘 그으면 쉬운 선생님이 어느 선을 골라도 이긴다. 첫 판(칸 하나, 선생님이 먼저)은 누가 어떻게 그어도 아이가 칸을 갖는다', () => {
  const rung = rungOf(1);
  for (const board of boardsOf(rung)) {
    assert.ok(board.first !== null);
    assert.ok(versusSimple(board, board.first) > 0, JSON.stringify(board));
    assert.ok(board.rows * board.cols <= 4);
  }
  const first = boardOf(rung.first);
  assert.deepEqual([first.rows, first.cols, first.drawn, first.first], [1, 1, [], 'teacher']);
  assert.equal(worstAll(geometry(1, 1), new Set(), false), 1);
});

test('2단계 어디를 내줄까?: 칸마다 두 변이 그어진 판, 아이가 먼저. 잘 그으면 이기지만 이기는 첫 선은 한 칸짜리 칸의 변뿐이다', () => {
  for (const board of boardsOf(rungOf(2))) {
    const geo = geometry(board.rows, board.cols);
    const drawn = drawnSet(board.rows, board.cols, board.drawn);
    assert.equal(board.first, 'kid');
    assert.ok(geo.boxes.every((sides) => sidesDrawn(drawn, sides) === 2), JSON.stringify(board));
    assert.ok(brute(board) > 0);
    // 첫 선마다 다른 방법으로 값을 구한다. 이기는 첫 선은 모두 맞닿은 칸이 하나뿐인 칸(한 칸짜리 줄)의 변이다
    const open = geo.segments.filter((segment) => !drawn.has(segment));
    const wins = open.filter((segment) => {
      const next = new Set(drawn);
      next.add(segment);
      return -memoOf(board.rows, board.cols).value(next) > 0;
    });
    assert.ok(wins.length > 0 && wins.length < open.length);
    for (const segment of wins) {
      const box = geo.boxes.find((sides) => sides.includes(segment));
      // 그 칸의 열린 두 변은 판 끝이거나 두 변이 그어진 다른 칸과 닿지 않는다(한 칸짜리)
      const neighbours = box.filter((side) => !drawn.has(side)).flatMap((side) => geo.boxes.filter((other) => other !== box && other.includes(side)));
      assert.equal(neighbours.length, 0, `${JSON.stringify(board)} ${segment}`);
    }
  }
});

test('3단계 줄을 받았을 때: 세 변 칸이 하나, 아이가 먼저. 잘 그으면 이기지만 보이는 칸을 모두 가져가면 비기거나 진다. 이기는 첫 선은 하나뿐이다', () => {
  for (const board of boardsOf(rungOf(3))) {
    const geo = geometry(board.rows, board.cols);
    const drawn = drawnSet(board.rows, board.cols, board.drawn);
    assert.equal(board.first, 'kid');
    assert.equal(geo.boxes.filter((sides) => sidesDrawn(drawn, sides) === 3).length, 1);
    assert.ok(geo.boxes.every((sides) => sidesDrawn(drawn, sides) >= 2));
    assert.ok(brute(board) > 0, JSON.stringify(board));
    // 세 변 칸을 차례로 모두 닫은 뒤 둘 다 잘 그으면
    const now = new Set(drawn);
    let got = 0;
    for (let found = true; found; ) {
      found = false;
      for (const sides of geo.boxes) {
        if (sidesDrawn(now, sides) !== 3) continue;
        const missing = sides.find((side) => !now.has(side));
        got += closedBy(geo, now, missing);
        now.add(missing);
        found = true;
      }
    }
    assert.ok(got + memoOf(board.rows, board.cols).value(now) <= 0, JSON.stringify(board));
    const open = geo.segments.filter((segment) => !drawn.has(segment));
    const best = open.filter((segment) => {
      const next = new Set(drawn);
      next.add(segment);
      const took = closedBy(geo, drawn, segment);
      const rest = memoOf(board.rows, board.cols).value(next);
      return (took > 0 ? took + rest : -rest) > 0;
    });
    assert.equal(best.length, 1);
  }
});

test('4단계 먼저 할까 나중에 할까: 두기 전에 고르고, 비기는 판이 없다. 먼저 긋는 쪽이 이기는 판과 나중에 긋는 쪽이 이기는 판이 섞이고, 이기는 자리에서는 쉬운 선생님을 이길 수 있다', () => {
  const seats = [];
  for (const board of boardsOf(rungOf(4))) {
    assert.equal(board.first, null);
    const value = brute(board);
    assert.notEqual(value, 0);
    const first = value > 0 ? 'kid' : 'teacher';
    seats.push(first);
    assert.ok(versusSimple(board, first) > 0, JSON.stringify(board));
    assert.ok(board.rows * board.cols >= 3);
  }
  assert.ok(seats.includes('kid') && seats.includes('teacher'));
});

test('5단계 잘 두는 선생님: 판이 정한 아이의 자리가 둘 다 잘 그어도 이기는 자리다(2×2는 먼저, 2×3·3×2·1×5·1×3 빈 판은 나중)', () => {
  for (const board of boardsOf(rungOf(5))) {
    const value = brute(board);
    assert.ok((board.first === 'kid' ? value : -value) > 0, JSON.stringify(board));
    if (board.drawn.length === 0) assert.equal(board.first, board.rows * board.cols === 4 ? 'kid' : 'teacher');
  }
});

test('더 작은 판: 같은 단계의 판 가운데 긋지 않은 선이 더 적은 판이다. 직접 만든 판은 더 작은 빈 판이다', () => {
  for (const rung of LADDER.filter((item) => item.boards)) {
    for (const board of boardsOf(rung)) {
      const list = smallBoards({ mode: rung.mode, board });
      const all = boardsOf(rung);
      for (const item of list) {
        assert.ok(openCount(item) < openCount(board));
        assert.ok(all.some((other) => sameBoard(other, item)));
      }
      for (let k = 1; k < list.length; k++) assert.ok(openCount(list[k - 1]) >= openCount(list[k]));
    }
  }
  // 칸 하나짜리 첫 판에는 더 작은 판이 없다
  assert.deepEqual(smallBoards({ mode: 'play', board: boardOf(rungOf(1).first) }), []);
  const made = smallBoards({ mode: 'made', board: { rows: 2, cols: 2, drawn: [3], first: null } });
  assert.ok(made.length > 0);
  for (const item of made) {
    assert.deepEqual([item.drawn, item.first], [[], null]);
    assert.ok(openCount(item) < 11);
  }
});
