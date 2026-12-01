// 도미노 창문 사다리 점검: 단계마다의 판이 조건에 맞는지, 안 되는 판의 자리와 까닭, 첫 판들, 더 작은 판.
// 판정은 다른 방법(tests/helpers/brute-dframe.js)으로 다시 센다. 5×5 창틀은 늘어놓기가 길어서, 되는 판은 한 가지 방법을 모눈에서 확인하고
// 안 되는 판은 모서리 네 칸만 늘어놓아 네 변을 더한 수의 범위를 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, chooseCount, gapOf, generateBoard, impossibleAt, madeBoard, nextSeed, reasonAt, rungOf, smallBoards, solveOnce, startOf } from '../src/core/dframe-ladder.js';
import { checkBoard, copyPlaced, countOf, isDone } from '../src/core/dframe.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteAll, bruteDone, bruteFourBounds } from './helpers/brute-dframe.js';

const SEEDS = Array.from({ length: 24 }, (_, index) => index + 1);
const boardsOf = (level) => SEEDS.map((seed) => generateBoard(level, seed).board);
const sumsOf = (brute) => [...brute.ways.keys()].sort((a, b) => a - b);

/** 판정을 다른 방법으로: 5×5는 한 가지 방법을 모눈에서 보고, 안 되는 판은 네 변을 더한 수의 범위로 본다 */
function checkClaim(board, where) {
  const found = solveOnce(board);
  if (board.n < 5) {
    const brute = bruteAll(board.n, board.tray);
    assert.deepEqual(found.sums, sumsOf(brute), where);
    return found;
  }
  if (found.possible) assert.ok(bruteDone(board, found.examples[board.target]), where);
  else {
    const { low, high } = bruteFourBounds(board.tray);
    assert.ok(4 * board.target > high || 4 * board.target < low, where);
  }
  return found;
}

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['equal', 'target', 'choose', 'record', 'big', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 네 장이 다 놓여 있고 0번 자리만 뒤집으면 네 변이 모두 6이다. 2단계 2번은 같은 도미노로 변마다 9(너무 크다)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first.tray, [[1, 2], [1, 3], [1, 4], [2, 3]]);
  assert.ok(first.start.every((item) => item !== null));
  assert.equal(bruteDone(first, first.start), false);
  const fixed = copyPlaced(first.start);
  fixed[0][1] = 1 - fixed[0][1];
  assert.ok(bruteDone(first, fixed));
  assert.deepEqual(sumsOf(bruteAll(3, first.tray)), [6]);
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, first);
  const no = generateBoard(2, 2).board;
  assert.deepEqual(no, { n: 3, tray: first.tray, target: 9, goal: 'equal', start: null });
  assert.equal(solveOnce(no).reason, 'over');
  // 큰 쪽을 모두 모서리에 놓아도 네 변을 더하면 29, 변마다 9이려면 36
  assert.equal(bruteFourBounds(no.tray).high, 29);
});

test('판마다 규격에 맞고, 같은 번호는 같은 판이며, 판정이 다른 방법과 같다. 안 되는 판은 정해진 자리에만 있다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    boardsOf(rung.level).forEach((board, index) => {
      const seed = index + 1;
      const where = `${rung.level}-${seed}`;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      assert.ok(rung.sizes.includes(board.n), where);
      assert.equal(board.tray.length, countOf(board.n) + rung.extra, where);
      const found = checkClaim(board, where);
      assert.equal(found.possible, !impossibleAt(rung, seed), where);
      // 미리 놓아 둔 판은 처음부터 끝난 판이 아니다
      assert.equal(isDone(board, startOf(board)), false, where);
    });
    assert.ok(nextSeed(rung.level, 1) > 1);
  }
});

