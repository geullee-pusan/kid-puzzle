// 통 세 개로 물 재기의 판과 풀이: 붓기의 규칙(붓는 통이 비거나 받는 통이 찰 때까지, 수도는 가득, 버리는 곳은 다 비움),
// 풀이 프로그램이 낸 가장 적은 붓기 수와 나올 수 있는 양, 안 되는 까닭, 풀이 프로그램이 알려 준 사실을 본다.
// 되는지와 가장 적은 수, 나올 수 있는 양은 모습의 모임을 더 늘지 않을 때까지 넓히는 다른 방법(tests/helpers/brute-jugs.js)으로 확인한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DRAIN, MAX_SIZE, TAP, checkBoard, closedStart, divisorOf, gcd, nextOf, pour, pourOf, reached, refusalOf, replay, seenAmounts, solve, targetsOf } from '../src/core/jugs.js';
import { bruteSolve, distances, startOf, stepsOf } from './helpers/brute-jugs.js';

const tapBoard = (sizes, goal, limit = null) => ({ sizes, start: sizes.map(() => 0), tap: true, goal, two: false, limit });
const closedBoard = (sizes, goal, two = false) => ({ sizes, start: closedStart(sizes), tap: false, goal, two, limit: null });

/** lo~hi에서 서로 다른 크기 count개를 작은 차례로 고르는 모든 경우 */
function choose(count, lo, hi) {
  if (count === 0) return [[]];
  const out = [];
  for (let first = lo; first <= hi; first++) for (const rest of choose(count - 1, first + 1, hi)) out.push([first, ...rest]);
  return out;
}

/** 0부터 top까지 step씩 뛰어 센 수 */
const multiples = (step, top) => Array.from({ length: Math.floor(top / step) + 1 }, (_, index) => index * step);

test('판의 규격: 통 2~3개, 크기 1~12리터, 수도 있는 판은 빈 통에서, 닫힌 판은 가장 큰 통이 가득 찬 채로 시작한다', () => {
  assert.equal(checkBoard(tapBoard([3, 7], 4)), null);
  assert.equal(checkBoard(closedBoard([4, 5, 6], 3)), null);
  assert.equal(checkBoard(closedBoard([4, 6, 6], 3, true)), null);
  assert.deepEqual(closedStart([4, 6, 6]), [0, 0, 6]);
  assert.equal(checkBoard(tapBoard([3], 1)), 'sizes');
  assert.equal(checkBoard(tapBoard([1, 2, 3, 4], 1)), 'sizes');
  assert.equal(checkBoard(tapBoard([0, 3], 1)), 'sizes');
  assert.equal(checkBoard(tapBoard([3, 13], 1)), 'sizes');
  assert.equal(checkBoard({ ...tapBoard([3, 7], 4), start: [3, 0] }), 'start');
  assert.equal(checkBoard({ ...closedBoard([4, 5, 6], 3), start: [0, 5, 0] }), 'start');
  assert.equal(checkBoard(tapBoard([3, 7], 0)), 'goal');
  assert.equal(checkBoard(tapBoard([3, 7], 13)), 'goal');
  assert.equal(checkBoard(tapBoard([3, 7], 4, 0)), 'limit');
  assert.equal(checkBoard({ ...tapBoard([3, 7], 4), tap: 1 }), 'tap');
  assert.equal(MAX_SIZE, 12);
});

