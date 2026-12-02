// 같은 수 카드 사이에 끼워 넣기 사다리 점검: 단계마다의 판이 조건에 맞는지(쌍의 수, 미리 놓인 카드, 안 되는 판의 자리와 까닭, 맞게 채우는 방법의 수), 첫 판, 더 작은 판.
// 맞게 채우는 방법의 수와 안 되는 것은 다른 방법(tests/helpers/brute-cardgap.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST, FIRST_NO, LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, impossibleAt, nextSeed, rungOf, smallBoards } from '../src/core/cardgap-ladder.js';
import { boardKey, checkBoard, emptyBoard, givenCount, partnerSpots, patternOk, sameBoard, seatsOf, solve } from '../src/core/cardgap.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteRows } from './helpers/brute-cardgap.js';

const SEEDS = Array.from({ length: 45 }, (_, index) => index + 1);

/** 미리 놓인 카드 가운데 짝이 갈 자리가 없는 것(다른 방법: 거리만큼 왼쪽과 오른쪽 자리를 하나하나 본다) */
function bruteStuck(board) {
  for (let k = 1; k <= board.n; k++) {
    const at = seatsOf(board.given, k);
    if (at.length !== 1) continue;
    const d = k + 1;
    const free = [at[0] - d, at[0] + d].some((seat) => seat >= 0 && seat < board.given.length && board.given[seat] === 0);
    if (!free) return k;
  }
  return null;
}

test('사다리: 여섯 단계, 맨 위는 직접 만들기, 단계마다 표시가 있다. 안 되는 판은 2단계를 뺀 단계에 셋에 하나 섞인다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['small', 'four', 'maybe', 'given', 'big', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.deepEqual(LADDER.slice(0, 5).map((rung) => rung.mixesNo), [true, false, true, true, true]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
  assert.throws(() => rungOf(9));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((seed) => impossibleAt(rungOf(3), seed)), [false, true, false, false, true, false]);
});

test('첫 판: 1단계 1번은 세 쌍의 빈 판(맞게 놓는 줄 2가지). 2번(첫 안 되는 판)은 두 쌍의 빈 판', () => {
  const first = generateBoard(1, 1).board;
  assert.deepEqual(first, FIRST);
  assert.deepEqual(first, emptyBoard(3));
  assert.equal(bruteRows(first).length, 2);
  assert.deepEqual(generateBoard(1, 9, { small: true }).board, first);
  const no = generateBoard(1, 2).board;
  assert.deepEqual(no, FIRST_NO);
  assert.equal(bruteRows(no).length, 0);
  assert.equal(solve(no).reason, 'pattern');
});

test('판 번호마다: 쌍의 수가 단계에 맞고, 안 되는 판의 자리에만 안 되는 판이 나온다. 안 되는 판은 무늬로 안 되거나 미리 놓인 카드의 짝이 갈 자리가 없다', () => {
  const sizes = { 1: [1, 2, 3], 2: [4], 3: [3, 4, 5, 6, 7], 4: [4, 5, 6, 7, 8], 5: [6, 7, 8, 9, 10] };
  const reasons = {};
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    reasons[rung.mode] = new Set();
    for (const seed of SEEDS) {
      const { board } = generateBoard(rung.level, seed);
      const where = `${rung.level}단계 ${seed}번 ${boardKey(board)}`;
      assert.deepEqual(generateBoard(rung.level, seed).board, board, '같은 번호는 같은 판');
      assert.equal(checkBoard(board), null, where);
      assert.equal(board.rule, 'gap', where);
      assert.ok(sizes[rung.level].includes(board.n), where);
      const result = solve(board);
      assert.equal(result.possible, !impossibleAt(rung, seed), where);
      if (board.n <= 8) assert.equal(bruteRows(board, 400).length, result.count, where);
      if (!result.possible) {
        reasons[rung.mode].add(result.reason);
        // 까닭이 보이는 판: 무늬로 안 되는 쌍의 수이거나, 다른 방법으로 본 짝이 갈 자리가 없는 카드가 있다
        assert.ok(!patternOk(board.n, 'gap') || bruteStuck(board) !== null, where);
        assert.notEqual(result.reason, 'search', where);
        if (result.reason === 'pattern') assert.equal(bruteStuck(board), null, `${where}: 미리 놓인 카드는 짝이 갈 자리가 있다`);
      } else {
        assert.ok(result.count >= 1, where);
      }
      // 4단계의 되는 판: 맞게 채우는 방법이 하나뿐이다
      if (rung.mode === 'given' && result.possible) {
        assert.equal(result.count, 1, where);
        assert.ok([7, 8].includes(board.n), where);
        assert.ok(givenCount(board) >= 2 && givenCount(board) <= 6, where);
      }
      if (rung.mode === 'four') assert.ok(givenCount(board) <= 2, where);
      if (rung.mode === 'big' && result.possible) assert.ok(givenCount(board) <= 2, where);
      // 다음 판 번호는 다른 판이다
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed, where);
      assert.ok(!sameBoard(generateBoard(rung.level, next).board, board), where);
    }
  }
  assert.deepEqual([...reasons.given].sort(), ['pattern', 'stuck']);
  assert.deepEqual([...reasons.small], ['pattern']);
});

