// 점 지워 네모 없애기의 점 판과 풀이 프로그램 점검.
// 정사각형, 남은 정사각형, 점마다 정사각형 수, 가장 적게 지우는 수, 꼭짓점을 나누지 않는 정사각형을 다른 방법(tests/helpers/brute-nosquare.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAKE_LIMIT, MAX_SIDE, apartSquares, boardSquares, busyOf, checkBoard, fewestRemoval, leftSquares, solve, squaresOf, validRemoved } from '../src/core/nosquare.js';
import { createRng, randInt } from '../src/core/rng.js';
import { breaksAll, bruteFewest, brutePacking, bruteSquares, isSquare, pointFewest } from './helpers/brute-nosquare.js';

const keys = (groups) => groups.map((group) => [...group].sort((a, b) => a - b).join(',')).sort();
const board = (n, tilt, holes = []) => ({ n, tilt, holes });

test('판의 규격: 크기(3~6), 비스듬한 것을 세는지, 빠진 자리(작은 것부터, 판 안, 점이 넷은 남게)', () => {
  assert.equal(checkBoard(board(3, false)), null);
  assert.equal(checkBoard(board(6, true, [0, 35])), null);
  assert.notEqual(checkBoard(board(2, false)), null);
  assert.notEqual(checkBoard(board(7, false)), null);
  assert.notEqual(checkBoard({ n: 4, tilt: 1, holes: [] }), null);
  assert.notEqual(checkBoard(board(4, false, [3, 1])), null);
  assert.notEqual(checkBoard(board(4, false, [16])), null);
  assert.notEqual(checkBoard(board(3, false, [0, 1, 2, 3, 4, 5])), null);
  assert.equal(MAX_SIDE, 6);
  assert.ok(validRemoved(board(3, false, [4]), [0, 8]));
  assert.equal(validRemoved(board(3, false, [4]), [4]), false);
  assert.equal(validRemoved(board(3, false), [8, 0]), false);
});

test('정사각형: 네 점씩 여섯 거리로 가려 모은 것과 같다. 반듯한 것은 5, 14, 30, 55개, 비스듬한 것까지 6, 20, 50, 105개', () => {
  const counts = { false: [], true: [] };
  for (let n = 3; n <= 6; n++) {
    for (const tilt of [false, true]) {
      const list = squaresOf(n, tilt);
      assert.deepEqual(keys(list.map((square) => square.corners)), keys(bruteSquares(n, { tilt })), `${n} ${tilt}`);
      // 꼭짓점은 도는 차례대로 적혀 있다(그림의 테두리가 엇갈리지 않는다): 이웃한 두 꼭짓점의 거리가 모두 같다
      for (const { corners, tilted } of list) {
        assert.ok(isSquare(n, corners, { tilt: true }));
        assert.equal(isSquare(n, corners, { tilt: false }), !tilted);
        const at = (point) => [point % n, Math.floor(point / n)];
        const side = (a, b) => (at(a)[0] - at(b)[0]) ** 2 + (at(a)[1] - at(b)[1]) ** 2;
        assert.equal(new Set([0, 1, 2, 3].map((i) => side(corners[i], corners[(i + 1) % 4]))).size, 1);
      }
      counts[tilt].push(list.length);
    }
  }
  assert.deepEqual(counts.false, [5, 14, 30, 55]);
  assert.deepEqual(counts.true, [6, 20, 50, 105]);
});

test('남은 정사각형과 점마다 정사각형 수: 아무렇게나 지운 판에서 다른 방법과 같다', () => {
  const rng = createRng(11);
  for (let round = 0; round < 40; round++) {
    const n = randInt(rng, 3, 5);
    const tilt = rng() < 0.5;
    const holes = [];
    const removed = [];
    for (let point = 0; point < n * n; point++) {
      const roll = rng();
      if (roll < 0.1) holes.push(point);
      else if (roll < 0.3) removed.push(point);
    }
    const here = board(n, tilt, holes);
    const left = bruteSquares(n, { tilt, gone: [...holes, ...removed] });
    assert.deepEqual(keys(leftSquares(here, removed).map((square) => square.corners)), keys(left));
    const busy = busyOf(here, removed);
    for (let point = 0; point < n * n; point++) {
      if (holes.includes(point) || removed.includes(point)) assert.equal(busy.has(point), false);
      else assert.equal(busy.get(point), left.filter((four) => four.includes(point)).length);
    }
  }
});

