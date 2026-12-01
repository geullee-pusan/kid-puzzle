// 제 몸에 닿지 않는 가장 긴 뱀의 판과 풀이 프로그램 점검.
// 한 칸 자라기, 닿는 칸, 막힘, 가장 긴 뱀의 길이를 다른 방법(tests/helpers/brute-snake.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRng, randInt } from '../src/core/rng.js';
import { checkBoard, firstPath, isStuck, longest, maxByStart, nextCells, placeOf, solve, stepCheck, stripMax, touchedCells, validPath } from '../src/core/snake.js';
import { bruteDeadEnds, bruteLayers, bruteLongest, bruteNext, bruteTouched, bruteValid, open } from './helpers/brute-snake.js';

const board = (w, h, rocks = [], start = null) => ({ w, h, rocks, start, strip: false });

/** 아무렇게나 돌을 놓은 판 */
function randomBoard(rng, maxSide = 5) {
  const w = randInt(rng, 2, maxSide);
  const h = randInt(rng, 2, maxSide);
  const rocks = new Set();
  const count = randInt(rng, 0, Math.floor((w * h) / 4));
  while (rocks.size < count) rocks.add(randInt(rng, 0, w * h - 1));
  return board(w, h, [...rocks].sort((a, b) => a - b));
}

test('판의 규격: 크기(2~6, 줄 판은 세로 2~3에 가로 3~9), 돌, 출발 칸, 빈칸 두 칸 이상', () => {
  assert.equal(checkBoard(board(3, 3)), null);
  assert.equal(checkBoard(board(6, 6, [0, 35], 7)), null);
  assert.equal(checkBoard({ w: 9, h: 2, rocks: [], start: null, strip: true }), null);
  assert.notEqual(checkBoard(board(7, 3)), null);
  assert.notEqual(checkBoard(board(1, 3)), null);
  assert.notEqual(checkBoard({ w: 9, h: 4, rocks: [], start: null, strip: true }), null);
  assert.notEqual(checkBoard({ w: 5, h: 2, rocks: [1], start: null, strip: true }), null);
  assert.notEqual(checkBoard(board(3, 3, [4], 4)), null);
  assert.notEqual(checkBoard(board(3, 3, [2, 1])), null);
  assert.notEqual(checkBoard(board(2, 2, [0, 1, 2])), null);
  assert.notEqual(checkBoard({ w: 3, h: 3, rocks: [], start: null }), null);
  assert.deepEqual(firstPath(board(3, 3)), []);
  assert.deepEqual(firstPath(board(3, 3, [], 5)), [5]);
  assert.deepEqual([0, 1, 4].map((cell) => placeOf(3, 3, cell)), ['corner', 'edge', 'inner']);
});

test('한 칸 자라기: 받는 칸과 받지 않는 까닭이 칸 둘씩 모두 견준 것과 같다. 몸에 닿으면 닿는 몸의 칸을 모두 짚는다', () => {
  const rng = createRng(20261202);
  let touches = 0;
  for (let round = 0; round < 150; round++) {
    const b = randomBoard(rng);
    const free = [];
    for (let cell = 0; cell < b.w * b.h; cell++) if (!b.rocks.includes(cell)) free.push(cell);
    let path = [free[randInt(rng, 0, free.length - 1)]];
    for (let step = 0; step < 30; step++) {
      for (let cell = 0; cell < b.w * b.h; cell++) {
        const check = stepCheck(b, path, cell);
        assert.equal(check.ok, bruteValid(b, [...path, cell]), `${JSON.stringify(b)} ${path} + ${cell}`);
        if (check.reason === 'touch') {
          touches += 1;
          assert.deepEqual(check.touching, path.slice(0, -1).filter((body) => Math.abs((body % b.w) - (cell % b.w)) + Math.abs(Math.floor(body / b.w) - Math.floor(cell / b.w)) === 1));
        }
        if (check.reason === 'rock') assert.ok(b.rocks.includes(cell));
        if (check.reason === 'body') assert.ok(path.includes(cell));
      }
      assert.deepEqual([...nextCells(b, path)].sort((x, y) => x - y), bruteNext(b, path));
      assert.deepEqual(touchedCells(b, path), bruteTouched(b, path));
      assert.equal(isStuck(b, path), bruteNext(b, path).length === 0);
      assert.ok(validPath(b, path));
      const next = nextCells(b, path);
      if (next.length === 0) break;
      path = [...path, next[randInt(rng, 0, next.length - 1)]];
    }
  }
  assert.ok(touches > 100);
  // 출발 칸이 정해진 판은 그 칸에서만 시작한다
  const fixed = board(3, 3, [], 4);
  assert.deepEqual(stepCheck(fixed, [], 0), { ok: false, reason: 'start' });
  assert.deepEqual(stepCheck(fixed, [], 4), { ok: true });
  assert.equal(validPath(fixed, [0, 1]), false);
  // 모서리끼리 닿는 것은 괜찮다: 3×3에서 0 → 1 → 4 다음의 5는 0과 모서리로만 닿는다
  assert.equal(stepCheck(board(3, 3), [0, 1, 4], 5).ok, true);
  assert.deepEqual(stepCheck(board(3, 3), [0, 1, 4], 3), { ok: false, reason: 'touch', touching: [0] });
});

