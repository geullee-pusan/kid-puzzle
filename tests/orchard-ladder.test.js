// 몇 줄에 몇 개씩 사다리 점검: 단계마다의 밭이 조건에 맞는지, 첫 판, 더 작은 판.
// 가장 많은 줄의 수는 다른 방법(tests/helpers/brute-orchard.js)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, SMALL_EXTRA, TOP_LEVEL, boardsOfRung, generateBoard, nextSeed, rungOf, smallBoards, solveOnce } from '../src/core/orchard-ladder.js';
import { boardKey, checkBoard, needsSlant, sameBoard } from '../src/core/orchard.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteMax, bruteRows, cappedMax } from './helpers/brute-orchard.js';

const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);

/** 점이 열두 개 이하인 밭은 모든 경우를, 큰 밭은 다른 찾기로 센다 */
const otherMax = (board) => (board.w * board.h <= 12 ? bruteMax(board) : cappedMax(board));
/** 가로와 세로를 바꾼 밭 */
const turned = (board) => ({ w: board.h, h: board.w, trees: board.trees, per: board.per });

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['small', 'square', 'slant', 'four', 'big', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.slice(0, 5).map((rung) => rung.per), [3, 3, 3, 4, 3]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
});

test('첫 판: 1단계 1번은 3×3 밭에 4그루, 한 줄에 3그루(가장 많은 줄이 하나)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, { w: 3, h: 3, trees: 4, per: 3 });
  assert.equal(solveOnce(first).max, 1);
  assert.equal(bruteMax(first), 1);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
});

test('단계마다 낼 수 있는 밭 모두: 규격에 맞고, 가장 많은 줄이 다른 방법과 같다(세로가 긴 밭은 가로세로를 바꾼 밭과 같다). 3단계 밭은 모두 점을 건너뛰는 줄이 꼭 있어야 한다', () => {
  const seen = new Set();
  const maxima = {};
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    maxima[rung.mode] = [];
    for (const board of boardsOfRung(rung)) {
      assert.equal(checkBoard(board), null, boardKey(board));
      const found = solveOnce(board);
      assert.equal(bruteRows(board, found.planted).counted.length, found.max, boardKey(board));
      maxima[rung.mode].push(found.max);
      // 세로가 긴 밭은 가로세로를 바꾼 밭과 같다(그 밭을 다른 방법으로 센다)
      if (board.h > board.w) {
        assert.equal(found.max, solveOnce(turned(board)).max, boardKey(board));
        assert.equal(needsSlant(board), needsSlant(turned(board)), boardKey(board));
        continue;
      }
      if (seen.has(boardKey(board))) continue;
      seen.add(boardKey(board));
      assert.equal(found.max, otherMax(board), boardKey(board));
      if (rung.mode === 'slant') assert.ok(cappedMax(board, { plain: true }) < found.max, boardKey(board));
      if (rung.mode === 'small' || rung.mode === 'square') assert.equal(needsSlant(board), false, boardKey(board));
    }
  }
  const range = (list) => [Math.min(...list), Math.max(...list)];
  assert.deepEqual(range(maxima.small), [1, 8]);
  assert.deepEqual(range(maxima.square), [3, 10]);
  assert.deepEqual(range(maxima.slant), [6, 12]);
  assert.deepEqual(range(maxima.four), [2, 6]);
  assert.deepEqual(maxima.big, [11, 13, 15, 17]);
});

test('판 번호마다: 같은 번호는 같은 밭이고, 다음 판 번호는 방금 한 밭과 다른 밭을 낸다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    const list = boardsOfRung(rung).map(boardKey);
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.deepEqual(generateBoard(rung.level, seed).board, board);
      assert.ok(list.includes(boardKey(board)) || (rung.level === 1 && seed === 1));
      assert.ok(!sameBoard(generateBoard(rung.level, nextSeed(rung.level, seed)).board, board));
    }
  }
});

test('더 작은 판: 한 줄의 나무 수가 같고 밭이 작거나 나무가 적다. 점을 건너뛰는 줄이 꼭 필요한 밭은 작은 밭도 그렇다. 같은 밭에는 같은 작은 밭이 나온다', () => {
  let none = 0;
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const board of boardsOfRung(rung)) {
      const { yes, no } = smallBoards({ board });
      assert.equal(no.length, 0);
      assert.ok(yes.length <= 2);
      for (const small of yes) {
        assert.equal(checkBoard(small), null);
        assert.equal(small.per, board.per);
        assert.ok(small.w <= board.w && small.h <= board.h && small.trees <= board.trees);
        assert.ok(small.w * small.h + small.trees < board.w * board.h + board.trees);
        assert.ok(small.trees >= small.per + SMALL_EXTRA && small.trees < small.w * small.h);
        if (needsSlant(board)) assert.ok(needsSlant(small), boardKey(small));
      }
      assert.deepEqual(smallBoards({ board }), { yes, no });
      const first = SMALLER.orchard({ mode: rung.mode, board }, 0);
      if (yes.length === 0) {
        assert.equal(first, null);
        none += 1;
      } else assert.deepEqual(first, { board: yes[0] });
    }
  }
  // 더 줄일 수 없는 밭: 3×3의 4그루(첫 판), 3×3 5그루와 4×4 7그루(한 줄 네 그루)처럼 나무가 한 줄의 수에 하나 더한 것보다 적어지는 밭, 5×3·3×5의 8그루(점을 건너뛰는 줄이 필요한 더 작은 밭이 없다)
  assert.ok(none <= 6, `없는 판 ${none}개`);
  assert.equal(SMALLER.orchard({ board: null }), null);
  assert.equal(SMALLER.orchard({ board: { w: 3, h: 3, trees: 4, per: 3 } }, 0), null);
  assert.deepEqual(SMALLER.orchard({ board: { w: 5, h: 5, trees: 9, per: 3 } }, 0), { board: { w: 5, h: 5, trees: 8, per: 3 } });
});
