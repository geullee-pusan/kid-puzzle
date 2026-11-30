// 짝수 화단의 사다리와 판 내기를 점검한다: 단계의 꼴, 같은 번호는 같은 판, 판마다 되는지를 모든 경우를 해 보는 방법으로 다시 구한다,
// 안 되는 판의 까닭이 아이가 볼 수 있는 것인지, 더 작은 판.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards } from '../src/core/flowerbed-ladder.js';
import { capsOf, checkBoard, freeCount, freeLines, reasonFor, visibleReason } from '../src/core/flowerbed.js';
import { SMALLER, smallerFlowerbed } from '../src/core/smaller.js';
import { bruteCounts } from './helpers/brute-flowerbed.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const TURNS = [0, 1, 2, 3];

/** 모든 경우를 해 본 결과(같은 화단은 한 번만 해 본다) */
const memo = new Map();
function brute(board) {
  const key = `${board.w}x${board.h}:${board.stones.join('.')}`;
  if (!memo.has(key)) memo.set(key, bruteCounts(board.w, board.h, board.stones));
  return memo.get(key);
}

test('사다리: 다섯 단계와 직접 만들기, 기본·응용·도전', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'plant'],
      [2, 'basic', 'odd'],
      [3, 'applied', 'many'],
      [4, 'applied', 'stones'],
      [5, 'challenge', 'range'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  // 첫 판들: 3×3 화단에 4송이, 처음 만나는 안 되는 판은 3×3 화단에 1송이와 2송이, "몇 송이까지"의 첫 판은 3×3 화단
  assert.deepEqual(generateBoard(1, 1).board, { w: 3, h: 3, stones: [], goal: 4 });
  assert.deepEqual(generateBoard(2, 2).board, { w: 3, h: 3, stones: [], goal: 1 });
  assert.deepEqual(generateBoard(3, 2).board, { w: 3, h: 3, stones: [], goal: 2 });
  assert.deepEqual(generateBoard(5, 1).board, { w: 3, h: 3, stones: [], goal: null });
  assert.deepEqual(generateBoard(1, 7, { small: true }).board, { w: 3, h: 3, stones: [], goal: 4 });
});

test('판 번호 1~60: 쓸 수 있는 판이고 같은 번호는 같은 판이다. 되는지는 모든 경우를 해 본 것과 같고, 안 되는 판은 여섯 판에 둘이며 까닭이 판에서 보인다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const rung = rungOf(level);
    for (const seed of SEEDS) {
      const where = `${level}단계 ${seed}번`;
      const made = generateBoard(level, seed);
      const { board } = made;
      assert.equal(checkBoard(board), null, where);
      assert.deepEqual(generateBoard(level, seed), made, where);
      assert.ok(rung.sizes.some(([w, h]) => w === board.w && h === board.h), where);
      if (rung.mode === 'range') {
        assert.equal(board.goal, null, where);
        assert.equal(board.stones.length, 0, where);
        continue;
      }
      assert.equal(board.stones.length > 0, rung.mode === 'stones', where);
      const possible = brute(board)[board.goal];
      // 안 되는 판의 자리는 판 번호로 정해져 있다
      assert.equal(possible, !impossibleAt(rung, seed), where);
      if (possible) {
        if (rung.mode === 'plant') assert.ok([4, 6].includes(board.goal), where);
        if (rung.mode === 'many') assert.ok(board.goal >= 6, where);
        if (rung.mode === 'stones') assert.ok(board.goal >= 6 && board.goal <= 12, where);
        continue;
      }
      const reason = reasonFor(board, board.goal);
      assert.ok(visibleReason(reason), where);
      assert.ok(rung.reasons.includes(reason), `${where}: ${reason}`);
      if (rung.mode === 'many') assert.equal(reason === 'two', (seed - 1) % 6 === 1, where);
      if (rung.mode === 'stones') {
        // 돌이 없으면 될 수이고, 돌 때문에 줄마다 들어갈 수 있는 수가 모자란다
        assert.equal(brute({ ...board, stones: [] })[board.goal], true, where);
        const caps = capsOf(board);
        assert.ok(board.goal > Math.min(caps.rowSum, caps.colSum), where);
      }
      if (rung.mode === 'many' && reason !== 'two') {
        // 한쪽이 홀수 칸인 화단의 가장 많은 수보다 2송이 많다
        const free = freeLines(board);
        assert.ok([...free.rows, ...free.cols].some((n) => n % 2 === 1), where);
        assert.equal(board.goal, brute(board).lastIndexOf(true) + 2, where);
      }
    }
  }
  // 1단계와 5단계에는 안 되는 판이 없다. 안 되는 판은 연달아 나오지 않는다
  assert.equal(impossibleAt(rungOf(1), 2), false);
  assert.equal(impossibleAt(rungOf(5), 2), false);
  for (const seed of SEEDS) assert.ok(!(impossibleAt(rungOf(2), seed) && impossibleAt(rungOf(2), seed + 1)));
});

