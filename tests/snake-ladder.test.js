// 제 몸에 닿지 않는 가장 긴 뱀 사다리 점검: 단계마다의 판이 조건에 맞는지, 첫 판들, 더 작은 판.
// 가장 긴 뱀의 길이는 다른 방법(tests/helpers/brute-snake.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, SMALL_FLOOR, TOP_LEVEL, connected, generateBoard, nextSeed, rungOf, smallBoards, solveOnce } from '../src/core/snake-ladder.js';
import { checkBoard, freeCount, placeOf, sameBoard } from '../src/core/snake.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteDeadEnds, bruteLongest, bruteValid, open } from './helpers/brute-snake.js';

const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);
const boardsOf = (level) => SEEDS.map((seed) => generateBoard(level, seed).board);

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['free', 'start', 'strip', 'rocks', 'big', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 가운데에 돌이 있는 3×3(어떻게 그려도 7칸에서 막히고 그것이 가장 긴 뱀), 2단계 1번은 가운데에서 출발하는 3×3(3칸)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { w: 3, h: 3, rocks: [4], start: null, strip: false });
  assert.deepEqual(bruteDeadEnds(first), [7]);
  assert.equal(solveOnce(first).max, 7);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
  const middle = generateBoard(2, 1).board;
  assert.deepEqual(middle, { w: 3, h: 3, rocks: [], start: 4, strip: false });
  assert.equal(bruteLongest(middle), 3);
  assert.equal(solveOnce(middle).max, 3);
});

test('판마다 규격에 맞고, 같은 번호는 같은 판이며, 가장 긴 뱀의 길이가 다른 방법과 같다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    boardsOf(rung.level).forEach((board, index) => {
      const seed = index + 1;
      const where = `${rung.level}-${seed}`;
      assert.equal(checkBoard(board), null, where);
      assert.ok(connected(board), where);
      assert.deepEqual(generateBoard(rung.level, seed).board, board, where);
      assert.equal(board.strip, rung.mode === 'strip', where);
      assert.equal(board.start !== null, rung.mode === 'start', where);
      const special = (rung.level === 1 || rung.level === 2) && seed === 1;
      assert.ok(special || rung.sizes.some(([w, h]) => w === board.w && h === board.h), where);
      assert.ok(special || (board.rocks.length >= rung.rocks[0] && board.rocks.length <= rung.rocks[1]), where);
      const found = solveOnce(board);
      assert.ok(bruteValid(board, found.path) && found.path.length === found.max, where);
      // 다른 방법으로 다시 센다(빈칸이 스무 칸까지인 판, 더 큰 판은 단계마다 앞의 두 장)
      if (freeCount(board) <= 20 || seed <= 2) assert.equal(found.max, bruteLongest(board), where);
    });
    assert.ok(nextSeed(rung.level, 1) > 1);
    assert.ok(!sameBoard(generateBoard(rung.level, nextSeed(rung.level, 3)).board, generateBoard(rung.level, 3).board));
  }
});

test('출발 칸이 정해진 판은 판 번호마다 안쪽, 모서리 칸, 가장자리를 번갈아 고른다. 돌이 있는 판은 돌이 가장 긴 뱀을 줄인다. 줄 판은 가로가 긴 두 줄·세 줄 판이다', () => {
  boardsOf(2).forEach((board, index) => {
    const seed = index + 1;
    assert.equal(placeOf(board.w, board.h, board.start), ['inner', 'corner', 'edge'][(seed - 1) % 3], `2-${seed}`);
  });
  for (const board of boardsOf(4)) assert.ok(bruteLongest(board) < bruteLongest(open(board.w, board.h)), JSON.stringify(board));
  const strips = boardsOf(3);
  for (const board of strips) {
    assert.ok(board.h === 2 || board.h === 3);
    assert.ok(board.w > board.h);
  }
  assert.deepEqual(strips.slice(0, 7).map((board) => `${board.w}×${board.h}`), ['5×2', '6×2', '7×2', '8×2', '9×2', '4×3', '5×3']);
});

test('더 작은 판: 빈칸이 다섯 칸 이상이고 더 적으며, 같은 종류(줄 판, 출발 칸의 갈래, 돌)다. 같은 판에는 같은 작은 판이 나온다', () => {
  let none = 0;
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const board of boardsOf(rung.level).slice(0, 12)) {
      const { yes, no } = smallBoards({ board });
      assert.equal(no.length, 0);
      for (const small of yes) {
        assert.equal(checkBoard(small), null);
        assert.ok(connected(small));
        assert.ok(freeCount(small) >= SMALL_FLOOR && freeCount(small) < freeCount(board));
        assert.equal(small.strip, board.strip);
        assert.equal(small.rocks.length > 0, board.rocks.length > 0);
        assert.equal(small.start === null, board.start === null);
        if (board.start !== null) assert.equal(placeOf(small.w, small.h, small.start), placeOf(board.w, board.h, board.start));
        if (board.strip) assert.equal(small.h, board.h);
        if (freeCount(small) <= 20) assert.equal(solveOnce(small).max, bruteLongest(small));
      }
      assert.deepEqual(smallBoards({ board }), { yes, no });
      const first = SMALLER.snake({ mode: rung.mode, board }, 0);
      if (yes.length === 0) {
        assert.equal(first, null);
        none += 1;
      } else assert.deepEqual(first, { board: yes[0] });
    }
  }
  // 더 줄일 수 없는 판은 가운데에서 출발하는 3×3 판뿐이다(안쪽 칸이 있는 더 작은 판이 없다)
  assert.ok(none <= 4, `없는 판 ${none}개`);
  assert.equal(SMALLER.snake({ board: null }), null);
  assert.equal(SMALLER.snake({ board: { w: 3, h: 3, rocks: [], start: 4, strip: false } }, 0), null);
});
