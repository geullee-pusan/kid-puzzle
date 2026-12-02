// 삼각형 네 개 놓기의 풀이 프로그램(src/core/fourtri.js)을 다른 방법(tests/helpers/brute-fourtri.js)과 견준다.
// 조각의 모양과 자리, 겹침, 판 안, 모든 놓기의 수, 빈 곳의 모양(점을 찍어 본 것), 칸마다 빈 넓이(세로로 썰어 더한 것), 돌리기.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  allPlaced,
  apart,
  arrangementOf,
  boxOf,
  cellsOf,
  checkBoard,
  cornersOf,
  countArrangements,
  emptyOf,
  fitOf,
  piecesOk,
  placesOf,
  shapeOf,
  solve,
  totalOf,
  trayPieces,
  turnedAt,
} from '../src/core/fourtri.js';
import { allArrangements, allPlaces, areaOf, cellKinds, overlaps, placed, shapeAt, shapeBySamples } from './helpers/brute-fourtri.js';

const boardOf = (a, b, goals = ['tilt', 'two']) => ({ kind: 'made', a, b, goals, guess: false });
const SIZES = [];
for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) SIZES.push([a, b]);
const sameSet = (one, two) => JSON.stringify(one.map((p) => p.join()).sort()) === JSON.stringify(two.map((p) => p.join()).sort());
const piecesFrom = (places) => places.map((place) => ({ turn: place.turn, at: place.at }));

test('판의 값: 짧은 두 변 1~5칸, 만들 모양 한두 개, 짐작 여부', () => {
  assert.equal(checkBoard(boardOf(1, 2)), null);
  assert.equal(checkBoard(boardOf(5, 5)), null);
  assert.equal(checkBoard(boardOf(0, 2)), 'size');
  assert.equal(checkBoard(boardOf(1, 6)), 'size');
  assert.equal(checkBoard(boardOf(1.5, 2)), 'size');
  assert.equal(checkBoard({ ...boardOf(1, 2), goals: [] }), 'goals');
  assert.equal(checkBoard({ ...boardOf(1, 2), goals: ['tilt', 'tilt'] }), 'goals');
  assert.equal(checkBoard({ ...boardOf(1, 2), goals: ['square'] }), 'goals');
  assert.equal(checkBoard({ ...boardOf(1, 2), guess: 1 }), 'guess');
  assert.equal(checkBoard({ ...boardOf(1, 2), kind: 'odd' }), 'kind');
  assert.deepEqual(solve(boardOf(1, 2)), { possible: true, empty: 5, total: 9, covered: 4, parts: [1, 4], goals: ['tilt', 'two'] });
  assert.deepEqual(solve(boardOf(4, 3)).parts, [9, 16]);
});

test('조각의 모양: 돌린 수마다의 세 꼭짓점과 네모가 바탕 삼각형을 돌려 옮긴 것과 같다. 직각이 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래로 돈다', () => {
  for (const [a, b] of SIZES) {
    const board = boardOf(a, b);
    for (let turn = 0; turn < 4; turn++) {
      const mine = cornersOf(board, turn);
      const other = shapeAt(a, b, turn);
      assert.ok(sameSet(mine, other.corners), `${a},${b} ${turn}`);
      // 첫 꼭짓점이 직각이다
      assert.deepEqual(mine[0], other.corners[0]);
      assert.deepEqual(boxOf(board, turn), { w: other.w, h: other.h });
      assert.equal(areaOf(mine), (a * b) / 2);
    }
  }
  const board = boardOf(1, 2);
  assert.deepEqual([0, 1, 2, 3].map((turn) => cornersOf(board, turn)[0]), [
    [0, 0],
    [2, 0],
    [1, 2],
    [0, 1],
  ]);
});

test('겹침과 판 안: 놓을 수 있는 자리 하나하나의 짝을 겹친 넓이로 다시 따져도 같다', () => {
  for (const [a, b] of [
    [1, 1],
    [1, 2],
    [2, 3],
    [3, 4],
  ]) {
    const board = boardOf(a, b);
    const mine = placesOf(board);
    const other = allPlaces(a, b);
    assert.equal(mine.length, other.length);
    assert.equal(mine.length, 4 * (a + 1) * (b + 1));
    for (const place of mine) assert.ok(other.some((item) => item.turn === place.turn && item.at.join() === place.at.join() && sameSet(item.corners, place.corners)));
    for (const one of mine) {
      for (const two of mine) {
        if (one === two) continue;
        assert.equal(apart(one.corners, two.corners), !overlaps(one.corners, two.corners), `${a},${b}: ${one.corners} / ${two.corners}`);
      }
    }
    // 판 밖으로 나가는 자리
    const n = a + b;
    assert.equal(fitOf(board, trayPieces(), 0, 0, [n - a + 1, 0]), 'out');
    assert.equal(fitOf(board, trayPieces(), 0, 0, [-1, 0]), 'out');
    assert.equal(fitOf(board, trayPieces(), 0, 1, [n - b, n - a]), 'ok');
  }
});

