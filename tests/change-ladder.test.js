// 거스름돈의 사다리: 단계마다 판이 약속대로인지, 풀이가 두 사람의 모든 수를 따진 탐색과 같은지, 더 작은 판이 원래 판보다 작고 같은 물음인지 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardOf, generateBoard, kindOf, nextSeed, rungOf, smallBoards } from '../src/core/change-ladder.js';
import { ALL_KINDS, BARE_KINDS, checkBoard, gameValue, kidView, lastOf, solve, sumOf } from '../src/core/change.js';
import { SMALLER, smallerChange } from '../src/core/smaller.js';

const entries = (rung) => [...rung.boards, rung.small].map(boardOf);
/** 아이가 판이 정한 차례에서 몇 번 덜 받아도 이기는가(아이가 먼저면 횟수가 하나 넘게 많아야, 나중이면 같거나 많으면 이긴다) */
const slackOf = (board) => {
  const kid = lastOf(board.kid, board.kinds);
  const teacher = lastOf(board.teacher, board.kinds);
  return board.first === 'kid' ? kid - teacher - 1 : kid - teacher;
};

test('사다리: 1~5단계는 판을 내고 6단계는 직접 만들기다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.level), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['game', 'solo', 'side', 'bare', 'long', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
});

test('판의 풀이는 두 사람의 모든 수를 따진 탐색과 같다(모든 판, 두 차례)', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make' && item.mode !== 'solo')) {
    for (const board of entries(rung)) {
      assert.equal(checkBoard(board), null);
      const solved = solve(board);
      for (const first of ['kid', 'teacher']) {
        const [mover, other] = first === 'kid' ? [board.kid, board.teacher] : [board.teacher, board.kid];
        const value = gameValue(mover, other, board.kinds);
        assert.equal(kidView(first, value.outcome), solved[first], JSON.stringify(board));
        assert.equal(value.plies, solved.plies[first], JSON.stringify(board));
      }
    }
  }
});

test('1단계: 판이 차례를 정하고, 아이가 잘 내면 이긴다. 거스름돈을 한 번은 덜 받아도 이길 만큼 넉넉하다', () => {
  for (const board of entries(rungOf(1))) {
    assert.deepEqual(board.kinds, ALL_KINDS);
    assert.ok(board.first !== null && !board.solo);
    assert.equal(solve(board).value, 'win');
    assert.ok(slackOf(board) >= 1, JSON.stringify(board));
    assert.ok(board.kid.length <= 3 && board.teacher.length <= 2);
  }
  // 첫 판은 아이가 먼저 낸다
  assert.equal(generateBoard(1, 1).board.first, 'kid');
});

test('2단계: 혼자 하는 동전 한 닢. 1원이 있는 가게라서 가장 많은 횟수가 금액과 같다', () => {
  for (const board of entries(rungOf(2))) {
    assert.equal(board.solo, true);
    assert.equal(board.kid.length, 1);
    assert.ok(board.kinds.includes(1));
    assert.equal(solve(board).most, board.kid[0]);
  }
  assert.deepEqual(rungOf(2).boards.map((entry) => boardOf(entry).kid[0]), [5, 10, 10, 5]);
});

test('3단계: 내기 전에 고른다. 횟수가 같은 판(나중에 내야 이긴다)과 내 쪽이 많은 판(어느 쪽도 이긴다)만 있다. 먼저 내야만 이기는 판은 없다', () => {
  let ties = 0;
  let both = 0;
  for (const board of entries(rungOf(3))) {
    assert.equal(board.first, null);
    const solved = solve(board);
    assert.equal(solved.teacher, 'win', JSON.stringify(board));
    if (solved.kid === 'lose') {
      ties += 1;
      assert.equal(solved.last.kid, solved.last.teacher);
    } else both += 1;
  }
  assert.ok(ties >= 5 && both >= 2, `${ties} ${both}`);
  // 같은 판 가운데 동전의 수가 다른 판이 있다
  assert.ok(entries(rungOf(3)).some((board) => board.kid.length !== board.teacher.length && sumOf(board.kid) === sumOf(board.teacher)));
});

test('4단계: 1원이 없는 가게. 금액을 견주면 아이가 이기지 못할 것 같은데, 횟수로는 이긴다. 실수할 틈이 없다', () => {
  for (const board of entries(rungOf(4))) {
    assert.deepEqual(board.kinds, BARE_KINDS);
    assert.equal(solve(board).value, 'win');
    assert.equal(slackOf(board), 0);
    const [kid, teacher] = [sumOf(board.kid), sumOf(board.teacher)];
    const moneyWins = board.first === 'kid' ? kid > teacher : kid >= teacher;
    assert.equal(moneyWins, false, JSON.stringify(board));
  }
});

test('5단계: 큰 지갑. 여러 가게에서 아이가 잘 내면 이기지만 실수할 틈이 없다', () => {
  const kinds = new Set();
  for (const board of rungOf(5).boards.map(boardOf)) {
    assert.equal(solve(board).value, 'win');
    assert.equal(slackOf(board), 0, JSON.stringify(board));
    assert.ok(lastOf(board.kid, board.kinds) >= 9);
    kinds.add(board.kinds.join('.'));
  }
  assert.equal(kinds.size, 3);
  // 가장 긴 판: 둘 다 16번씩, 모두 31번 내면 끝난다
  assert.equal(solve(generateBoard(5, 1).board).plies.teacher, 31);
});

test('판 번호: 같은 번호는 같은 판이고 차례로 돈다. 다음 번호는 방금 판과 다른 판이다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    const count = rungOf(level).boards.length;
    for (let seed = 1; seed <= 100; seed++) {
      const made = generateBoard(level, seed);
      assert.deepEqual(made.board, generateBoard(level, seed + count).board);
      assert.notDeepEqual(generateBoard(level, nextSeed(level, seed)).board, made.board);
    }
    assert.deepEqual(generateBoard(level, 1, { small: true }).board, boardOf(rungOf(level).small));
  }
  assert.equal(kindOf(generateBoard(2, 1).board), 'solo');
  assert.equal(kindOf(generateBoard(3, 1).board), 'choose');
});

test('더 작은 판: 같은 가게, 같은 차례, 아이 자리에서 본 끝이 같고 금액이 더 작다. 같은 판에서는 늘 같은 작은 판이 나온다', () => {
  assert.equal(SMALLER.change, smallerChange);
  let none = 0;
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const board of entries(rung)) {
      const list = smallBoards(board);
      if (list.length === 0) none += 1;
      const want = solve(board);
      for (const small of list) {
        assert.equal(checkBoard(small), null);
        assert.deepEqual([small.kinds, small.first, small.solo], [board.kinds, board.first, board.solo]);
        assert.ok(sumOf(small.kid) + sumOf(small.teacher) < sumOf(board.kid) + sumOf(board.teacher), JSON.stringify(small));
        const got = solve(small);
        if (board.solo) assert.ok(got.most >= 2 && got.most < want.most);
        else if (board.first === null) assert.deepEqual([got.kid, got.teacher], [want.kid, want.teacher], JSON.stringify(small));
        else assert.equal(got.value, want.value, JSON.stringify(small));
      }
      for (let turn = 0; turn < 4; turn++) {
        const small = smallerChange({ board }, turn);
        assert.deepEqual(small, list.length === 0 ? null : { board: list[turn % list.length] });
      }
    }
  }
  // 작은 판이 없는 것은 가장 작은 판들뿐이다(2원 한 닢, 1원과 5원만 있는 가게의 5원)
  assert.ok(none <= 3, String(none));
  assert.equal(smallerChange({ board: null }), null);
});
