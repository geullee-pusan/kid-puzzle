// 가장 나쁜 주머니의 판과 풀이: 판의 규격, 물음대로인지, 가장 나쁜 꺼내기와 가장 적은 수, 선생님이 꺼내는 차례, 넣은 수의 결과,
// 풀이 프로그램이 알려 준 사실을 본다. 가장 적은 수는 꺼낼 수 있는 모든 묶음을 늘어놓는 다른 방법(tests/helpers/brute-pouch.js)으로 확인한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_PER, MAX_TOTAL, canDraw, checkBoard, drawFor, isMet, judge, metAt, needOf, nextSlots, solve, tally, totalOf, worstOrder, worstTally } from '../src/core/pouch.js';
import { bruteMet, bruteNeed } from './helpers/brute-pouch.js';

const same = (k) => ({ kind: 'same', k, color: null });
const color = (slot, k) => ({ kind: 'color', k, color: slot });
const every = { kind: 'every', k: null, color: null };
const mixed = { kind: 'mixed', k: null, color: null };
const pouch = (counts, goal) => ({ counts, hues: counts.map((_, slot) => slot), goal });

/** 색 m가지에 색마다 1~top개인 모든 주머니 */
function* pouches(m, top) {
  if (m === 0) {
    yield [];
    return;
  }
  for (const rest of pouches(m - 1, top)) for (let a = 1; a <= top; a++) yield [...rest, a];
}

/** 주머니 하나에 물을 수 있는 물음들 */
function goalsFor(m) {
  const out = [same(2), same(3), same(4), every, mixed];
  for (let slot = 0; slot < m; slot++) out.push(color(slot, 1), color(slot, 2), color(slot, 3));
  return out;
}

test('판의 규격: 색 2~5가지, 색마다 1~9개, 모두 30개까지, 물감은 서로 다르고, 물음은 네 가지', () => {
  assert.equal(checkBoard(pouch([3, 4], same(2))), null);
  assert.equal(checkBoard(pouch([3], same(2))), 'counts');
  assert.equal(checkBoard(pouch([1, 1, 1, 1, 1, 1], same(2))), 'counts');
  assert.equal(checkBoard(pouch([0, 4], same(2))), 'counts');
  assert.equal(checkBoard(pouch([10, 4], same(2))), 'counts');
  assert.equal(checkBoard(pouch([9, 9, 9, 9], same(2))), 'total');
  assert.equal(checkBoard({ counts: [2, 2], hues: [1, 1], goal: same(2) }), 'hues');
  assert.equal(checkBoard({ counts: [2, 2], hues: [0, 5], goal: same(2) }), 'hues');
  assert.equal(checkBoard(pouch([2, 2], same(1))), 'goal');
  assert.equal(checkBoard(pouch([2, 2], color(2, 1))), 'goal');
  assert.equal(checkBoard(pouch([2, 2], { kind: 'every', k: 2, color: null })), 'goal');
  assert.equal(checkBoard(pouch([2, 2], { kind: 'odd', k: null, color: null })), 'goal');
  assert.equal(MAX_PER, 9);
  assert.equal(MAX_TOTAL, 30);
});

test('물음대로인가: 같은 색 k개, 정한 색 k개, 모든 색 하나씩, 서로 다른 색 둘. 다른 방법으로 센 것과 같다', () => {
  assert.equal(isMet(same(2), [1, 1, 1]), false);
  assert.equal(isMet(same(2), [0, 2, 0]), true);
  assert.equal(isMet(color(1, 2), [3, 1, 0]), false);
  assert.equal(isMet(every, [1, 0, 2]), false);
  assert.equal(isMet(every, [1, 1, 2]), true);
  assert.equal(isMet(mixed, [0, 4, 0]), false);
  assert.equal(isMet(mixed, [0, 4, 1]), true);
  for (const drawn of [[0, 0, 0], [2, 0, 1], [1, 1, 1], [0, 3, 0], [3, 3, 3]]) {
    for (const goal of goalsFor(3)) assert.equal(isMet(goal, drawn), bruteMet(goal, drawn), `${JSON.stringify(goal)} ${drawn}`);
  }
  assert.deepEqual(tally(3, [0, 2, 2, 1, 2]), [1, 1, 3]);
  assert.equal(metAt(pouch([4, 3, 5], same(2)), [0, 1, 2, 1]), 4);
  assert.equal(metAt(pouch([4, 3, 5], same(2)), [0, 1, 2]), null);
  assert.equal(canDraw(pouch([1, 2], same(2)), [1, 1]), true);
  assert.equal(canDraw(pouch([1, 2], same(2)), [0, 0]), false);
  assert.equal(canDraw(pouch([1, 2], same(2)), [2]), false);
});

