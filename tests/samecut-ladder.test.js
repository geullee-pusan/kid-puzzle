// 격자 따라 똑같이 자르기 사다리 점검: 단계마다의 판이 조건에 맞는지(조각 수, 판 크기, 그림의 종류 수, 안 되는 판의 자리와 까닭, 자르는 방법의 수), 첫 판, 더 작은 판.
// 자르는 방법의 수와 돌 칸의 수는 다른 방법(tests/helpers/brute-samecut.js)으로 다시 따진다(칸이 14개 이하인 판).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST, FIRST_NO, FIRST_STONES, LADDER, MAKE_LEVEL, TOP_LEVEL, cropBoard, generateBoard, impossibleAt, madeAnswer, nextSeed, noReasonAt, rungOf, smallBoards } from '../src/core/samecut-ladder.js';
import { boardKey, checkBoard, judgeCut, kindsOf, sameBoard, shapeCells, solve } from '../src/core/samecut.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteCuts, bruteStones, rowsBoard } from './helpers/brute-samecut.js';

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const cells = (board) => shapeCells(board).length;

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다. 안 되는 판은 4, 5단계에만 셋에 하나 섞인다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['two', 'more', 'marks', 'maybe', 'tight', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.slice(0, 5).map((rung) => rung.mixesNo), [false, false, false, true, true]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((seed) => impossibleAt(rungOf(4), seed)), [false, true, false, false, true, false]);
  // 4단계의 안 되는 판: 2번은 칸 수, 5번과 8번은 돌, 11번은 칸 수 … 5단계는 모두 돌
  assert.deepEqual([2, 5, 8, 11, 14, 17].map((seed) => noReasonAt(rungOf(4), seed)), ['count', 'stones', 'stones', 'count', 'stones', 'stones']);
  assert.equal(noReasonAt(rungOf(5), 2), 'stones');
});

test('첫 판: 1단계 1번은 두 줄로 어긋난 여섯 칸(두 가지). 4단계 2번은 가로세로 3칸 네모(칸 9개), 5번은 컵 모양(돌 칸 5개, 돌 없는 칸 3개)', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, FIRST);
  assert.deepEqual(first, rowsBoard(['###.', '.###'], 2));
  assert.equal(bruteCuts(first).length, 2);
  assert.equal(solve(first).count, 2);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
  const no = generateBoard(4, 2).board;
  assert.deepEqual(no, FIRST_NO);
  assert.equal(cells(no), 9);
  assert.equal(solve(no).reason, 'count');
  const cup = generateBoard(4, 5).board;
  assert.deepEqual(cup, FIRST_STONES);
  assert.deepEqual(bruteStones(cup), { stones: 5, plain: 3 });
  assert.equal(bruteCuts(cup).length, 0);
  assert.equal(solve(cup).reason, 'stones');
});

test('판 번호마다: 조각 수와 크기, 그림이 단계에 맞고, 안 되는 판의 자리에만 안 되는 판이 나온다. 안 되는 판은 칸 수나 돌로 까닭이 보인다', () => {
  const counts = {};
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    counts[rung.mode] = [];
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      assert.deepEqual(generateBoard(rung.level, seed).board, board, '같은 번호는 같은 판');
      assert.equal(checkBoard(board), null, boardKey(board));
      const fixed = (rung.level === 1 && seed === 1) || (rung.level === 4 && (seed === 2 || seed === 5));
      if (!fixed) {
        assert.ok(rung.cuts.some(([k]) => k === board.k), boardKey(board));
        assert.ok(board.w <= rung.side && board.h <= rung.side, boardKey(board));
        const kinds = kindsOf(board).length;
        assert.ok(kinds >= rung.kinds[0] && kinds <= rung.kinds[1], boardKey(board));
      }
      const result = solve(board);
      assert.equal(result.possible, !impossibleAt(rung, seed), `${rung.level}단계 ${seed}번`);
      if (!result.possible) {
        // 까닭이 보이는 판: 칸 수가 조각 수로 나누어떨어지지 않거나, 조각의 칸이 짝수 개인데 돌 칸이 홀수 개(두 조각이나 네 조각)
        const n = cells(board);
        if (noReasonAt(rung, seed) === 'count') assert.notEqual(n % board.k, 0, boardKey(board));
        else {
          const { stones } = bruteStones(board);
          assert.ok([2, 4].includes(board.k) && n % board.k === 0 && (n / board.k) % 2 === 0 && stones % 2 === 1, boardKey(board));
        }
        assert.equal(result.reason, noReasonAt(rung, seed), boardKey(board));
      } else {
        assert.equal(judgeCut(board, result.owner).kind, 'ok');
        counts[rung.mode].push(result.count);
        if (rung.few) assert.ok(result.count <= rung.few, `${rung.level}단계 ${seed}번: ${result.count}가지`);
        // 그림 한 벌씩: 그림이 자르기를 줄인다
        if (rung.mode === 'marks') assert.ok(result.count < solve({ ...board, marks: board.marks.map(() => -1) }).count, boardKey(board));
      }
      // 자르는 방법의 수(안 되는 판은 0)를 다른 방법으로 다시 센다(칸이 14개 이하인 판)
      if (cells(board) <= 14) assert.equal(bruteCuts(board).length, result.count, boardKey(board));
      assert.ok(!sameBoard(generateBoard(rung.level, nextSeed(rung.level, seed)).board, board));
    }
  }
  assert.ok(Math.max(...counts.tight) <= 2 && Math.min(...counts.tight) >= 1);
  assert.ok(counts.more.some((count) => count >= 2));
});