test('모든 놓기의 수: 겹친 넓이로 따진 것과 같다(3×3 판은 1,254가지)', () => {
  const expect = { '1,1': 664, '1,2': 1254, '1,3': 3800, '2,2': 2010, '2,3': 2495, '3,4': 5590 };
  for (const [key, all] of Object.entries(expect)) {
    const [a, b] = key.split(',').map(Number);
    assert.equal(countArrangements(boardOf(a, b)).all, all, key);
    if (a + b <= 5) assert.equal(allArrangements(a, b).length, all, key);
  }
  // 두 변을 바꾼 삼각형은 놓는 방법의 수가 같다
  assert.equal(countArrangements(boardOf(2, 1)).all, 1254);
});

test('빈 곳의 모양: 모든 놓기를 점으로 찍어 본 것과 같다. 정사각형이 되는 것은 네 귀퉁이 하나와 직사각형 둘 넷(두 변이 같으면 여덟)뿐이다', () => {
  for (const [a, b] of [
    [1, 1],
    [1, 2],
    [2, 2],
  ]) {
    const board = boardOf(a, b);
    const tally = { tilt: 0, two: 0, other: 0 };
    for (const places of allArrangements(a, b)) {
      const pieces = piecesFrom(places);
      const mine = shapeOf(board, pieces);
      const other = shapeBySamples(
        a,
        b,
        places.map((place) => place.corners),
      );
      assert.equal(mine.shape, other.shape, `${a},${b}: ${JSON.stringify(pieces)}`);
      // 빈 곳은 늘 a × a + b × b칸이다(점으로 어림한 넓이. 비스듬한 변을 따라 한 칸에 8개씩 찍은 점의 반 줄쯤 어긋날 수 있다)
      assert.ok(Math.abs(other.area - emptyOf(board)) < 0.5 + (a + b) / 8, `${a},${b}: ${other.area}`);
      tally[mine.shape] += 1;
      if (mine.shape === 'tilt') {
        assert.ok(other.squares[0].tilted);
        assert.equal(mine.squares[0].area, emptyOf(board));
      }
      if (mine.shape === 'two') assert.deepEqual(mine.squares.map((square) => square.area), [a * a, b * b].sort((p, q) => p - q));
    }
    assert.equal(tally.tilt, 1, `${a},${b}`);
    assert.equal(tally.two, a === b ? 8 : 4, `${a},${b}`);
    assert.deepEqual(countArrangements(board, { shapes: true }), { all: tally.tilt + tally.two + tally.other, ...tally });
  }
});

test('두 가지 놓기: 뒤집지 않고 돌리기만 해도 모든 크기에서 두 모양이 다 된다. 빈 곳은 a × a + b × b칸이다', () => {
  for (const [a, b] of SIZES) {
    const board = boardOf(a, b);
    for (const goal of ['tilt', 'two']) {
      const pieces = arrangementOf(board, goal);
      assert.ok(piecesOk(board, pieces) && allPlaced(pieces), `${a},${b} ${goal}`);
      const found = shapeOf(board, pieces);
      assert.equal(found.shape, goal, `${a},${b} ${goal}`);
      const triangles = pieces.map((piece) => placed(a, b, piece.turn, piece.at));
      // 겹친 넓이로 따져도 겹치지 않는다
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(!overlaps(triangles[i], triangles[j]));
      // 칸마다 썰어 더한 빈 넓이와, 판에서 삼각형 넷의 넓이(신발끈 공식)를 뺀 것이 같다
      const kinds = cellKinds(a, b, triangles);
      const byArea = totalOf(board) - triangles.reduce((sum, triangle) => sum + areaOf(triangle), 0);
      assert.ok(Math.abs(kinds.empty - byArea) < 1e-9);
      assert.equal(byArea, a * a + b * b);
      assert.equal(emptyOf(board), a * a + b * b);
      if (goal === 'tilt') assert.equal(found.squares[0].area, a * a + b * b);
      else assert.deepEqual(found.squares.map((square) => square.area), [a * a, b * b].sort((p, q) => p - q));
    }
  }
});