test('가장 적은 수와 가장 나쁜 꺼내기: 색 2~4가지의 작은 주머니 모두에서 꺼낼 수 있는 모든 묶음을 늘어놓은 것과 같다', () => {
  let boards = 0;
  for (const [m, top] of [[2, 5], [3, 4], [4, 3]]) {
    for (const counts of pouches(m, top)) {
      for (const goal of goalsFor(m)) {
        const board = pouch(counts, goal);
        const where = `${counts} ${JSON.stringify(goal)}`;
        const brute = bruteNeed(board);
        const need = needOf(board);
        assert.equal(need, brute.need, where);
        const order = worstOrder(board);
        // 가장 나쁜 꺼내기는 꺼낼 수 있고, 어느 때에도 물음대로가 아니며, 물음대로 되지 않는 가장 많은 꺼내기다
        assert.ok(canDraw(board, order), where);
        assert.equal(metAt(board, order), null, where);
        assert.equal(order.length, brute.worst, where);
        assert.ok(brute.worstDraws.some((drawn) => drawn.join() === tally(m, order).join()), where);
        assert.deepEqual(tally(m, order), worstTally(board), where);
        if (need === null) {
          // 주머니를 다 꺼내도 물음대로가 아니다
          assert.equal(order.length, totalOf(counts), where);
          continue;
        }
        assert.equal(order.length, need - 1, where);
        // 그다음 하나: 주머니에 남은 어느 색이 나와도 물음대로다
        const next = nextSlots(board);
        assert.ok(next.length > 0, where);
        for (const slot of next) assert.equal(metAt(board, [...order, slot]), need, where);
        boards += 1;
      }
    }
  }
  assert.ok(boards > 1500, `${boards}`);
});

test('선생님이 n개를 꺼내는 차례: 모자라면 물음대로 되지 않고, 넉넉하면 가장 적은 수 안에 물음대로 된다. 넣은 수의 결과', () => {
  for (const [m, top] of [[3, 4]]) {
    for (const counts of pouches(m, top)) {
      for (const goal of goalsFor(m)) {
        const board = pouch(counts, goal);
        const need = needOf(board);
        const total = totalOf(counts);
        for (let n = 1; n <= total; n++) {
          const drawn = drawFor(board, n);
          assert.equal(drawn.length, n);
          assert.ok(canDraw(board, drawn));
          if (need === null || n < need) assert.equal(metAt(board, drawn), null);
          else assert.ok(metAt(board, drawn) <= need);
          assert.equal(judge(board, n), need === null ? 'never' : n < need ? 'short' : n === need ? 'exact' : 'more');
        }
        assert.equal(judge(board, total + 1), 'over');
        assert.equal(judge(board, 0), 'none');
      }
    }
  }
});

test('풀이 프로그램이 알려 준 것: 같은 색 둘은 구슬 수와 상관없이 색의 수 + 1개. 적은 색은 그만큼만, 정한 색은 다른 색이 먼저 다 나온다', () => {
  // 같은 색 둘
  assert.equal(needOf(pouch([3, 4], same(2))), 3);
  assert.equal(needOf(pouch([9, 1, 1], same(2))), 4);
  assert.equal(needOf(pouch([2, 2, 2, 2, 2], same(2))), 6);
  // 같은 색 셋: 색마다 둘씩 나온 다음. 노랑이 하나뿐이면 노랑은 하나에서 멈춘다
  assert.equal(needOf(pouch([5, 5, 5], same(3))), 7);
  assert.equal(needOf(pouch([5, 4, 1], same(3))), 6);
  // 어느 색도 셋이 안 되면 반드시가 없다
  assert.equal(needOf(pouch([2, 2, 2], same(3))), null);
  // 정한 색: 다른 색 모두 + k
  assert.equal(needOf(pouch([4, 3, 5], color(0, 2))), 10);
  assert.equal(needOf(pouch([1, 3, 5], color(0, 2))), null);
  // 모든 색 하나씩: 가장 적은 색 하나만 빼고 모두 + 1
  assert.equal(needOf(pouch([4, 3, 5], every)), 10);
  // 서로 다른 색 둘: 가장 많은 색 모두 + 1
  assert.equal(needOf(pouch([4, 3, 5], mixed)), 6);
  const found = solve(pouch([4, 3, 5], same(2)));
  assert.deepEqual(found, { possible: true, min: 4, total: 12, worst: [0, 1, 2], next: [0, 1, 2] });
  assert.deepEqual(solve(pouch([2, 2, 2], same(3))).next, []);
});
