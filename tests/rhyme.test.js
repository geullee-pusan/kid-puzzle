// 세는 노래의 셈(src/core/rhyme.js)을 다른 방법으로 다시 센다: 손가락을 한 칸씩 옮기며 낱말을 세고, 빼기 판은 친구를 하나씩 지우며 센다.
// 친구 3~12명, 낱말 1~60개의 모든 판과 모든 시작을 본다. 술래가 될 친구마다 시작이 꼭 하나인지도 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_FRIENDS, MAX_WORDS, MIN_FRIENDS, MIN_WORDS, SONG_WORDS, checkBoard, chosenOf, copyBoard, countSteps, leaveSteps, playOf, roundsOf, solve, solveItem, startFor, survivorOf, survivorOffset, wordAt } from '../src/core/rhyme.js';
import { bruteSing, bruteStarts } from './helpers/brute-rhyme.js';

const SIZES = Array.from({ length: MAX_FRIENDS - MIN_FRIENDS + 1 }, (_, index) => MIN_FRIENDS + index);
const WORDS = Array.from({ length: MAX_WORDS - MIN_WORDS + 1 }, (_, index) => MIN_WORDS + index);

test('세는 판: 친구 3~12명, 낱말 1~60개, 모든 시작에서 식으로 구한 술래와 한 낱말씩 짚은 술래가 손가락으로 센 것과 같다', () => {
  for (const n of SIZES) {
    for (const k of WORDS) {
      for (let start = 0; start < n; start++) {
        const brute = bruteSing(n, k, start, false);
        assert.equal(chosenOf(n, k, start), brute.chosen, `${n}명 ${k}개 ${start}부터`);
        const steps = countSteps(n, k, start);
        assert.equal(steps.length, k);
        assert.equal(steps[0].friend, start);
        assert.equal(steps.at(-1).friend, brute.chosen);
        assert.deepEqual(steps.map((step) => step.word), WORDS.slice(0, k));
        assert.equal(steps.filter((step) => step.out).length, 1);
        assert.equal(playOf({ n, k, leave: false }, start).chosen, brute.chosen);
      }
    }
  }
});

test('빼기 판: 친구 3~12명, 낱말 1~60개, 모든 시작에서 한 명씩 빼 본 것과 줄여 가는 셈이 친구를 지우며 센 것과 같다', () => {
  for (const n of SIZES) {
    for (const k of WORDS) {
      for (let start = 0; start < n; start++) {
        const brute = bruteSing(n, k, start, true);
        const { steps, order, last } = leaveSteps(n, k, start);
        assert.equal(last, brute.chosen, `${n}명 ${k}개 ${start}부터`);
        assert.deepEqual(order, brute.order);
        assert.equal(survivorOf(n, k, start), brute.chosen);
        // 낱말은 빠지는 친구마다 k개씩, 모두 (n - 1) × k개다. 빠진 친구는 다시 짚지 않는다
        assert.equal(steps.length, (n - 1) * k);
        assert.equal(steps.length, brute.words);
        assert.deepEqual(steps.filter((step) => step.out).map((step) => step.friend), order);
        const gone = new Set();
        for (const step of steps) {
          assert.ok(!gone.has(step.friend));
          if (step.out) gone.add(step.friend);
        }
      }
    }
  }
});

test('시작은 꼭 하나다: 모든 판, 모든 깃발 친구에서 모든 친구부터 불러 보면 깃발 친구가 술래가 되는 시작이 하나뿐이고, 풀이 프로그램의 시작과 같다', () => {
  for (const leave of [false, true]) {
    for (const n of SIZES) {
      for (const k of WORDS) {
        // 시작마다의 술래를 한 번씩 세어 두고(시작이 한 자리 옮기면 술래도 한 자리 옮긴다) 깃발 친구마다 본다
        const chosen = Array.from({ length: n }, (_, start) => bruteSing(n, k, start, leave).chosen);
        for (let start = 0; start < n; start++) assert.equal(chosen[start], (chosen[0] + start) % n, `${leave}: ${n}명 ${k}개`);
        for (let target = 0; target < n; target++) {
          const starts = chosen.flatMap((value, start) => (value === target ? [start] : []));
          assert.equal(starts.length, 1);
          assert.equal(solveItem({ n, k, target, leave, song: 0 }).start, starts[0]);
          if (!leave) assert.equal(startFor(n, k, target), starts[0]);
        }
      }
    }
  }
  assert.deepEqual(bruteStarts({ n: 5, k: 23, target: 2, leave: false }), [0]);
});

