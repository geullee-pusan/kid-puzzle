// 선 그어 칸 차지의 규칙과 풀이 프로그램 점검. 다른 방법(tests/helpers/brute-boxes.js: 선을 두 점의 자리로 적고,
// 적어 두지 않는 탐색과 글자 이름으로 적어 두는 탐색)으로 다시 구해 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LIMITS,
  bestLines,
  checkBoard,
  closesOf,
  finishedCount,
  futureOf,
  givenBy,
  lineCount,
  lineValue,
  lostStreak,
  moveValues,
  pickMove,
  replay,
  shapeOf,
  simpleOptions,
  sizeOk,
  slipsOf,
  solve,
  teacherMove,
  threeFacts,
  valueAt,
  whyOpen,
} from '../src/core/boxes.js';
import { createRng } from '../src/core/rng.js';
import { drawnSet, followTrail, geometry, memoSolver, plainValue, segmentOf, simpleMoves } from './helpers/brute-boxes.js';

const board = (rows, cols, drawn = [], first = null) => ({ rows, cols, drawn, first });
const maskOf = (lines) => lines.reduce((bits, line) => bits | (1 << line), 0);

test('판의 모양: 선의 수는 (세로 + 1) × 가로 + 세로 × (가로 + 1)이고, 선마다 이웃한 두 점을 잇고, 칸마다 네 변이 있다', () => {
  for (let rows = 1; rows <= 3; rows++) {
    for (let cols = 1; cols <= 5; cols++) {
      if (!sizeOk(rows, cols)) continue;
      const shape = shapeOf(rows, cols);
      assert.equal(shape.L, lineCount(rows, cols));
      shape.ends.forEach(([[ax, ay], [bx, by]], line) => {
        assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1);
        assert.equal(`${ax},${ay}-${bx},${by}`, segmentOf(rows, cols, line));
      });
      // 칸마다 네 변: 점 자리로 적은 칸과 같다
      const geo = geometry(rows, cols);
      shape.boxes.forEach((sides, box) => assert.deepEqual(sides.map((line) => segmentOf(rows, cols, line)).sort(), [...geo.boxes[box]].sort()));
    }
  }
  // 쓸 수 있는 크기는 선이 17개까지
  assert.deepEqual(
    [1, 2, 3].flatMap((rows) => [1, 2, 3, 4, 5].filter((cols) => sizeOk(rows, cols)).map((cols) => `${rows}x${cols}`)),
    ['1x1', '1x2', '1x3', '1x4', '1x5', '2x1', '2x2', '2x3', '3x1', '3x2'],
  );
  assert.equal(LIMITS.lines, 17);
  assert.equal(lineCount(3, 3), 24);
});

test('판으로 쓸 수 있는 값: 크기, 처음 선(작은 것부터, 겹치지 않게), 그을 선이 하나는 남는다, 먼저 긋는 쪽', () => {
  assert.equal(checkBoard(board(2, 2)), null);
  assert.equal(checkBoard(board(2, 2, [0, 5], 'kid')), null);
  assert.equal(checkBoard(board(3, 3)), 'size');
  assert.equal(checkBoard(board(0, 2)), 'size');
  assert.equal(checkBoard(board(2, 2, [5, 0])), 'drawn');
  assert.equal(checkBoard(board(2, 2, [0, 0])), 'drawn');
  assert.equal(checkBoard(board(2, 2, [12])), 'drawn');
  assert.equal(checkBoard(board(1, 1, [0, 1, 2, 3])), 'full');
  assert.equal(checkBoard(board(1, 1, [], 'me')), 'first');
});

