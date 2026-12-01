// 새 모으기의 판과 풀이: 걸음의 규칙(둘째 새는 같은 거리를 반대쪽으로, 막 날아간 새는 다시 날 수 없다), 풀이 프로그램이 낸 답,
// 번호의 합만으로 안 되는 판이 모두 가려진다는 것, 한 그루에 한 마리 판이 나무 수의 홀짝으로 갈린다는 것을 본다.
// 되는지와 가장 적은 수는 새마다 앉은 나무를 늘어놓아 다시 푸는 다른 방법(tests/helpers/brute-birds.js)으로 확인한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_BIRDS, MAX_TREES, checkBoard, forcedTree, gatheredTree, isGathered, partnersOf, replay, solve, sumOf, targetsOf, totalOf } from '../src/core/birds.js';
import { allBoards, bruteSolve } from './helpers/brute-birds.js';

const board = (birds, target = null) => ({ n: birds.length, birds, target });

test('판의 규격: 나무 2~9그루, 새 2~10마리, 정해 둔 나무는 줄 안에 있다', () => {
  assert.equal(checkBoard(board([1, 1, 1])), null);
  assert.equal(checkBoard(board([1, 0, 1], 2)), null);
  assert.equal(checkBoard(board([2])), 'size');
  assert.equal(checkBoard(board(Array(10).fill(1))), 'size');
  assert.equal(checkBoard(board([1, 0, 0])), 'total');
  assert.equal(checkBoard(board([5, 6])), 'total');
  assert.equal(checkBoard(board([1, -1, 2])), 'birds');
  assert.equal(checkBoard(board([1, 1, 1], 3)), 'target');
  assert.equal(checkBoard({ n: 3, birds: [1, 1], target: null }), 'birds');
  assert.equal(MAX_TREES, 9);
  assert.equal(MAX_BIRDS, 10);
  assert.equal(sumOf([1, 1, 1, 1]), 10);
  assert.equal(sumOf([0, 2, 0, 1]), 8);
  assert.equal(forcedTree([1, 1, 1]), 1);
  assert.equal(forcedTree([1, 1, 1, 1]), -1);
});

test('걸음: 첫째 새는 반대쪽으로 같은 거리를 날 새가 있는 나무로만, 둘째 새는 같은 거리를 반대쪽으로, 막 날아간 새는 다시 날 수 없다', () => {
  const start = board([1, 1, 1, 1]);
  // 1번 나무의 새: 2번, 3번, 4번 나무로 갈 수 있다(4번까지 3칸이면 4번 나무의 새가 1번으로 3칸)
  assert.deepEqual(targetsOf(4, start.birds, 0), [1, 2, 3]);
  // 1번에서 3번(2칸 오른쪽) 뒤에 2칸 왼쪽으로 날 수 있는 새: 3번 나무(막 날아온 새 말고 원래 새), 4번 나무
  assert.deepEqual(partnersOf(4, start.birds, [0, 2]), [2, 3]);
  // 한 마리만 있던 나무에 막 날아든 새는 고를 수 없다: 1번 → 2번(1칸) 뒤에 1칸 왼쪽: 2번(원래 새), 3번, 4번
  assert.deepEqual(partnersOf(4, start.birds, [0, 1]), [1, 2, 3]);
  const half = replay(start, [[0, 2]]);
  assert.equal(half.ok, true);
  assert.deepEqual(half.pending, [0, 2]);
  assert.equal(half.moves, 0);
  const done = replay(start, [[0, 2], [3, 1]]);
  assert.deepEqual(done, { ok: true, birds: [0, 2, 2, 0], pending: null, moves: 1 });
  // 둘째 새가 같은 쪽으로 날거나 거리가 다르면 안 된다
  assert.equal(replay(start, [[0, 2], [1, 3]]).ok, false);
  assert.equal(replay(start, [[0, 2], [3, 2]]).ok, false);
  // 막 날아간 새를 또 날릴 수 없다: 두 새가 한 나무에서 같은 나무로 왔다 갔다 하는 것도 그 나무에 다른 새가 있어야 한다
  const two = board([1, 0, 0]);
  assert.equal(checkBoard({ ...two, birds: [1, 0, 1] }), null);
  assert.equal(replay(board([1, 0, 1]), [[0, 2], [2, 0]]).ok, true);
  assert.equal(replay(board([0, 1, 0]), [[1, 2], [2, 1]]).ok, false);
  // 줄 밖으로는 못 난다. 새가 없는 나무에서는 못 난다
  assert.equal(replay(start, [[0, 4]]).ok, false);
  assert.equal(replay(board([1, 0, 1]), [[1, 2]]).ok, false);
  // 반대쪽으로 같은 거리를 날 새가 없으면 첫째 걸음도 안 된다: 맨 끝 나무에 새가 다 모여 있으면 아무도 못 난다
  assert.deepEqual(targetsOf(3, [0, 0, 2], 2), []);
  assert.deepEqual(targetsOf(3, [2, 0, 0], 0), []);
  // 3번 나무의 새는 2번 나무로만(2번 나무의 새가 3번으로 1칸). 1번까지 2칸 가면 2칸 오른쪽으로 날 새가 없다
  assert.deepEqual(targetsOf(3, [0, 1, 1], 2), [1]);
});

