// 거스름돈의 규칙과 풀이 프로그램을 본다. 다른 방법(tests/helpers/brute-change.js: 가지마다의 개수로 적은 지갑, 메모 없는 되부름,
// 금액마다 표를 채우는 셈)으로 다시 풀어 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ALL_KINDS,
  BARE_KINDS,
  COINS,
  backsFor,
  bareSeen,
  checkBoard,
  finishedCount,
  gameValue,
  kidView,
  lastOf,
  lossesOf,
  lostStreak,
  movesFrom,
  payFrom,
  raceValue,
  replay,
  slipsOf,
  solve,
  staminaOf,
  staminaTable,
  sumOf,
  teacherMove,
  whyOpen,
} from '../src/core/change.js';
import { bruteChanges, bruteGame, bruteLast, tableStamina, toCounts } from './helpers/brute-change.js';

/** 가게의 동전 가지들: COINS의 모든 부분(15가지) */
const SUBSETS = Array.from({ length: 15 }, (_, index) => COINS.filter((_, at) => (index + 1) & (1 << at)));

/** 동전이 많아야 maxCoins닢이고 금액이 많아야 maxValue인 지갑들(큰 것부터) */
function purses(kinds, maxCoins, maxValue) {
  const out = [];
  const walk = (at, purse) => {
    if (at === kinds.length) {
      if (purse.length > 0) out.push([...purse].sort((a, b) => b - a));
      return;
    }
    for (let count = 0; ; count++) {
      const next = [...purse, ...Array(count).fill(kinds[at])];
      if (next.length > maxCoins || sumOf(next) > maxValue) break;
      walk(at + 1, next);
    }
  };
  walk(0, []);
  return out;
}

const game = (kinds, kid, teacher, first = 'kid') => ({ kinds, kid, teacher, first, solo: false });

test('판의 꼴: 가게의 동전, 두 지갑, 먼저 내는 쪽. 혼자 하는 판은 빈 선생님 지갑', () => {
  assert.equal(checkBoard(game(ALL_KINDS, [5, 1], [2, 2])), null);
  assert.equal(checkBoard({ kinds: ALL_KINDS, kid: [10], teacher: [], first: 'kid', solo: true }), null);
  assert.equal(checkBoard(game(ALL_KINDS, [5, 1], [2, 2], null)), null);
  assert.equal(checkBoard(game([2, 1], [2], [1])), 'kinds');
  assert.equal(checkBoard(game(BARE_KINDS, [5, 1], [2])), 'purse');
  assert.equal(checkBoard(game(ALL_KINDS, [1, 5], [2])), 'purse');
  assert.equal(checkBoard(game(ALL_KINDS, [], [2])), 'empty');
  assert.equal(checkBoard(game(ALL_KINDS, [2], [])), 'empty');
  assert.equal(checkBoard(game(ALL_KINDS, [10, 10, 10, 10, 10, 10, 10], [2])), 'size');
  assert.equal(checkBoard({ kinds: ALL_KINDS, kid: [10], teacher: [], first: 'teacher', solo: true }), 'solo');
});

test('내기: 지갑에 있는 동전 하나를 내고, 낸 동전보다 적은 금액을 가게의 동전으로 받는다(0원도 된다)', () => {
  assert.deepEqual(payFrom([10, 1], ALL_KINDS, { pay: 10, back: [5, 2, 2] }), [5, 2, 2, 1]);
  assert.deepEqual(payFrom([10, 1], ALL_KINDS, { pay: 10, back: [] }), [1]);
  assert.equal(payFrom([10, 1], ALL_KINDS, { pay: 10, back: [5, 5] }), null);
  assert.equal(payFrom([10, 1], ALL_KINDS, { pay: 5, back: [] }), null);
  assert.equal(payFrom([10], BARE_KINDS, { pay: 10, back: [5, 2, 1] }), null);
  // 받을 수 있는 거스름돈은 가지마다 개수를 바꿔 가며 모두(다른 방법으로 늘어놓은 것과 수가 같다)
  for (const kinds of SUBSETS) {
    for (const pay of kinds) {
      const backs = backsFor(kinds, pay);
      assert.equal(backs.length, bruteChanges(kinds, COINS.indexOf(pay)).length, `${kinds} ${pay}`);
      assert.equal(new Set(backs.map((back) => back.join('.'))).size, backs.length);
      for (const back of backs) assert.ok(sumOf(back) < pay && back.every((coin) => kinds.includes(coin) && coin < pay));
    }
  }
  assert.equal(backsFor(ALL_KINDS, 10).length, 39);
});