test('긋기: 네 번째 변을 그은 쪽이 칸을 갖고 한 번 더 긋는다. 한 선으로 두 칸을 닫을 수 있다. 다 그으면 칸이 많은 쪽이 이긴다', () => {
  // 칸 하나: 선생님, 나, 선생님, 나 → 네 번째 선을 내가 그어 칸을 갖는다
  const one = replay(board(1, 1, [], 'teacher'), [0, 1, 2, 3], 'teacher');
  assert.equal(one.over, true);
  assert.deepEqual([one.kid, one.teacher, one.winner], [1, 0, 'kid']);
  assert.deepEqual(one.placed.map((item) => item.by), ['teacher', 'kid', 'teacher', 'kid']);
  // 1×2: 가운데 세로선을 빼고 모두 그은 뒤 가운데 선 하나로 두 칸을 닫는다
  const shape = shapeOf(1, 2);
  const middle = shape.H + 1;
  const outer = [...Array(shape.L).keys()].filter((line) => line !== middle);
  assert.equal(closesOf(shape, maskOf(outer), middle), 2);
  const two = replay(board(1, 2, outer, 'kid'), [middle], 'kid');
  assert.deepEqual([two.kid, two.teacher, two.winner, two.placed[0].took], [2, 0, 'kid', 2]);
  // 칸을 닫으면 차례가 그대로다. 닫지 못하면 넘어간다
  const again = replay(board(1, 1, [0, 1, 2], 'kid'), [3], 'kid');
  assert.equal(again.placed[0].took, 1);
  const pass = replay(board(2, 2, [], 'kid'), [0], 'kid');
  assert.equal(pass.next, 'teacher');
  // 벌써 그어진 선이나 판 밖의 선은 그을 수 없다
  assert.equal(replay(board(2, 2, [0], 'kid'), [0], 'kid').ok, false);
  assert.equal(replay(board(2, 2, [], 'kid'), [12], 'kid').ok, false);
  // 처음부터 닫힌 칸은 누구의 칸도 아니다
  const given = replay(board(1, 2, [0, 2, 4, 5]), [], 'kid');
  assert.deepEqual(given.owners, ['given', null]);
});

test('아무렇게나 그은 판 200개: 점의 자리로 따라간 칸의 주인과 칸 수, 다음 차례가 같다', () => {
  const rng = createRng(20261203);
  const sizes = [[1, 1], [1, 2], [2, 2], [1, 4], [2, 3], [3, 2], [1, 5]];
  for (let round = 0; round < 200; round++) {
    const [rows, cols] = sizes[round % sizes.length];
    const L = lineCount(rows, cols);
    const order = [...Array(L).keys()].sort(() => rng() - 0.5);
    const given = order.slice(0, round % 4).sort((a, b) => a - b);
    const trail = order.slice(round % 4, round % 4 + 1 + (round % L));
    const first = round % 2 === 0 ? 'kid' : 'teacher';
    const now = replay(board(rows, cols, given), trail, first);
    const other = followTrail(rows, cols, given, trail, first);
    assert.deepEqual([now.kid, now.teacher, now.owners], [other.kid, other.teacher, other.owners], `${rows}x${cols} ${given} ${trail}`);
    if (!now.over) assert.equal(now.next, other.next);
  }
});

test('풀이 프로그램은 적어 두지 않고 모든 차례를 그어 본 값과 같다(칸 하나와 1×2의 모든 자리)', () => {
  for (const [rows, cols] of [[1, 1], [1, 2]]) {
    const shape = shapeOf(rows, cols);
    const geo = geometry(rows, cols);
    for (let mask = 0; mask < 2 ** shape.L; mask++) {
      const lines = [...Array(shape.L).keys()].filter((line) => mask & (1 << line));
      assert.equal(futureOf(shape, mask), plainValue(geo, drawnSet(rows, cols, lines)), `${rows}x${cols} ${lines}`);
    }
  }
});

test('풀이 프로그램은 글자 이름으로 적어 두는 탐색과 같다(2×2의 모든 자리 4,096개, 빈 2×3)', () => {
  const shape = shapeOf(2, 2);
  const geo = geometry(2, 2);
  const other = memoSolver(geo);
  for (let mask = 0; mask < 2 ** shape.L; mask++) {
    const lines = [...Array(shape.L).keys()].filter((line) => mask & (1 << line));
    assert.equal(futureOf(shape, mask), other.value(drawnSet(2, 2, lines)), `${lines}`);
  }
  assert.equal(other.size(), 4096);
  assert.equal(futureOf(shapeOf(2, 3), 0), memoSolver(geometry(2, 3)).value(new Set()));
});

