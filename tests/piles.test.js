// 있는 만큼 받기의 판과 풀이: 옮기기의 규칙(받는 그릇에 있는 만큼, 주는 그릇에 그만큼 있어야, 빈 그릇은 받지 않는다),
// 풀이 프로그램이 낸 가장 적은 수와 안 되는 까닭, 풀이 프로그램이 알려 준 사실을 본다.
// 되는지와 가장 적은 수는 그릇의 차례를 버리고 깊이를 늘려 가며 찾는 다른 방법(tests/helpers/brute-piles.js)으로 확인한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_BOWLS, MAX_TOTAL, checkBoard, give, isEqual, nextOf, previousOf, receiversOf, refusalOf, replay, solve, totalOf } from '../src/core/piles.js';
import { bruteMin, bruteSolve, closureOf, orderedCount } from './helpers/brute-piles.js';

const board = (heaps, limit = null) => ({ heaps, limit });

/** 그릇 bowls개에 구슬 total개를 나누는 모든 판(빈 그릇도 된다) */
function allHeaps(bowls, total) {
  if (bowls === 1) return [[total]];
  const out = [];
  for (let first = 0; first <= total; first++) for (const rest of allHeaps(bowls - 1, total - first)) out.push([first, ...rest]);
  return out;
}

test('판의 규격: 그릇 3~4개, 구슬 2~40개, 정한 횟수는 1 이상이거나 없다', () => {
  assert.equal(checkBoard(board([4, 2, 6])), null);
  assert.equal(checkBoard(board([4, 2, 6, 0], 3)), null);
  assert.equal(checkBoard(board([4, 2])), 'heaps');
  assert.equal(checkBoard(board([1, 1, 1, 1, 1])), 'heaps');
  assert.equal(checkBoard(board([1, -1, 2])), 'heaps');
  assert.equal(checkBoard(board([1, 0, 0])), 'total');
  assert.equal(checkBoard(board([20, 20, 1])), 'total');
  assert.equal(checkBoard(board([1, 2, 3], 0)), 'limit');
  assert.equal(MAX_BOWLS, 4);
  assert.equal(MAX_TOTAL, 40);
});

test('옮기기: 주는 그릇은 받는 그릇에 있는 만큼 준다. 그만큼 없으면, 받는 그릇이 비었으면, 같은 그릇이면 줄 수 없다', () => {
  assert.deepEqual(give([4, 2, 6], 2, 0), [8, 2, 2]);
  assert.deepEqual(give([4, 2, 6], 2, 1), [4, 4, 4]);
  assert.equal(refusalOf([4, 2, 6], 1, 0), 'few');
  assert.equal(refusalOf([4, 0, 6], 2, 1), 'empty');
  assert.equal(refusalOf([4, 2, 6], 1, 1), 'same');
  // 같은 수끼리는 줄 수 있고, 주는 그릇이 빈다
  assert.equal(refusalOf([5, 5, 2], 0, 1), null);
  assert.deepEqual(give([5, 5, 2], 0, 1), [0, 10, 2]);
  assert.deepEqual(receiversOf([4, 2, 6], 0), [1]);
  assert.deepEqual(receiversOf([4, 2, 6], 2), [0, 1]);
  assert.deepEqual(receiversOf([0, 2, 6], 0), []);
  assert.deepEqual(replay(board([4, 2, 6]), [[2, 0], [0, 1]]), { ok: true, heaps: [6, 4, 2], moves: 2 });
  assert.deepEqual(replay(board([4, 2, 6]), [[2, 1]]), { ok: true, heaps: [4, 4, 4], moves: 1 });
  assert.equal(replay(board([4, 2, 6]), [[1, 0]]).ok, false);
  assert.equal(replay(board([4, 2, 6]), [[0, 3]]).ok, false);
  // 한 번에 갈 수 있는 모습은 다른 방법으로 센 것과 같다
  for (const heaps of [[4, 2, 6], [1, 1, 1, 5], [0, 3, 3]]) {
    const mine = new Set(nextOf(heaps).map((item) => item.heaps.slice().sort((a, b) => a - b).join(' ')));
    const other = closureOf(heaps);
    for (const key of mine) assert.ok(other.has(key));
  }
  // 모두 몇 개는 옮겨도 그대로다
  for (const item of nextOf([3, 9, 12, 5])) assert.equal(totalOf(item.heaps), 29);
});