test('가장 긴 뱀: 돌 없는 판(가로세로 2~5칸, 모든 출발 칸)과 돌이 있는 판에서 다른 방법과 같고, 그린 뱀이 규칙을 지킨다', () => {
  for (let w = 2; w <= 5; w++) {
    for (let h = 2; h <= 5; h++) {
      if (w * h > 20) continue;
      const b = board(w, h);
      const found = solve(b);
      assert.equal(found.max, bruteLongest(b), `${w}×${h}`);
      assert.equal(found.path.length, found.max);
      assert.ok(bruteValid(b, found.path));
      // 출발 칸마다(칸이 열여섯 개까지인 판)
      if (w * h > 16) continue;
      const byStart = maxByStart(b);
      for (let cell = 0; cell < w * h; cell++) assert.equal(byStart[cell], bruteLongest(board(w, h, [], cell)), `${w}×${h} 출발 ${cell}`);
      assert.equal(Math.max(...byStart), found.max);
    }
  }
  const rng = createRng(74);
  for (let round = 0; round < 40; round++) {
    const b = randomBoard(rng);
    const found = solve(b);
    assert.equal(found.max, bruteLongest(b), JSON.stringify(b));
    assert.ok(bruteValid(b, found.path));
    assert.equal(found.path.length, found.max);
  }
  // 큰 판 두 개: 5×5(17칸)과 6×6(24칸)
  assert.equal(solve(board(5, 5)).max, 17);
  assert.equal(bruteLongest(board(5, 5)), 17);
  assert.equal(bruteLongest(board(6, 6)), 24);
  assert.equal(solve(board(6, 6)).max, 24);
  assert.ok(bruteValid(board(6, 6), solve(board(6, 6)).path));
  // 같은 판을 다시 물으면 적어 둔 것을 준다
  assert.equal(solve(board(6, 6)), solve(board(6, 6)));
  assert.equal(longest(board(3, 3), { from: 4 }).max, 3);
});

test('풀이 프로그램이 알려 준 것: 3×3은 가운데에서 출발하면 3칸, 다른 칸은 7칸. 4×4는 어디서 출발해도 11칸. 5×5는 출발 칸에 따라 15~17칸', () => {
  assert.deepEqual(maxByStart(board(3, 3)), [7, 7, 7, 7, 3, 7, 7, 7, 7]);
  assert.deepEqual(new Set(maxByStart(board(4, 4))), new Set([11]));
  assert.deepEqual([...new Set(maxByStart(board(5, 5)))].sort(), [15, 16, 17]);
  assert.equal(maxByStart(board(5, 5))[12], 17);
  assert.equal(maxByStart(board(5, 5))[0], 17);
  assert.equal(maxByStart(board(5, 5))[2], 15);
});

test('줄 판: 두 줄 판은 가로 n칸에서 3n을 2로 나눠 올린 수(가로가 두 칸 늘면 세 칸씩), 세 줄 판은 2칸씩 늘다가 가로 6칸에서 3칸이 는다', () => {
  for (let n = 1; n <= 9; n++) {
    const brute = bruteLongest(open(n, 2));
    assert.equal(brute, Math.ceil((3 * n) / 2), `2×${n}`);
    if (n >= 2) assert.equal(stripMax(2, n), brute);
  }
  const three = [2, 3, 4, 5, 6, 7].map((n) => bruteLongest(open(n, 3)));
  assert.deepEqual(three, [5, 7, 9, 11, 14, 16]);
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((n) => stripMax(3, n)), three);
  // 그 뒤로도 2칸씩(가로 8, 9칸에서 18, 20칸)
  assert.deepEqual([8, 9].map((n) => stripMax(3, n)), [18, 20]);
});

test('두 칸씩 두 줄인 네모에는 뱀이 세 칸까지만 들어간다(3×3과 4×4의 모든 뱀에서)', () => {
  for (const [w, h] of [[3, 3], [4, 4], [4, 3]]) {
    const { layers } = bruteLayers(board(w, h));
    let seen = 0;
    for (const layer of layers) {
      for (const path of layer) {
        seen += 1;
        const cells = new Set(path);
        for (let y = 0; y + 1 < h; y++) {
          for (let x = 0; x + 1 < w; x++) {
            const square = [y * w + x, y * w + x + 1, (y + 1) * w + x, (y + 1) * w + x + 1];
            assert.ok(square.filter((cell) => cells.has(cell)).length <= 3);
          }
        }
      }
    }
    assert.ok(seen > 100);
  }
});

test('막힌 뱀의 길이: 가운데에 돌이 있는 3×3 판은 어떻게 그려도 7칸에서 막힌다(실패할 수 없는 첫 판). 돌 없는 3×3에는 6칸에서 막히는 뱀이 없다', () => {
  assert.deepEqual(bruteDeadEnds(board(3, 3, [4])), [7]);
  assert.equal(solve(board(3, 3, [4])).max, 7);
  assert.deepEqual(bruteDeadEnds(board(3, 3)), [3, 4, 5, 7]);
});