test('풀이 프로그램이 알려 준 것: 빈 판에서 둘 다 잘 그으면', () => {
  const firstValue = (rows, cols) => solve(board(rows, cols)).kid;
  // 칸 하나, 1×3, 1×5는 나중에 긋는 쪽이 1칸 차로 이긴다
  for (const [rows, cols] of [[1, 1], [1, 3], [1, 5]]) assert.equal(firstValue(rows, cols), -1, `${rows}x${cols}`);
  // 1×2와 1×4는 비긴다. 비기는 첫 선은 가운데 세로선 하나뿐이고 나머지는 2칸 차로 진다
  for (const [rows, cols] of [[1, 2], [1, 4]]) {
    const shape = shapeOf(rows, cols);
    assert.equal(firstValue(rows, cols), 0);
    const values = moveValues(board(rows, cols), [], 'kid');
    assert.deepEqual(values.filter((item) => item.value === 0).map((item) => item.line), [shape.H + cols / 2]);
    assert.ok(values.every((item) => item.value === 0 || item.value === -2));
  }
  // 2×2는 먼저 긋는 쪽이 3 대 1. 바깥 선 8가지가 이기고 안쪽 선 4가지는 비긴다
  assert.equal(firstValue(2, 2), 2);
  const inner = [2, 3, 7, 10];
  for (const { line, value } of moveValues(board(2, 2), [], 'kid')) assert.equal(value, inner.includes(line) ? 0 : 2, `선 ${line}`);
  // 2×3과 3×2는 나중에 긋는 쪽이 4 대 2. 첫 선 17가지가 모두 2칸 차로 진다
  for (const [rows, cols] of [[2, 3], [3, 2]]) {
    assert.equal(firstValue(rows, cols), -2);
    assert.ok(moveValues(board(rows, cols), [], 'kid').every((item) => item.value === -2));
  }
  assert.deepEqual(solve(board(2, 3)), { possible: true, kid: -2, teacher: 2, value: null, boxes: 6 });
});

test('값: 이미 차지한 칸도 넣고, 둘 차례인 쪽이 바뀌면 부호가 바뀐다. 가장 좋은 선은 값이 가장 좋은 선이다', () => {
  const b = board(1, 4, [0, 1, 2, 3, 6, 7, 9], 'kid');
  assert.equal(valueAt(b, [], 'kid'), 2);
  assert.equal(valueAt(b, [], 'teacher'), -2);
  // 한 칸을 내주면(왼쪽 칸의 변) 3 대 1, 세 칸 쪽을 열면 1 대 3
  assert.deepEqual(bestLines(b, [], 'kid'), [4, 8]);
  assert.equal(valueAt(b, [4], 'kid'), 2);
  assert.equal(valueAt(b, [5], 'kid'), -2);
  const shape = shapeOf(1, 4);
  assert.equal(lineValue(shape, maskOf(b.drawn), 5), -2);
  // 끝난 판은 그 값이다
  assert.equal(valueAt(board(1, 1, [], 'teacher'), [0, 1, 2, 3], 'teacher'), 1);
});

test('세 변 칸 보기: 세 변이 그어진 칸과, 그으면 세 변 칸이 생기는 선(두 변이 그어진 칸에 맞닿은 선)만 적는다', () => {
  const b = board(1, 3, [0, 1, 3, 6]);
  const facts = threeFacts(b, maskOf(b.drawn));
  // 왼쪽 칸: 위, 아래, 왼쪽 → 세 변. 가운데 칸: 위만. 오른쪽 칸: 없음
  assert.deepEqual(facts.ready, [0]);
  const geo = geometry(1, 3);
  const drawn = drawnSet(1, 3, b.drawn);
  const expected = [...Array(10).keys()].filter((line) => {
    const segment = segmentOf(1, 3, line);
    return !drawn.has(segment) && geo.boxes.some((sides) => sides.includes(segment) && sides.filter((side) => drawn.has(side)).length === 2);
  });
  assert.deepEqual(facts.gives, expected);
});