test('바퀴: 낱말 수는 바퀴 수 × 친구 수 + 남는 낱말 수다. 남는 낱말이 r개면 처음 친구부터 r째, 0개면 처음 친구 바로 앞 친구가 술래다', () => {
  for (const n of SIZES) {
    for (const k of WORDS) {
      const { rounds, rest } = roundsOf(n, k);
      assert.equal(rounds * n + rest, k);
      assert.ok(rest >= 0 && rest < n);
      const chosen = bruteSing(n, k, 0, false).chosen;
      assert.equal(chosen, rest === 0 ? n - 1 : rest - 1, `${n}명 ${k}개`);
      // 바퀴를 덜어 낸 노래(남는 낱말만, 또는 한 바퀴와 남는 낱말)도 같은 친구에서 끝난다
      if (rest > 0) assert.equal(bruteSing(n, rest, 0, false).chosen, chosen);
      assert.equal(bruteSing(n, n + rest, 0, false).chosen, chosen);
    }
    // 낱말 수가 친구 수와 같거나 두 배면 처음 친구 바로 앞 친구, 하나 많거나 두 배보다 하나 많으면 처음 친구가 술래다
    for (const k of [n, 2 * n]) assert.equal(bruteSing(n, k, 2, false).chosen, 1);
    for (const k of [n + 1, 2 * n + 1]) assert.equal(bruteSing(n, k, 2, false).chosen, 2);
  }
});

test('빼기 판의 사실: 시작에서 남는 친구까지의 거리는 시작과 상관없고, 낱말이 1개면 마지막 친구, 2개면 친구 수에 따라 달라진다', () => {
  for (const n of SIZES) {
    for (const k of WORDS) {
      const offset = (bruteSing(n, k, 0, true).chosen + n) % n;
      assert.equal(survivorOffset(n, k), offset);
      for (let start = 0; start < n; start++) assert.equal((bruteSing(n, k, start, true).chosen - start + n) % n, offset);
    }
    assert.equal(survivorOffset(n, 1), n - 1);
  }
  // 친구 5명, 낱말 2개: 토끼(0)부터 하면 고양이(2), 곰(1)부터 하면 강아지(3)가 남는다
  assert.equal(bruteSing(5, 2, 0, true).chosen, 2);
  assert.equal(bruteSing(5, 2, 1, true).chosen, 3);
  assert.deepEqual([4, 8].map((n) => survivorOffset(n, 2)), [0, 0]);
});

test('판의 규격: 친구 3~12명, 낱말 1~60개, 깃발 친구는 원 안, 원은 1~3개. 풀이는 원마다 시작 하나다', () => {
  const item = { n: 5, k: 23, target: 2, leave: false, song: 4 };
  assert.equal(checkBoard({ items: [item] }), null);
  assert.equal(checkBoard(null), 'no-board');
  assert.equal(checkBoard({ items: [] }), 'items');
  assert.equal(checkBoard({ items: [item, item, item, item] }), 'items');
  for (const bad of [{ n: 2 }, { n: 13 }, { k: 0 }, { k: 61 }, { target: 5 }, { target: -1 }, { leave: 'yes' }, { song: SONG_WORDS }, { n: 4.5 }]) {
    assert.equal(checkBoard({ items: [{ ...item, ...bad }] }), 'item', JSON.stringify(bad));
  }
  const board = { items: [item, { ...item, leave: true }] };
  assert.deepEqual(copyBoard(board), board);
  assert.notEqual(copyBoard(board).items[0], board.items[0]);
  const solution = solve(board);
  assert.equal(solution.possible, true);
  assert.deepEqual(solution.items.map((answer) => answer.start), board.items.map((entry) => bruteStarts(entry)[0]));
  assert.deepEqual([solution.items[0].rounds, solution.items[0].rest], [4, 3]);
  assert.equal(wordAt(60, 5), 1);
});
