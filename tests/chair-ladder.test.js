// 의자 돌리기 사다리 점검: 단계마다의 판이 조건에 맞는지, 안 되는 판의 자리와 까닭, 첫 판들, 더 작은 판.
// 판정과 가장 적은 횟수는 다른 방법(tests/helpers/brute-chair.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, detour, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards, solveOnce, stepsBetween } from '../src/core/chair-ladder.js';
import { checkBoard, openMin, pairOf, samePose } from '../src/core/chair.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteArea, bruteMin } from './helpers/brute-chair.js';

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const boardsOf = (level) => SEEDS.map((seed) => generateBoard(level, seed).board);

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['turn', 'next', 'far', 'boxes', 'fewest', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 한 번이면 끝나는 3×3 방, 2단계 2번은 칸 두 개인 방에서 바로 옆 칸에 같은 방향(안 되는 판)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { w: 3, h: 3, boxes: [], start: { cell: 4, face: 0 }, target: { cell: 5, face: 1 } });
  assert.equal(bruteMin(first), 1);
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, first);
  const no = generateBoard(2, 2).board;
  assert.deepEqual(no, { w: 2, h: 1, boxes: [], start: { cell: 0, face: 0 }, target: { cell: 1, face: 0 } });
  assert.equal(bruteMin(no), null);
  assert.equal(solveOnce(no).reason, 'colour');
});

test('판마다 규격에 맞고, 같은 번호는 같은 판이며, 풀이 프로그램의 판정과 가장 적은 횟수가 다른 방법과 같다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const boards = boardsOf(rung.level);
    boards.forEach((board, index) => {
      const seed = index + 1;
      assert.equal(checkBoard(board), null);
      assert.ok(!samePose(board.start, board.target));
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      const found = solveOnce(board);
      assert.equal(found.min, bruteMin(board), `${rung.level}-${seed}`);
      // 안 되는 판은 그 단계의 정해진 자리에만 있다
      assert.equal(found.possible, !impossibleAt(rung, seed), `${rung.level}-${seed}`);
      if (found.possible) assert.ok(found.min >= rung.min[0] && found.min <= rung.min[1], `${rung.level}-${seed}: ${found.min}`);
      const [w, h] = [board.w, board.h];
      assert.ok(rung.sizes.some(([sw, sh]) => sw === w && sh === h) || (rung.level <= 2 && seed <= 2));
      assert.ok(board.boxes.length >= rung.boxes[0] && board.boxes.length <= rung.boxes[1]);
    });
    assert.ok(nextSeed(rung.level, 1) > 1);
  }
});

test('안 되는 판의 까닭은 보인다: 2·3단계는 짝이 다르고, 4단계는 2번 자리가 짝이 다른 판, 5번 자리가 상자가 막은 판이다', () => {
  for (const level of [2, 3, 4]) {
    const rung = rungOf(level);
    boardsOf(level).forEach((board, index) => {
      const seed = index + 1;
      if (!impossibleAt(rung, seed)) return;
      const found = solveOnce(board);
      const want = level === 4 && (seed - 1) % 6 === 4 ? 'walled' : 'colour';
      assert.equal(found.reason, want, `${level}-${seed}`);
      if (want === 'colour') assert.notEqual(pairOf(board.w, board.start), pairOf(board.w, board.target));
      else {
        // 짝은 같은데 점선 칸이 의자 칸과 이어진 바닥에 없다(막힌 곳이 판에 보인다)
        assert.equal(pairOf(board.w, board.start), pairOf(board.w, board.target));
        const area = bruteArea(board, board.start.cell);
        assert.ok(area.size >= 2 && !area.has(board.target.cell));
      }
      // 2단계는 모두 바로 옆 칸에 같은 방향, 3·4단계의 짝이 다른 판은 두 칸 넘게 떨어져 있다
      if (level === 2) {
        assert.equal(stepsBetween(board.w, board.start.cell, board.target.cell), 1);
        assert.equal(board.start.face, board.target.face);
      } else if (want === 'colour') assert.ok(stepsBetween(board.w, board.start.cell, board.target.cell) >= 2);
    });
  }
  // 안 되는 판은 여섯 판에 둘이고 연달아 나오지 않는다. 1·5단계에는 없다
  assert.deepEqual(SEEDS.slice(0, 6).map((seed) => impossibleAt(rungOf(2), seed)), [false, true, false, false, true, false]);
  assert.equal(SEEDS.some((seed) => impossibleAt(rungOf(1), seed) || impossibleAt(rungOf(5), seed)), false);
});

test('4·5단계의 되는 판은 상자 때문에 돌아가야 한다(상자가 없는 방에서보다 많이 돈다)', () => {
  for (const level of [4, 5]) {
    for (const board of boardsOf(level)) {
      const found = solveOnce(board);
      if (!found.possible) continue;
      assert.ok(detour(board));
      assert.ok(found.min > openMin(board.w, board.start, board.target));
    }
  }
});

test('더 작은 판: 방이 더 작고, 되는 판은 가장 적은 횟수가 많지 않고, 안 되는 판은 같은 까닭의 안 되는 판도 낸다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const board of boardsOf(rung.level).slice(0, 12)) {
      const from = solveOnce(board);
      const { yes, no } = smallBoards({ board });
      for (const small of [...yes, ...no]) {
        assert.equal(checkBoard(small), null);
        assert.ok(small.w * small.h < board.w * board.h);
        assert.equal(small.boxes.length > 0, board.boxes.length > 0);
      }
      for (const small of yes) {
        const min = bruteMin(small);
        assert.ok(min !== null && min >= 1);
        if (from.possible) assert.ok(min <= from.min);
      }
      if (from.possible) assert.equal(no.length, 0);
      for (const small of no) {
        assert.equal(bruteMin(small), null);
        assert.equal(solveOnce(small).reason, from.reason);
      }
      const first = SMALLER.chair({ mode: rung.mode, board }, 0);
      // 칸 두 개인 방(2단계 2번)만 더 줄일 수 없다
      if (board.w * board.h > 2) assert.ok(first && checkBoard(first.board) === null, `${rung.level}`);
      else assert.equal(first, null);
    }
  }
  assert.equal(SMALLER.chair({ board: null }), null);
});