test('쉬운 선생님: 닫을 칸이 있으면 닫고, 없으면 세 변 칸을 만들지 않는 선, 없으면 상대가 이어서 가져갈 칸이 가장 적은 선(규칙 글로 다시 적은 것과 같다)', () => {
  const rng = createRng(7);
  for (const [rows, cols] of [[2, 2], [1, 4], [2, 3]]) {
    const shape = shapeOf(rows, cols);
    const geo = geometry(rows, cols);
    for (let k = 0; k < 120; k++) {
      let mask = 0;
      for (let line = 0; line < shape.L; line++) if (rng() < 0.55) mask |= 1 << line;
      if (mask === 2 ** shape.L - 1) continue;
      const lines = [...Array(shape.L).keys()].filter((line) => mask & (1 << line));
      const mine = simpleOptions(shape, mask).map((line) => segmentOf(rows, cols, line)).sort();
      assert.deepEqual(mine, simpleMoves(geo, drawnSet(rows, cols, lines)).sort(), `${rows}x${cols} ${lines}`);
    }
  }
  // 1×4 끝 무렵: 한 칸을 내주는 선(이어서 가져갈 칸 1개)을 고른다
  const shape = shapeOf(1, 4);
  const mask = maskOf([0, 1, 2, 3, 6, 7, 9]);
  assert.deepEqual(simpleOptions(shape, mask), [4, 8]);
  assert.equal(givenBy(shape, mask, 5), 3);
});

test('잘 두는 선생님은 늘 가장 좋은 선 가운데에서 긋고, 쉬운 선생님은 고를 수 있는 선 가운데에서 긋는다. 같은 자리면 같은 선이다', () => {
  const b = board(2, 3, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 'teacher');
  const best = bestLines(b, [], 'teacher');
  for (let seed = 1; seed <= 20; seed++) assert.ok(best.includes(pickMove(b, [], 'teacher', createRng(seed), 'best')));
  assert.deepEqual(best, [10]);
  const simple = simpleOptions(shapeOf(2, 3), maskOf(b.drawn));
  for (let seed = 1; seed <= 20; seed++) assert.ok(simple.includes(pickMove(b, [], 'teacher', createRng(seed), 'simple')));
  // 선생님 차례가 아니면 긋지 않는다
  assert.equal(teacherMove(b, [], { first: 'kid' }), null);
  assert.equal(teacherMove(b, [], { level: 3, seed: 1, first: 'teacher' }), teacherMove(b, [], { level: 3, seed: 1, first: 'teacher' }));
});

test('아이가 이기는(비기는) 자리에서 더 나쁜 자리로 보낸 선을 찾는다', () => {
  const b = board(2, 3, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 'kid');
  // 다 가져가면(10, 11, 12) 둘째 선에서 이기는 자리가 비기는 자리로 바뀐다(셋째 칸은 이제 내주어도 다른 줄을 열어야 한다)
  assert.deepEqual(slipsOf(b, [10, 11, 12], 'kid'), [2]);
  // 한 칸만 갖고 끝의 선을 그으면 그대로 이기는 자리다
  assert.deepEqual(slipsOf(b, [10, 12], 'kid'), []);
});

test('빈 2×3 판을 처음부터 따지는 데 1초가 걸리지 않는다', () => {
  for (const [rows, cols] of [[2, 3], [3, 2], [1, 5]]) {
    const start = performance.now();
    solve(board(rows, cols));
    assert.ok(performance.now() - start < 1000, `${rows}x${cols}`);
  }
});

/** 끝까지 둔 게임의 기록 하나 */
const finished = (more = {}) => ({ kind: 'round', id: `r-${more.id ?? 1}`, format: 'boxes', outcome: 'solved', winner: 'kid', ...more });

test('지난 기록: 끝까지 둔 게임이 두 판이면 "왜 그럴까?"가 열리고, 연달아 진 판을 센다(작은 판은 세지 않는다)', () => {
  assert.equal(whyOpen([finished()]), false);
  assert.equal(whyOpen([finished({ id: 1 }), finished({ id: 2, winner: 'draw' })]), true);
  assert.equal(finishedCount([finished({ id: 1 }), finished({ id: 2, side: true }), finished({ id: 3, outcome: 'quit' })]), 1);
  assert.equal(lostStreak([finished({ id: 1 }), finished({ id: 2, winner: 'teacher' }), finished({ id: 3, winner: 'teacher' })]), 2);
  assert.equal(lostStreak([finished({ id: 1, winner: 'teacher' }), finished({ id: 2, winner: 'draw' })]), 0);
});