test('칸마다 빈 넓이: 다 빈 칸, 반만 빈 칸, 조금 빈 칸의 수가 세로로 썰어 더한 것과 같다', () => {
  const check = (board, pieces) => {
    const mine = cellsOf(board, pieces);
    const triangles = pieces.filter((piece) => piece.at).map((piece) => placed(board.a, board.b, piece.turn, piece.at));
    const other = cellKinds(board.a, board.b, triangles);
    assert.deepEqual(
      mine.cells.map((cell) => cell.kind),
      other.kinds,
      JSON.stringify(pieces),
    );
    assert.deepEqual([mine.whole, mine.half, mine.part], [other.whole, other.half, other.part]);
    return mine;
  };
  for (const [a, b] of SIZES) for (const goal of ['tilt', 'two']) check(boardOf(a, b), arrangementOf(boardOf(a, b), goal));
  // 3×3 판의 모든 놓기에서도 같고, 빈 넓이를 다 더하면 늘 5칸이다
  const board = boardOf(1, 2);
  for (const places of allArrangements(1, 2)) {
    const mine = check(board, piecesFrom(places));
    assert.equal(mine.cells.reduce((sum, cell) => sum + cell.empty, 0), 5 * mine.unit);
  }
  // 판에 둘만 놓아도 센다
  check(boardOf(2, 3), [{ turn: 0, at: [0, 0] }, { turn: 1, at: [1, 2] }, { turn: 0, at: null }, { turn: 3, at: null }]);
  // 첫 판(1칸과 2칸)의 비스듬한 정사각형: 다 빈 칸 하나, 조금 빈 칸 여덟
  assert.deepEqual(
    (({ whole, half, part }) => ({ whole, half, part }))(cellsOf(board, arrangementOf(board, 'tilt'))),
    { whole: 1, half: 0, part: 8 },
  );
  // 3칸과 4칸: 다 빈 칸 13, 조금 빈 칸 24. 두 변이 같으면 반만 빈 칸이 생긴다
  assert.deepEqual([cellsOf(boardOf(3, 4), arrangementOf(boardOf(3, 4), 'tilt'))].map(({ whole, half, part }) => [whole, half, part])[0], [13, 0, 24]);
  assert.deepEqual([cellsOf(boardOf(2, 2), arrangementOf(boardOf(2, 2), 'tilt'))].map(({ whole, half, part }) => [whole, half, part])[0], [4, 8, 0]);
});

test('돌리기: 판의 테두리에 붙은 쪽은 붙은 채로, 아니면 네모의 가운데를 두고 돌리고, 판 밖으로 나가면 판 안으로 민다. 네 귀퉁이의 삼각형은 귀퉁이에 남는다', () => {
  for (const [a, b] of SIZES) {
    const board = boardOf(a, b);
    for (const place of placesOf(board)) {
      const piece = { turn: place.turn, at: place.at };
      const at = turnedAt(board, piece);
      assert.equal(fitOf(board, trayPieces(), 0, (piece.turn + 1) % 4, at), 'ok', `${a},${b} ${JSON.stringify(piece)}`);
    }
    const n = a + b;
    // 왼쪽 위 귀퉁이에 있던 삼각형은 돌려도 왼쪽 위 귀퉁이에 있다
    assert.deepEqual(turnedAt(board, { turn: 0, at: [0, 0] }), [0, 0]);
    // 오른쪽 아래 귀퉁이에 있던 삼각형은 돌려도 오른쪽 아래 귀퉁이에 닿는다
    const next = turnedAt(board, { turn: 2, at: [n - a, n - b] });
    const box = boxOf(board, 3);
    assert.deepEqual([next[0] + box.w, next[1] + box.h], [n, n]);
  }
});

test('놓인 조각 확인: 판 밖, 겹침, 돌린 수가 틀린 것을 받지 않는다', () => {
  const board = boardOf(1, 2);
  assert.ok(piecesOk(board, trayPieces()));
  assert.ok(piecesOk(board, arrangementOf(board, 'tilt')));
  assert.ok(!piecesOk(board, trayPieces().slice(0, 3)));
  assert.ok(!piecesOk(board, [{ turn: 0, at: [0, 0] }, { turn: 0, at: [0, 0] }, { turn: 0, at: null }, { turn: 0, at: null }]));
  assert.ok(!piecesOk(board, [{ turn: 0, at: [3, 0] }, { turn: 0, at: null }, { turn: 0, at: null }, { turn: 0, at: null }]));
  assert.ok(!piecesOk(board, [{ turn: 4, at: null }, { turn: 0, at: null }, { turn: 0, at: null }, { turn: 0, at: null }]));
  assert.ok(!piecesOk(board, [{ turn: 0, at: [0.5, 0] }, { turn: 0, at: null }, { turn: 0, at: null }, { turn: 0, at: null }]));
  assert.equal(shapeOf(board, trayPieces()), null);
});