test('붓기: 붓는 통이 비거나 받는 통이 가득 찰 때까지 붓는다. 수도는 가득 채우고 버리는 곳은 다 비운다. 할 수 없는 붓기는 까닭을 낸다', () => {
  const board = tapBoard([3, 7], 4);
  assert.deepEqual(pourOf(board, [0, 7], 1, 0), { water: [3, 4], moved: 3 });
  assert.deepEqual(pourOf(board, [2, 3], 0, 1), { water: [0, 5], moved: 2 });
  assert.deepEqual(pourOf(board, [1, 0], TAP, 1), { water: [1, 7], moved: 7 });
  assert.deepEqual(pourOf(board, [1, 5], 1, DRAIN), { water: [1, 0], moved: 5 });
  assert.equal(refusalOf(board, [0, 7], 0, 1), 'empty');
  assert.equal(refusalOf(board, [3, 7], 0, 1), 'full');
  assert.equal(refusalOf(board, [3, 2], TAP, 0), 'full');
  assert.equal(refusalOf(board, [0, 2], 0, DRAIN), 'empty');
  assert.equal(refusalOf(board, [1, 2], 1, 1), 'same');
  assert.equal(refusalOf(board, [1, 2], TAP, DRAIN), 'tap-drain');
  const closed = closedBoard([4, 5, 6], 3);
  assert.equal(refusalOf(closed, [0, 0, 6], TAP, 0), 'no-tap');
  assert.equal(refusalOf(closed, [0, 0, 6], 2, DRAIN), 'no-tap');
  assert.deepEqual(targetsOf(closed, [0, 0, 6], 2), [0, 1]);
  assert.deepEqual(targetsOf(board, [0, 0], TAP), [0, 1]);
  assert.deepEqual(targetsOf(board, [3, 2], 1), [DRAIN]);
  assert.deepEqual(replay(board, [[TAP, 1], [1, 0]]), { ok: true, water: [3, 4], moves: 2 });
  assert.equal(replay(board, [[0, 1]]).ok, false);
  assert.equal(replay(closed, [[TAP, 0]]).ok, false);
  assert.equal(replay(board, [[TAP, 2]]).ok, false);
  assert.ok(reached(board, [3, 4]));
  // 두 통에 나누는 판은 어느 두 통이든 그 양씩 들면 된다
  assert.ok(reached(closedBoard([4, 6, 8], 4, true), [4, 0, 4]));
  assert.ok(reached(closedBoard([4, 6, 8], 4, true), [0, 4, 4]));
  assert.ok(reached(closedBoard([4, 6, 8], 4, true), [4, 4, 0]));
  assert.ok(!reached(closedBoard([4, 6, 8], 4, true), [2, 4, 2]));
  // 지나온 모습에서 나온 양(처음 모습도 센다)
  assert.deepEqual(seenAmounts(board, [[TAP, 1], [1, 0], [0, DRAIN]]), [0, 3, 4, 7]);
  // 한 번에 갈 수 있는 모습은 다른 방법으로 적은 것과 같다. 물의 양을 모두 더한 것은 닫힌 판에서 그대로다
  for (const [sizes, tap, water] of [[[3, 7], true, [1, 5]], [[4, 5, 6], false, [4, 0, 2]], [[2, 5, 9], true, [2, 3, 0]], [[3, 4, 8], false, [0, 4, 4]]]) {
    const item = { sizes, start: water, tap, goal: 1, two: false, limit: null };
    const mine = new Set(nextOf(item, water).map((next) => next.water.join(' ')));
    assert.deepEqual(mine, new Set(stepsOf(sizes, tap, water).map((next) => next.join(' '))));
    if (!tap) for (const next of nextOf(item, water)) assert.equal(next.water.reduce((a, b) => a + b), water.reduce((a, b) => a + b));
  }
  assert.deepEqual(pour(board, [0, 0], TAP, 0), [3, 0]);
});

test('풀이: 수도 있는 통 둘(1~9리터), 통 셋(2~8리터), 닫힌 세 통(1~12리터)의 모든 판에서 다른 방법과 같다. 한 가지 방법은 그대로 해 보면 만들 양이 생긴다', () => {
  const check = (board, brute) => {
    const found = solve(board);
    const where = `${board.tap ? '수도' : '닫힌'} ${board.sizes.join(',')} → ${board.two ? '둘에 ' : ''}${board.goal}`;
    assert.equal(found.min, brute.min, where);
    assert.equal(found.possible, brute.possible, where);
    assert.deepEqual(found.reach, brute.reach, where);
    assert.equal(found.states, brute.states, where);
    assert.equal(found.all.length, found.states, where);
    if (found.possible) {
      const after = replay(board, found.steps);
      assert.ok(after.ok && reached(board, after.water), where);
      assert.equal(found.steps.length, found.min, where);
      assert.equal(found.reason, null, where);
    } else {
      const reason = board.goal > Math.max(...board.sizes) ? 'big' : board.goal % divisorOf(board) !== 0 ? 'divisor' : 'search';
      assert.equal(found.reason, reason, where);
    }
  };
  /** 크기마다 모습까지의 거리를 한 번 구해 두고 만들 양마다 견준다 */
  const sweep = (sizes, tap, goals, two = false) => {
    const dist = distances(sizes, tap, startOf(sizes, tap));
    const states = [...dist].map(([key, d]) => [key.split(' ').map(Number), d]);
    const reach = [...new Set(states.flatMap(([water]) => water))].sort((a, b) => a - b);
    for (const goal of goals) {
      const board = tap ? tapBoard(sizes, goal) : closedBoard(sizes, goal, two);
      const hits = states.filter(([water]) => water.filter((value) => value === goal).length >= (two ? 2 : 1)).map(([, d]) => d);
      const min = hits.length === 0 ? null : Math.min(...hits);
      check(board, { possible: min !== null, min, reach, states: dist.size });
    }
  };
  const goalsUpTo = (top) => Array.from({ length: top + 1 }, (_, index) => index + 1);
  for (const sizes of choose(2, 1, 9)) sweep(sizes, true, goalsUpTo(sizes[1]));
  for (const sizes of choose(3, 2, 8)) sweep(sizes, true, goalsUpTo(sizes[2]));
  for (const sizes of choose(3, 1, 12)) {
    sweep(sizes, false, goalsUpTo(sizes[2]));
    if (sizes[2] % 2 === 0) sweep(sizes, false, [sizes[2] / 2], true);
  }
  // 같은 크기의 통이 있는 판도 된다(직접 만들기)
  check(closedBoard([4, 6, 6], 3), bruteSolve(closedBoard([4, 6, 6], 3)));
  check(tapBoard([4, 4], 2), bruteSolve(tapBoard([4, 4], 2)));
});