test('더 작은 판: 칸이나 조각이나 그림이 적다. 되는 판에서는 되는 판만, 안 되는 판에서는 같은 까닭으로 안 되는 판도. 같은 판에는 같은 작은 판이 나온다', () => {
  let none = 0;
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 12)) {
      const { board } = generateBoard(rung.level, seed);
      const { yes, no } = smallBoards({ board });
      const from = solve(board);
      if (from.possible) assert.equal(no.length, 0);
      for (const item of [...yes, ...no]) {
        assert.equal(checkBoard(item), null, boardKey(item));
        const smaller = cells(item) < cells(board) || item.k < board.k || kindsOf(item).length < kindsOf(board).length;
        assert.ok(smaller && cells(item) <= cells(board), boardKey(item));
      }
      for (const item of yes) assert.equal(solve(item).possible, true, boardKey(item));
      for (const item of no) {
        assert.equal(solve(item).possible, false, boardKey(item));
        assert.ok(['count', 'stones'].includes(solve(item).reason), boardKey(item));
      }
      if (!from.possible) assert.ok(no.length >= 1, boardKey(board));
      assert.deepEqual(smallBoards({ board }), { yes, no });
      const first = SMALLER.samecut({ mode: rung.mode, board }, 0);
      if (yes.length === 0 && no.length === 0) {
        assert.equal(first, null);
        none += 1;
      } else assert.ok(first !== null);
      // 안 되는 판에서 연 첫 작은 판은 되는 판이다(첫 작은 판만 보고 안 되는 판인 줄 알지 않게)
      if (!from.possible && yes.length > 0) assert.equal(solve(first.board).possible, true);
    }
  }
  assert.equal(none, 0);
  assert.equal(SMALLER.samecut({ board: null }), null);
});

test('직접 만들기: 도형에 꼭 맞게 줄이고, 선생님이 할 말을 풀이 프로그램으로 정한다', () => {
  const wide = { w: 6, h: 6, k: 2, shape: new Array(36).fill(0), marks: new Array(36).fill(-1) };
  for (const cell of [7, 8, 9, 13, 14, 15]) wide.shape[cell] = 1;
  wide.marks[7] = 1;
  const crop = cropBoard(wide);
  assert.deepEqual(crop, { w: 3, h: 2, k: 2, shape: [1, 1, 1, 1, 1, 1], marks: [1, -1, -1, -1, -1, -1] });
  // 되는 판, 칸 수, 돌, 모든 경우, 끝까지 못 따진 판
  const rect = (w, h, k) => ({ w, h, k, shape: new Array(w * h).fill(1), marks: new Array(w * h).fill(-1) });
  assert.deepEqual(madeAnswer(rect(4, 4, 2)).values, { n: 22 });
  assert.equal(madeAnswer(rect(4, 4, 2)).key, 'possible');
  assert.equal(madeAnswer(rect(6, 6, 3)).key, 'possible');
  assert.equal(madeAnswer(rowsBoard(['######'], 3)).key, 'possible-one');
  assert.equal(madeAnswer(rowsBoard(['###.', '.###'], 3)).key, 'impossible-search');
  assert.deepEqual(madeAnswer(rowsBoard(['###', '###', '###'], 2)), { key: 'impossible-count', values: { n: 9, k: 2 }, owner: null, stones: false, result: solve(rowsBoard(['###', '###', '###'], 2), { limit: 2000000 }) });
  const cup = madeAnswer(rowsBoard(['#.#', '###', '###'], 2));
  assert.equal(cup.key, 'impossible-stones');
  assert.deepEqual(cup.values, { n: 5, k: 3 });
  assert.equal(cup.stones, true);
  assert.equal(madeAnswer(rowsBoard(['.#..', '####', '.#..'], 2)).key, 'impossible-search');
  assert.equal(madeAnswer(rect(6, 6, 3), 50).key, 'too-long');
  // 두 조각은 다른 길로 늘 끝까지 센다. 세 조각부터는 걸음 수의 위 끝을 넘으면 그때까지 찾은 것만 말한다
  assert.equal(madeAnswer(rect(6, 6, 2), 3).key, 'possible');
  const found = madeAnswer(rect(4, 4, 4), 3);
  assert.ok(['too-long', 'too-long-found'].includes(found.key));
  // 풀이 프로그램이 보여 주는 한 가지는 맞게 자른 것이다
  const answer = madeAnswer(rect(5, 4, 4));
  assert.equal(judgeCut(rect(5, 4, 4), answer.owner).kind, 'ok');
});