test('다시 두기: 지갑이 먼저 빈 쪽이 지고 그때 끝난다. 혼자 하는 판은 낸 횟수를 센다', () => {
  const board = game(ALL_KINDS, [2], [1], 'kid');
  const now = replay(board, [{ pay: 2, back: [1] }, { pay: 1, back: [] }]);
  assert.equal(now.ok, true);
  assert.equal(now.over, true);
  assert.equal(now.winner, 'kid');
  assert.equal(now.next, null);
  assert.equal(replay(board, [{ pay: 2, back: [] }]).winner, 'teacher');
  // 끝난 뒤에 더 내거나, 차례가 아닌 쪽의 동전을 내면 ok가 아니다
  assert.equal(replay(board, [{ pay: 2, back: [] }, { pay: 1, back: [] }]).ok, false);
  assert.equal(replay(board, [{ pay: 1, back: [] }]).ok, false);
  const solo = { kinds: ALL_KINDS, kid: [5], teacher: [], first: 'kid', solo: true };
  const run = replay(solo, [{ pay: 5, back: [2, 2] }, { pay: 2, back: [1] }, { pay: 2, back: [] }, { pay: 1, back: [] }]);
  assert.deepEqual([run.over, run.count, run.winner], [true, 4, null]);
});

test('동전 한 닢의 가장 많은 횟수: 가게 15가지 모두 금액마다 표를 채우는 셈과 같다. 1원이 있으면 금액과 같다', () => {
  for (const kinds of SUBSETS) {
    assert.deepEqual(staminaTable(kinds), tableStamina(kinds), String(kinds));
    if (kinds.includes(1)) for (const coin of kinds) assert.equal(staminaOf(coin, kinds), coin);
  }
  assert.deepEqual(staminaTable(BARE_KINDS), { 2: 1, 5: 3, 10: 6 });
  assert.deepEqual(staminaTable([5, 10]), { 5: 1, 10: 2 });
  assert.deepEqual(staminaTable([2, 10]), { 2: 1, 10: 5 });
  // 메모 없는 되부름으로도 같다(작은 동전)
  for (const kinds of SUBSETS) for (const coin of kinds.filter((item) => item <= 5)) assert.equal(bruteLast(toCounts([coin]), kinds), staminaOf(coin, kinds));
});

test('지갑의 가장 많은 횟수는 동전마다의 횟수를 더한 것이다(지갑 수백 개). 작은 지갑은 메모 없는 되부름과 같다', () => {
  for (const kinds of [ALL_KINDS, BARE_KINDS, [1, 5, 10], [2, 5]]) {
    for (const purse of purses(kinds, 5, 24)) assert.equal(lastOf(purse, kinds), purse.reduce((sum, coin) => sum + staminaOf(coin, kinds), 0), `${kinds}: ${purse}`);
    for (const purse of purses(kinds, 3, 6)) assert.equal(lastOf(purse, kinds), bruteLast(toCounts(purse), kinds), `${kinds}: ${purse}`);
  }
});

test('게임: 두 사람의 모든 수를 따진 탐색(gameValue)과 메모 없는 되부름이 "횟수를 견주기"와 같다', () => {
  for (const kinds of [ALL_KINDS, BARE_KINDS, [1, 5, 10]]) {
    const list = purses(kinds, 3, 12);
    for (const mover of list) {
      for (const other of list) {
        const race = raceValue(mover, other, kinds);
        assert.deepEqual(gameValue(mover, other, kinds), race, `${kinds}: ${mover} / ${other}`);
        if (sumOf(mover) + sumOf(other) <= 7) {
          const brute = bruteGame(toCounts(mover), toCounts(other), kinds);
          assert.deepEqual({ outcome: brute.win ? 'win' : 'lose', plies: brute.plies }, race, `${kinds}: ${mover} / ${other}`);
        }
      }
    }
  }
});