test('풀이 프로그램이 알려 준 것: 수도 있는 판에서 나오는 양은 통의 크기를 모두 나누는 가장 큰 수씩 뛰어 센 수이고, 가장 큰 통까지 모두 나온다', () => {
  for (const sizes of choose(2, 1, 12)) {
    const step = gcd(sizes[0], sizes[1]);
    assert.deepEqual(bruteSolve(tapBoard(sizes, 1)).reach, multiples(step, sizes[1]), sizes.join());
  }
  for (const sizes of choose(3, 1, 12)) {
    const step = gcd(gcd(sizes[0], sizes[1]), sizes[2]);
    assert.deepEqual(solve(tapBoard(sizes, 1)).reach, multiples(step, sizes[2]), sizes.join());
  }
  // 수도 있는 통 둘에서 통의 크기가 아닌 양을 만드는 가장 적은 붓기 수는 늘 2씩 뛰어 센 수다(채우고 붓기를 짝지어 한다)
  for (const sizes of choose(2, 1, 12)) {
    for (let goal = 1; goal < sizes[1]; goal++) {
      if (sizes.includes(goal)) continue;
      const found = solve(tapBoard(sizes, goal));
      if (found.possible) assert.equal(found.min % 2, 0, `${sizes.join()} → ${goal}`);
    }
  }
  assert.equal(solve(tapBoard([2, 9], 1)).min, 8);
  assert.equal(Math.max(...choose(2, 1, 12).flatMap((sizes) => Array.from({ length: sizes[1] - 1 }, (_, index) => solve(tapBoard(sizes, index + 1)).min ?? 0))), 20);
});

test('풀이 프로그램이 알려 준 것: 닫힌 세 통은 뛰어 세는 수 가운데에도 끝내 안 나오는 양이 있다(모습은 많아야 26가지)', () => {
  const triples = choose(3, 1, 12);
  const gaps = triples.filter((sizes) => {
    const step = gcd(gcd(sizes[0], sizes[1]), sizes[2]);
    const found = bruteSolve(closedBoard(sizes, 1));
    return found.reach.join() !== multiples(step, sizes[2]).join();
  });
  assert.equal(triples.length, 220);
  assert.equal(gaps.length, 73);
  assert.equal(Math.max(...triples.map((sizes) => solve(closedBoard(sizes, 1)).states)), 26);
  // 4, 5, 6리터(6리터가 가득): 1씩 뛰어 세는데도 3리터만 안 나온다. 모습은 12가지
  assert.deepEqual(bruteSolve(closedBoard([4, 5, 6], 3)), { possible: false, min: null, reach: [0, 1, 2, 4, 5, 6], states: 12 });
  assert.equal(solve(closedBoard([4, 5, 6], 3)).reason, 'search');
  // 가장 큰 통이 다른 두 통을 더한 것보다 크거나 같아도 안 나오는 양이 있는 판이 있다
  assert.ok(gaps.some((sizes) => sizes[2] >= sizes[0] + sizes[1]));
  // 닫힌 세 통에서 가장 적은 붓기 수가 가장 많은 판: 6, 7, 12리터로 9리터(11번)
  assert.equal(bruteSolve(closedBoard([6, 7, 12], 9)).min, 11);
  // 잘 알려진 8리터를 둘로 나누기(3, 5, 8)는 7번이다(사다리에는 내지 않는다)
  assert.equal(bruteSolve(closedBoard([3, 5, 8], 4, true)).min, 7);
});

test('다른 방법끼리도 견준다: 처음 판과 3단계의 첫 안 되는 판', () => {
  assert.deepEqual(bruteSolve(tapBoard([3, 7], 4)), { possible: true, min: 2, reach: [0, 1, 2, 3, 4, 5, 6, 7], states: solve(tapBoard([3, 7], 4)).states });
  assert.deepEqual(bruteSolve(tapBoard([4, 6], 5)), { possible: false, min: null, reach: [0, 2, 4, 6], states: solve(tapBoard([4, 6], 5)).states });
  assert.equal(solve(tapBoard([4, 6], 5)).reason, 'divisor');
  assert.equal(solve(tapBoard([4, 6], 8)).reason, 'big');
  assert.equal(divisorOf(tapBoard([4, 6], 5)), 2);
  assert.equal(divisorOf(closedBoard([4, 8, 10], 5)), 2);
});
