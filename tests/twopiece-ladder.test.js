// 두 조각으로 가르기 사다리 점검: 단계마다의 판이 조건에 맞는지(크기, 종류 수, 안 되는 판의 자리와 까닭, 맞게 가르는 방법의 수), 첫 판, 더 작은 판.
// 맞게 가르는 방법의 수와 안 되는 까닭은 다른 방법(tests/helpers/brute-twopiece.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST, FIRST_NO, LADDER, MAKE_LEVEL, SMALL_SIDE, TOP_LEVEL, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards } from '../src/core/twopiece-ladder.js';
import { boardKey, checkBoard, divisionOk, kindsOf, sameBoard, sideBySide, solve } from '../src/core/twopiece.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteDivisions, bruteRimCuts, bruteSideBySide } from './helpers/brute-twopiece.js';

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
/** 칸마다 쪽을 모두 정해 보는 방법이 금방 끝나는 판(정할 것이 14개 이하) */
const small = (board) => kindsOf(board).length - 1 + board.pics.filter((kind) => kind < 0).length <= 14;

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다. 안 되는 판은 3~5단계에만 셋에 하나 섞인다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['two', 'three', 'maybe', 'many', 'tight', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.slice(0, 5).map((rung) => rung.mixesNo), [false, false, true, true, true]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((seed) => impossibleAt(rungOf(3), seed)), [false, true, false, false, true, false]);
});

test('첫 판: 1단계 1번은 3×3에 사과 둘과 물고기 둘. 3단계 2번(첫 안 되는 판)은 3×3 가장자리에 세 짝이 저마다 붙어 있다', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, FIRST);
  assert.equal(bruteDivisions(first).length, solve(first).count);
  assert.equal(solve(first).count, 8);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
  const no = generateBoard(3, 2).board;
  assert.deepEqual(no, FIRST_NO);
  assert.equal(bruteDivisions(no).length, 0);
  assert.deepEqual(bruteSideBySide(no), [0, 1, 2]);
  assert.equal(bruteRimCuts(no).good, 0);
});

test('판 번호마다: 크기와 종류 수가 단계에 맞고, 안 되는 판의 자리에만 안 되는 판이 나온다. 안 되는 판은 모두 가장자리에 짝 셋이 저마다 나란히 붙은 판이다', () => {
  const counts = {};
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    counts[rung.mode] = [];
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.deepEqual(generateBoard(rung.level, seed).board, board, '같은 번호는 같은 판');
      assert.equal(checkBoard(board), null, boardKey(board));
      const fits = rung.boards.some(([w, h, [few, many]]) => board.w === w && board.h === h && kindsOf(board).length >= few && kindsOf(board).length <= many);
      assert.ok(fits || (rung.level === 1 && seed === 1) || (rung.level === 3 && seed === 2), `${rung.level}단계 ${seed}번 ${boardKey(board)}`);
      const result = solve(board);
      assert.equal(result.possible, !impossibleAt(rung, seed), `${rung.level}단계 ${seed}번`);
      if (!result.possible) {
        // 까닭이 보이는 판: 다른 방법으로 센 나란히 붙은 짝이 셋 이상이고, 가장자리를 두 곳에서 끊어 짝을 모두 가를 수 없다
        assert.ok(bruteSideBySide(board).length >= 3, boardKey(board));
        assert.equal(bruteRimCuts(board).good, 0, boardKey(board));
      } else {
        assert.equal(divisionOk(board, result.colors), true);
        assert.equal(sideBySide(board), false);
        counts[rung.mode].push(result.count);
        if (rung.few) assert.ok(result.count <= rung.few, `${rung.level}단계 ${seed}번: ${result.count}가지`);
      }
      // 맞게 가르는 방법의 수(안 되는 판은 0)를 칸마다 쪽을 모두 정해 보는 방법으로 다시 센다(정할 것이 많은 5×5 판은 빼고)
      if (small(board)) assert.equal(bruteDivisions(board).length, result.count, boardKey(board));
      assert.ok(!sameBoard(generateBoard(rung.level, nextSeed(rung.level, seed)).board, board));
    }
  }
  // 되는 판의 맞게 가르는 방법의 수: 5단계는 네 가지 이하, 1~4단계는 여러 가지
  assert.ok(Math.max(...counts.tight) <= 4 && Math.min(...counts.tight) >= 1);
  assert.ok(Math.min(...counts.two) >= 2);
  assert.ok(Math.min(...counts.many) >= 4);
});

test('3단계(될까요 안 될까요?)의 되는 판 가운데 그림이 모두 가장자리에 있는 판도 있다(그림이 모두 가장자리에 있다고 안 되는 판은 아니다)', () => {
  let all = 0;
  for (const seed of SEEDS.filter((item) => !impossibleAt(rungOf(3), item))) {
    const { board } = generateBoard(3, seed);
    const onRim = board.pics.every((kind, cell) => kind < 0 || cell % board.w === 0 || cell % board.w === board.w - 1 || cell < board.w || cell >= board.w * (board.h - 1));
    if (onRim) all += 1;
  }
  assert.ok(all >= 10, `${all}판`);
});

test('더 작은 판: 종류가 적거나 칸이 적다. 되는 판에서는 되는 판만, 안 되는 판에서는 같은 까닭으로 안 되는 판도. 같은 판에는 같은 작은 판이 나온다', () => {
  let none = 0;
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 30)) {
      const { board } = generateBoard(rung.level, seed);
      const { yes, no } = smallBoards({ board });
      const possible = solve(board).possible;
      if (possible) assert.equal(no.length, 0);
      for (const item of [...yes, ...no]) {
        assert.equal(checkBoard(item), null, boardKey(item));
        assert.ok(item.w >= SMALL_SIDE && item.h >= SMALL_SIDE);
        assert.ok(item.w <= board.w && item.h <= board.h);
        assert.ok(item.w * item.h < board.w * board.h || kindsOf(item).length < kindsOf(board).length, boardKey(item));
      }
      for (const item of yes) assert.equal(solve(item).possible, true, boardKey(item));
      for (const item of no) {
        assert.equal(solve(item).possible, false, boardKey(item));
        assert.ok(bruteSideBySide(item).length >= 3, boardKey(item));
      }
      if (!possible) assert.ok(no.length >= 1, boardKey(board));
      assert.deepEqual(smallBoards({ board }), { yes, no });
      const first = SMALLER.twopiece({ mode: rung.mode, board }, 0);
      if (yes.length === 0 && no.length === 0) {
        assert.equal(first, null);
        none += 1;
      } else assert.ok(first !== null);
      // 안 되는 판에서 연 첫 작은 판은 되는 판이다(첫 작은 판만 보고 안 되는 판인 줄 알지 않게)
      if (!possible && yes.length > 0) assert.equal(solve(first.board).possible, true);
    }
  }
  assert.equal(none, 0);
  assert.equal(SMALLER.twopiece({ board: null }), null);
  // 2×2에 두 종류: 더 줄일 수 없다
  assert.equal(SMALLER.twopiece({ board: { w: 2, h: 2, pics: [0, 1, 1, 0] } }, 0), null);
});