test('판의 풀이: 먼저 내는 쪽마다 아이에게서 본 끝, 끝까지 내는 횟수, 두 지갑의 횟수', () => {
  const tie = solve(game(ALL_KINDS, [5, 5], [10], null));
  assert.deepEqual([tie.kid, tie.teacher, tie.plies.kid, tie.plies.teacher, tie.last.kid, tie.last.teacher, tie.value], ['lose', 'win', 19, 19, 10, 10, null]);
  const bare = solve(game(BARE_KINDS, [5, 5], [2, 2, 2, 2, 2], 'kid'));
  assert.deepEqual([bare.value, bare.last.kid, bare.last.teacher, bare.plies.kid], ['win', 6, 5, 10]);
  assert.deepEqual(solve({ kinds: ALL_KINDS, kid: [10], teacher: [], first: 'kid', solo: true }), { possible: true, solo: true, most: 10 });
  assert.equal(kidView('teacher', 'win'), 'lose');
});

test('선생님: 앞으로 낼 수 있는 횟수가 가장 많이 남는 것만 낸다. 같은 자리에서는 늘 같은 것을 낸다. 이기는 자리에서 끝까지 두면 이긴다', () => {
  const board = game(ALL_KINDS, [10, 2], [5, 5, 1], 'teacher');
  const trail = [];
  for (let step = 0; step < 60; step++) {
    const now = replay(board, trail);
    if (now.over) break;
    if (now.next === 'teacher') {
      const move = teacherMove(board, trail, { level: 5, seed: 3, first: 'teacher' });
      assert.deepEqual(teacherMove(board, trail, { level: 5, seed: 3, first: 'teacher' }), move);
      assert.equal(lastOf(payFrom(now.teacher, board.kinds, move), board.kinds), lastOf(now.teacher, board.kinds) - 1);
      trail.push(move);
    } else {
      // 아이는 거스름돈을 받지 않는다(가장 빨리 지갑이 빈다)
      trail.push({ pay: now.kid[0], back: [] });
    }
  }
  const end = replay(board, trail);
  assert.equal(end.winner, 'teacher');
  assert.equal(teacherMove(board, trail, { first: 'teacher' }), null);
  assert.equal(teacherMove({ kinds: ALL_KINDS, kid: [5], teacher: [], first: 'kid', solo: true }, []), null);
  assert.ok(movesFrom([10, 5], ALL_KINDS).length === 39 + 9);
});

test('잃은 횟수와 이기는 자리에서 지는 자리로 보낸 것', () => {
  const board = game(ALL_KINDS, [5, 1], [2, 2], 'kid');
  // 5원을 내고 2원만 받으면 앞으로 낼 수 있는 횟수를 둘 잃는다(6번 → 1번 + 3번)
  assert.deepEqual(lossesOf(board, [{ pay: 5, back: [2] }], 'kid'), [{ turn: 1, lost: 2 }]);
  assert.deepEqual(lossesOf(board, [{ pay: 5, back: [2, 2] }], 'kid'), []);
  // 6번 대 4번에서 아이가 먼저: 하나 잃어도 이기고, 둘을 잃으면 진다
  assert.deepEqual(slipsOf(board, [{ pay: 5, back: [2, 1] }], 'kid'), []);
  assert.deepEqual(slipsOf(board, [{ pay: 5, back: [2] }], 'kid'), [1]);
  assert.deepEqual(slipsOf({ ...board, solo: true }, [], 'kid'), []);
});

test('지난 기록: 끝까지 한 판이 둘이면 "왜 그럴까?"가 열린다. 작은 판은 세지 않는다. 1원이 없는 가게의 판과 연달아 진 판', () => {
  const round = (id, more = {}) => ({ kind: 'round', format: 'change', id, outcome: 'solved', side: false, board: { kinds: ALL_KINDS }, ...more });
  assert.equal(whyOpen([round('a')]), false);
  assert.equal(whyOpen([round('a'), round('b', { side: true })]), false);
  assert.equal(whyOpen([round('a'), round('b')]), true);
  assert.equal(finishedCount([round('a'), round('a')]), 1);
  assert.equal(bareSeen([round('a')]), false);
  assert.equal(bareSeen([round('a', { board: { kinds: BARE_KINDS } })]), true);
  assert.equal(lostStreak([round('a', { winner: 'teacher' }), round('b', { winner: 'kid' }), round('c', { winner: 'teacher' }), round('d', { winner: 'teacher' })]), 2);
});