test('풀이: 나무 6그루, 새 6마리까지의 모든 판(정해 둔 나무가 없는 판과 나무마다 정해 둔 판)에서 되는지, 모일 나무, 가장 적은 수가 다른 방법과 같다', () => {
  let boards = 0;
  for (let n = 2; n <= 6; n++) {
    for (let k = 2; k <= 6; k++) {
      for (const birds of allBoards(n, k)) {
        for (const target of [null, ...Array.from({ length: n }, (_, tree) => tree)]) {
          const item = board(birds, target);
          const found = solve(item);
          const brute = bruteSolve(item);
          const where = `${n}그루 ${birds.join('')}${target === null ? '' : `@${target + 1}`}`;
          assert.equal(found.possible, brute.min !== null, where);
          assert.equal(found.min, brute.min, where);
          // 한 줄로 선 나무에서는 모일 수 있는 나무가 많아야 하나다(합이 정한다)
          assert.ok(brute.trees.length <= 1, where);
          if (found.possible) assert.equal(found.tree, brute.trees[0], where);
          boards += 1;
        }
      }
    }
  }
  assert.ok(boards > 2000);
});

test('바뀌지 않는 것: 번호의 합은 옮겨도 그대로이고, 안 되는 판은 모두 합으로 가려진다(합이 맞는 판은 늘 모인다)', () => {
  for (let n = 2; n <= 6; n++) {
    for (let k = 2; k <= 6; k++) {
      for (const birds of allBoards(n, k)) {
        const sum = sumOf(birds);
        const item = board(birds);
        // 합이 새의 수로 나누어떨어지는 판만 모인다
        assert.equal(solve(item).possible, sum % k === 0, birds.join(''));
        // 정해 둔 나무 t에는 합이 k × t인 판만 모인다
        for (let tree = 0; tree < n; tree++) assert.equal(solve(board(birds, tree)).possible, sum === k * (tree + 1), `${birds.join('')}@${tree + 1}`);
        // 한 번 옮겨도 합은 그대로다(걸음 하나 뒤에는 달라진다)
        for (let from = 0; from < n; from++) {
          for (const to of targetsOf(n, birds, from)) {
            const half = replay(item, [[from, to]]);
            assert.equal(sumOf(half.birds) - sum, to - from);
            for (const partner of partnersOf(n, birds, [from, to])) {
              const after = replay(item, [[from, to], [partner, partner + from - to]]);
              assert.equal(after.ok, true);
              assert.equal(sumOf(after.birds), sum);
              assert.equal(totalOf(after.birds), k);
            }
          }
        }
      }
    }
  }
});

test('풀이가 내놓는 길은 걸음 규칙대로 가장 적은 수만큼 옮겨 모일 나무에 모인다', () => {
  for (const birds of [[1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 0, 2, 0, 2, 0, 1], [2, 1, 0, 0, 1, 0, 0, 1, 2], [3, 0, 0, 0, 0, 0, 0, 0, 3]]) {
    const item = board(birds);
    const found = solve(item);
    assert.equal(found.possible, true, birds.join(''));
    assert.equal(found.steps.length, 2 * found.min);
    const after = replay(item, found.steps);
    assert.equal(after.ok, true);
    assert.equal(after.moves, found.min);
    assert.equal(gatheredTree(after.birds), found.tree);
    assert.equal(found.min, bruteSolve(item).min, birds.join(''));
  }
  // 이미 모인 판은 0번
  assert.equal(solve(board([0, 3, 0])).min, 0);
  assert.ok(isGathered([0, 3, 0]));
});

test('한 그루에 한 마리 판: 나무 수가 홀수면 가운데 나무에 (n - 1) ÷ 2번 만에 모이고, 짝수면 안 된다(2~9그루)', () => {
  for (let n = 2; n <= 9; n++) {
    const item = board(Array(n).fill(1));
    const found = solve(item);
    const brute = bruteSolve(item);
    assert.equal(found.possible, n % 2 === 1, `${n}그루`);
    assert.equal(found.min, brute.min, `${n}그루`);
    if (n % 2 === 1) {
      assert.equal(found.min, (n - 1) / 2);
      assert.equal(found.tree, (n - 1) / 2);
    } else assert.equal(sumOf(item.birds) % n, n / 2);
  }
});

test('가장 적은 수: 모일 나무에 없는 새의 수에서, 합이 0이 되게 나눌 수 있는 무리의 가장 많은 수를 뺀 것이다(나무 6그루, 새 6마리까지)', () => {
  // 무리: 모일 나무에서 떨어진 거리(왼쪽은 -, 오른쪽은 +)를 더하면 0인 새들. 무리마다 (새 수 - 1)번이면 모인다
  const groups = (away) => {
    const size = away.length;
    const best = new Map([[0, 0]]);
    const sums = (mask) => away.reduce((sum, value, index) => sum + ((mask >> index) & 1 ? value : 0), 0);
    for (let mask = 1; mask < 1 << size; mask++) {
      let top = 0;
      for (let index = 0; index < size; index++) if ((mask >> index) & 1) top = Math.max(top, best.get(mask ^ (1 << index)));
      best.set(mask, top + (sums(mask) === 0 ? 1 : 0));
    }
    return best.get((1 << size) - 1);
  };
  for (let n = 3; n <= 6; n++) {
    for (let k = 2; k <= 6; k++) {
      for (const birds of allBoards(n, k)) {
        const found = solve(board(birds));
        if (!found.possible) continue;
        const away = birds.flatMap((value, tree) => Array(value).fill(tree - found.tree)).filter((value) => value !== 0);
        assert.equal(found.min, away.length === 0 ? 0 : away.length - groups(away), birds.join(''));
      }
    }
  }
});