test('거꾸로 한 번: 받은 그릇을 반으로 되돌린 모습에서 한 번 옮기면 지금 모습이다. 홀수 개씩인 그릇들은 바로 전 모습이 없다', () => {
  for (const heaps of [[8, 8, 8], [4, 4, 4, 4], [2, 6, 10], [3, 3, 3]]) {
    for (const item of previousOf(heaps)) assert.deepEqual(give(item.heaps, item.move[0], item.move[1]), heaps);
    // 한 번에 이 모습이 되는 모든 모습을 거꾸로 한 번으로 찾는다(구슬 수가 같은 모든 모습을 해 본다)
    const all = allHeaps(heaps.length, totalOf(heaps)).filter((state) => nextOf(state).some((item) => item.heaps.join() === heaps.join()));
    assert.deepEqual(new Set(all.map((state) => state.join())), new Set(previousOf(heaps).map((item) => item.heaps.join())));
  }
  assert.deepEqual(previousOf([3, 3, 3]), []);
  assert.equal(previousOf([8, 8, 8]).length, 6);
});

test('풀이: 그릇 셋 구슬 18개까지, 그릇 넷 구슬 12개까지 모든 판에서 다른 방법과 같다. 한 가지 방법은 그대로 해 보면 똑같아진다', () => {
  const check = (heaps) => {
    const found = solve(board(heaps));
    const min = bruteMin(heaps);
    assert.equal(found.min, min, heaps.join());
    assert.equal(found.possible, min !== null, heaps.join());
    if (found.possible) {
      const after = replay(board(heaps), found.steps);
      assert.ok(after.ok && isEqual(after.heaps), heaps.join());
      assert.equal(found.steps.length, found.min);
      assert.equal(found.reason, null);
    } else {
      assert.equal(found.reason, totalOf(heaps) % heaps.length === 0 ? 'search' : 'count', heaps.join());
      assert.equal(found.tried, orderedCount(heaps), heaps.join());
    }
  };
  for (let total = 2; total <= 18; total++) for (const heaps of allHeaps(3, total)) check(heaps);
  for (let total = 2; total <= 12; total++) for (const heaps of allHeaps(4, total)) check(heaps);
});

test('풀이 프로그램이 알려 준 것(그릇마다 구슬 1개 이상)', () => {
  const starts = (bowls, total) => allHeaps(bowls, total).filter((heaps) => heaps.every((value) => value > 0) && !isEqual(heaps));
  const possibleCount = (bowls, total) => starts(bowls, total).filter((heaps) => solve(board(heaps)).possible).length;
  // 그릇 셋: 모두 몇 개가 3으로 나누어떨어지지 않으면 안 된다. 나누어떨어져도 그릇마다의 수가 홀수면 처음부터 같지 않은 한 안 된다
  for (let total = 4; total <= 30; total++) {
    const yes = possibleCount(3, total);
    if (total % 3 !== 0 || (total / 3) % 2 === 1) assert.equal(yes, 0, `${total}개`);
  }
  // 되는 판의 수: 6개 9판 모두, 12개 54판에 51판(안 되는 셋은 3, 3, 6개를 늘어놓은 판), 18개 135판에 9판, 24개 252판에 231판
  assert.equal(possibleCount(3, 6), 9);
  assert.equal(starts(3, 12).length, 54);
  assert.equal(possibleCount(3, 12), 51);
  assert.deepEqual(starts(3, 12).filter((heaps) => !solve(board(heaps)).possible).map((heaps) => heaps.slice().sort().join()), ['3,3,6', '3,3,6', '3,3,6']);
  assert.equal(possibleCount(3, 18), 9);
  assert.equal(possibleCount(3, 24), 231);
  // 구슬 24개에서 가장 적은 수는 많아야 6번
  assert.equal(Math.max(...starts(3, 24).map((heaps) => solve(board(heaps)).min ?? 0)), 6);
  // 그릇 넷: 16개는 모든 판이 된다. 12개, 20개(그릇마다 홀수 개)는 한 판도 안 된다
  assert.equal(possibleCount(4, 16), starts(4, 16).length);
  assert.equal(possibleCount(4, 12), 0);
  assert.equal(possibleCount(4, 20), 0);
  // 그릇 셋에서 한 그릇을 비우는 것은 구슬 24개까지 모든 판에서 된다(사다리에는 내지 않는다)
  for (let total = 3; total <= 24; total++) {
    for (const heaps of starts(3, total)) assert.notEqual(bruteMin(heaps, (state) => state.includes(0)), null, heaps.join());
  }
});

test('다른 방법끼리도 견준다: 처음 판과 3단계의 첫 안 되는 판', () => {
  assert.deepEqual(bruteSolve(board([4, 2, 6])), { possible: true, min: 1 });
  assert.deepEqual(bruteSolve(board([3, 5, 2])), { possible: false, min: null });
  assert.equal(solve(board([3, 5, 2])).reason, 'count');
  assert.equal(solve(board([2, 3, 4])).reason, 'search');
});