test('짝이 갈 자리가 없는 판: 막힌 쪽은 판 밖이거나 미리 놓인 카드다', () => {
  let blocked = 0;
  let edge = 0;
  for (const seed of SEEDS) {
    const { board } = generateBoard(4, seed);
    const result = solve(board);
    if (result.reason !== 'stuck') continue;
    const { k, seat } = result.stuck;
    assert.deepEqual(partnerSpots('gap', board.given, k, seat), []);
    const inside = [seat - k - 1, seat + k + 1].filter((spot) => spot >= 0 && spot < board.given.length);
    for (const spot of inside) assert.ok(board.given[spot] > 0);
    if (inside.length > 0) blocked += 1;
    else edge += 1;
  }
  assert.ok(blocked > 0 && edge >= 0, `막힌 판 ${blocked}, 판 밖 ${edge}`);
});

test('더 작은 판: 쌍이 더 적다. 되는 판에서는 되는 판만, 안 되는 판에서는 같은 까닭으로 안 되는 판도. 같은 판에는 같은 작은 판이 나온다', () => {
  assert.equal(typeof SMALLER.cardgap, 'function');
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of SEEDS.slice(0, 15)) {
      const { board } = generateBoard(rung.level, seed);
      const from = solve(board);
      const lists = smallBoards({ board });
      for (const item of [...lists.yes, ...lists.no]) {
        assert.equal(checkBoard(item), null);
        assert.ok(item.n < board.n);
        assert.equal(item.rule, board.rule);
      }
      for (const item of lists.yes) assert.ok(bruteRows(item, 1).length > 0);
      for (const item of lists.no) {
        assert.equal(bruteRows(item, 1).length, 0);
        assert.equal(solve(item).reason, from.reason);
      }
      if (from.possible) assert.equal(lists.no.length, 0);
      for (const turn of [0, 1, 2, 3]) {
        const small = SMALLER.cardgap({ board }, turn);
        assert.deepEqual(SMALLER.cardgap({ board }, turn), small);
        if (board.n <= 3 && from.possible) assert.equal(small, null);
        if (!small) continue;
        // 되는 판에서는 되는 판만. 안 되는 판에서는 되는 판부터, 안 되는 판과 번갈아
        assert.equal(solve(small.board).possible, from.possible || (lists.yes.length > 0 && (turn % 2 === 0 || lists.no.length === 0)));
      }
    }
  }
  // 무늬로 안 되는 여섯 쌍에서는 다섯 쌍, 두 쌍, 한 쌍. 하나 적게 놓는 규칙도 같은 규칙의 작은 판
  assert.deepEqual(smallBoards({ board: emptyBoard(6) }).no.map((item) => item.n), [5, 2, 1]);
  assert.deepEqual(smallBoards({ board: emptyBoard(8, 'near') }).yes.map((item) => item.n), [5, 4, 1]);
  assert.deepEqual(smallBoards({ board: emptyBoard(7, 'near') }).no.map((item) => item.n), [6, 3, 2]);
  assert.equal(SMALLER.cardgap({ board: null }), null);
});