test('가장 적게 지우는 수: 3×3과 4×4 판의 빠진 자리가 둘까지인 모든 판에서 모든 경우를 해 본 수와 같고, 알려 준 지우기로 정사각형이 모두 깨진다', () => {
  for (const n of [3, 4]) {
    for (const tilt of [false, true]) {
      const N = n * n;
      const sets = [[]];
      for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) sets.push([a, b]);
      {
        for (const holes of sets) {
          const here = board(n, tilt, holes);
          const found = fewestRemoval(here);
          assert.ok(found.done);
          assert.equal(found.fewest, bruteFewest(here), JSON.stringify(here));
          assert.equal(found.removed.length, found.fewest);
          assert.ok(breaksAll(here, found.removed));
        }
      }
      // 빠진 자리가 하나인 판
      for (let a = 0; a < N; a++) assert.equal(solve(board(n, tilt, [a])).fewest, bruteFewest(board(n, tilt, [a])));
    }
  }
});

test('가장 적게 지우는 수: 빠진 점이 없는 판은 3×3부터 6×6까지 반듯한 것만 2, 4, 8, 12개, 비스듬한 것까지 3, 6, 10, 15개(점마다 정하는 다른 찾기와 같다)', () => {
  const found = { false: [], true: [] };
  for (let n = 3; n <= 6; n++) {
    for (const tilt of [false, true]) {
      const here = board(n, tilt);
      const result = fewestRemoval(here, { limit: MAKE_LIMIT });
      assert.ok(result.done, `${n} ${tilt}`);
      assert.ok(breaksAll(here, result.removed));
      assert.equal(result.fewest, pointFewest(here), `${n} ${tilt}`);
      if (n <= 5) assert.equal(result.fewest, bruteFewest(here));
      found[tilt].push(result.fewest);
    }
  }
  assert.deepEqual(found.false, [2, 4, 8, 12]);
  assert.deepEqual(found.true, [3, 6, 10, 15]);
  // 갈래의 위 끝을 넘으면 멈추고 끝까지 따지지 못했다고 알린다
  assert.equal(fewestRemoval(board(6, true), { limit: 50 }).done, false);
});

test('5×5 판에 빠진 자리를 아무렇게나 둔 판: 점마다 정하는 다른 찾기와 같다', () => {
  const rng = createRng(5);
  for (let round = 0; round < 16; round++) {
    const tilt = round % 2 === 1;
    const holes = [];
    for (let point = 0; point < 25; point++) if (rng() < 0.15) holes.push(point);
    const here = board(5, tilt, holes);
    const found = solve(here);
    assert.equal(found.fewest, pointFewest(here), JSON.stringify(here));
    assert.ok(breaksAll(here, found.removed));
  }
});

test('꼭짓점을 나누지 않는 정사각형: 고른 것은 서로 꼭짓점을 나누지 않고, 수는 모든 경우를 해 본 것과 같으며 가장 적게 지우는 수를 넘지 않는다', () => {
  for (const [n, tilt] of [[3, false], [3, true], [4, false], [4, true], [5, false], [5, true]]) {
    const squares = boardSquares(board(n, tilt));
    const { count, picked } = apartSquares(squares);
    assert.equal(picked.length, count);
    const corners = picked.flatMap((index) => squares[index].corners);
    assert.equal(new Set(corners).size, corners.length);
    assert.equal(count, brutePacking(bruteSquares(n, { tilt })), `${n} ${tilt}`);
    assert.ok(count <= solve(board(n, tilt)).fewest);
  }
  // 둘이 같은 판은 빠진 점이 없는 판 가운데 4×4(반듯한 것만)뿐이다
  const same = [];
  for (let n = 3; n <= 5; n++) for (const tilt of [false, true]) if (apartSquares(boardSquares(board(n, tilt))).count === solve(board(n, tilt)).fewest) same.push(`${n}${tilt}`);
  assert.deepEqual(same, ['4false']);
});