test('단계마다의 판: 1단계는 한두 장(첫 판은 네 장)이 미리 놓인 판, 2·5단계는 정한 수, 3단계는 되는 네 장 묶음이 하나뿐, 4단계는 합이 셋 넘게 되는 판', () => {
  boardsOf(1).forEach((board, index) => {
    const kept = board.start.filter((item) => item !== null).length;
    assert.equal(kept, index === 0 ? 4 : (index + 1) % 3 === 0 ? 1 : 2);
    assert.equal(board.target, null);
  });
  for (const level of [2, 5]) for (const board of boardsOf(level)) assert.ok(board.target !== null && board.start === null);
  boardsOf(3).forEach((board, index) => {
    // 정한 수로 되는 네 장 묶음을 다른 방법으로 센다
    const tray = board.tray;
    let count = 0;
    for (let a = 0; a < 6; a++)
      for (let b = a + 1; b < 6; b++)
        for (let c = b + 1; c < 6; c++)
          for (let d = c + 1; d < 6; d++) if (bruteAll(3, [tray[a], tray[b], tray[c], tray[d]]).ways.has(board.target)) count += 1;
    assert.equal(count, 1, `3-${index + 1}`);
    assert.equal(chooseCount(board), 1);
  });
  boardsOf(4).forEach((board, index) => {
    assert.equal(board.goal, index % 2 === 0 ? 'max' : 'min');
    const sums = sumsOf(bruteAll(3, board.tray));
    assert.ok(sums.length >= 3);
    assert.equal(solveOnce(board).best, board.goal === 'max' ? sums.at(-1) : sums[0]);
  });
  // 5단계: 홀수 번은 4×4 창틀에 여섯 장, 짝 번은 5×5 창틀에 여덟 장
  boardsOf(5).forEach((board, index) => assert.equal(board.n, index % 2 === 0 ? 4 : 5));
});

test('안 되는 판의 까닭은 보인다: 2번 자리는 정한 수가 너무 크고(over), 5번 자리는 너무 작다(under). 끝에서 네 변을 더한 수로 1~8 떨어져 있다', () => {
  for (const level of [2, 5]) {
    const rung = rungOf(level);
    boardsOf(level).forEach((board, index) => {
      const seed = index + 1;
      if (!impossibleAt(rung, seed)) return;
      const found = solveOnce(board);
      assert.equal(found.reason, reasonAt(seed), `${level}-${seed}`);
      const { low, high } = bruteFourBounds(board.tray);
      const gap = found.reason === 'over' ? 4 * board.target - high : low - 4 * board.target;
      assert.equal(gap, gapOf(board));
      assert.ok(gap >= 1 && (gap <= 8 || (level === 2 && seed === 2)), `${level}-${seed}: ${gap}`);
      // 다른 수로는 네 변이 같은 창문을 만들 수 있는 도미노다
      assert.ok(solveOnce({ ...board, target: null }).sums.length > 0);
    });
  }
  // 안 되는 판은 여섯 판에 둘이고 연달아 나오지 않는다
  assert.deepEqual(
    SEEDS.slice(0, 12).filter((seed) => impossibleAt(rungOf(2), seed)),
    [2, 5, 8, 11],
  );
});

test('더 작은 판: 점이 작은 도미노, 고를 도미노가 적은 판, 한 칸 작은 창틀. 되는 판에서는 되는 판만, 안 되는 판에서는 같은 까닭의 안 되는 판도 낸다', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    for (const seed of [1, 2, 3, 5]) {
      const board = generateBoard(level, seed).board;
      const from = solveOnce(board);
      const { yes, no } = smallBoards({ board });
      const where = `${level}-${seed}`;
      assert.ok(yes.length > 0, where);
      for (const small of yes) {
        assert.equal(checkBoard(small), null, where);
        const brute = bruteAll(small.n, small.tray);
        assert.ok(small.target === null ? brute.ways.size > 0 : brute.ways.has(small.target), where);
        assert.ok(small.n <= board.n && small.tray.length <= board.tray.length, where);
        assert.ok(small.n < board.n || small.tray.length < board.tray.length || Math.max(...small.tray.flat()) <= 4, where);
        assert.equal(small.goal, board.goal);
        assert.equal(small.target === null, board.target === null);
        if (small.start) assert.equal(isDone(small, small.start), false);
      }
      if (from.possible) assert.equal(no.length, 0, where);
      else {
        assert.ok(no.length > 0, where);
        for (const small of no) assert.equal(solveOnce(small).reason, from.reason, where);
      }
      // 틀이 쓰는 함수: 되는 판부터 번갈아
      const first = SMALLER.dframe({ mode: rungOf(level).mode, board }, 0);
      assert.ok(first && solveOnce(first.board).possible, where);
      assert.deepEqual(SMALLER.dframe({ mode: rungOf(level).mode, board }, 0), first);
    }
  }
  // 직접 만든 판도 더 작은 판이 있다
  const made = madeBoard({ n: 4, picks: [[0, 1], [1, 3], [2, 2], [2, 5], [3, 4], [0, 6]] });
  assert.equal(checkBoard(made), null);
  assert.ok(SMALLER.dframe({ mode: 'made', board: made }, 0));
  assert.equal(SMALLER.dframe({ mode: 'made', board: null }, 0), null);
});