test('다음 판 번호: 방금 한 판과 같은 판이 나오는 번호는 건너뛴다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 20)) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notDeepEqual(generateBoard(level, next).board, generateBoard(level, seed).board, `${level}단계 ${seed}번`);
    }
  }
  assert.equal(nextSeed(MAKE_LEVEL, 3), 4);
});

test('더 작은 판: 한 칸 줄인 화단(같은 화단에 더 적은 꽃). 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 같은 까닭으로 안 되는 판과 번갈아 낸다', () => {
  assert.equal(SMALLER.flowerbed, smallerFlowerbed);
  let none = 0;
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (const seed of SEEDS.slice(0, 30)) {
      const { board } = generateBoard(level, seed);
      const where = `${level}단계 ${seed}번`;
      const origin = { mode: rungOf(level).mode, board };
      const lists = smallBoards(origin);
      const fromPossible = board.goal === null || brute(board)[board.goal];
      for (const turn of TURNS) {
        const small = smallerFlowerbed(origin, turn);
        assert.deepEqual(smallerFlowerbed(origin, turn), small, where);
        if (!small) {
          assert.equal(lists.yes.length + (fromPossible ? 0 : lists.no.length), 0, where);
          none += turn === 0 ? 1 : 0;
          continue;
        }
        const next = small.board;
        assert.equal(checkBoard(next), null, where);
        // 더 작다: 칸이 적거나, 같은 화단에 꽃이 적다
        const fewerCells = next.w * next.h < board.w * board.h;
        assert.ok(fewerCells || (next.w === board.w && next.h === board.h && next.goal < board.goal), where);
        if (board.goal === null) {
          assert.equal(next.goal, null, where);
          continue;
        }
        assert.ok(next.goal >= 1 && next.goal <= freeCount(next), where);
        const possible = brute(next)[next.goal];
        const reason = reasonFor(board, board.goal);
        if (fromPossible) assert.equal(possible, true, `${where} ${turn}번째`);
        else if (turn % 2 === 0 && lists.yes.length > 0) assert.equal(possible, true, `${where} ${turn}번째`);
        else if (lists.no.length > 0 && (turn % 2 === 1 || lists.yes.length === 0)) assert.equal(reasonFor(next, next.goal), reason, `${where} ${turn}번째`);
      }
    }
  }
  // 3×3 화단에 4송이, "몇 송이까지"의 3×3 화단에는 더 작은 판이 없다
  assert.equal(smallerFlowerbed({ mode: 'plant', board: { w: 3, h: 3, stones: [], goal: 4 } }), null);
  assert.equal(smallerFlowerbed({ mode: 'range', board: { w: 3, h: 3, stones: [], goal: null } }), null);
  assert.deepEqual(smallerFlowerbed({ mode: 'range', board: { w: 4, h: 4, stones: [], goal: null } }, 0).board, { w: 3, h: 4, stones: [], goal: null });
  // 3×3 화단에 5송이(홀수): 되는 판(4송이)부터, 그다음 3송이
  assert.deepEqual(smallerFlowerbed({ mode: 'odd', board: { w: 3, h: 3, stones: [], goal: 5 } }, 0).board, { w: 3, h: 3, stones: [], goal: 4 });
  assert.deepEqual(smallerFlowerbed({ mode: 'odd', board: { w: 3, h: 3, stones: [], goal: 5 } }, 1).board, { w: 3, h: 3, stones: [], goal: 3 });
  assert.equal(smallerFlowerbed({ board: null }), null);
  assert.ok(none > 0 && none < 80, `없는 판 ${none}개`);
});
