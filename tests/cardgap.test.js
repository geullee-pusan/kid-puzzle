// 같은 수 카드 사이에 끼워 넣기의 판과 풀이 점검: 규격, 놓은 줄 따지기, 맞게 놓는 방법의 수, 안 되는 까닭(해와 달, 짝이 갈 자리가 없는 카드).
// 맞게 놓는 방법은 다른 방법(tests/helpers/brute-cardgap.js: 왼쪽 빈자리부터 채우기)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_N, allArrangements, arrangementOk, betweenOf, checkBoard, countCompletions, distanceOf, emptyBoard, emptyByPattern, judge, mixedNumbers, partnerSpots, patternCount, patternOk, sameNumbers, solve, stuckGiven } from '../src/core/cardgap.js';
import { bruteRows, rowOk, sameStripe } from './helpers/brute-cardgap.js';

const NS = Array.from({ length: MAX_N }, (_, at) => at + 1);

test('판의 규격: 쌍 1~10, 규칙 둘, 미리 놓인 카드는 수마다 두 장까지이고 두 장이면 사이가 맞다', () => {
  assert.equal(MAX_N, 10);
  assert.equal(checkBoard(emptyBoard(3)), null);
  assert.equal(checkBoard(emptyBoard(10, 'near')), null);
  assert.notEqual(checkBoard(emptyBoard(11)), null);
  assert.notEqual(checkBoard({ n: 0, rule: 'gap', given: [] }), null);
  assert.notEqual(checkBoard({ n: 3, rule: 'far', given: [0, 0, 0, 0, 0, 0] }), null);
  assert.notEqual(checkBoard({ n: 3, rule: 'gap', given: [0, 0, 0, 0, 0] }), null);
  assert.notEqual(checkBoard({ n: 3, rule: 'gap', given: [4, 0, 0, 0, 0, 0] }), null);
  assert.notEqual(checkBoard({ n: 3, rule: 'gap', given: [1, 1, 0, 0, 0, 0] }), null);
  assert.equal(checkBoard({ n: 3, rule: 'gap', given: [1, 0, 1, 0, 0, 0] }), null);
  assert.equal(checkBoard({ n: 3, rule: 'near', given: [1, 1, 0, 0, 0, 0] }), null);
  assert.notEqual(checkBoard(null), null);
  // 거리: 사이의 카드 수보다 하나 많다
  for (const k of NS) {
    assert.equal(distanceOf('gap', k), k + 1);
    assert.equal(betweenOf('gap', k), k);
    assert.equal(betweenOf('near', k), k - 1);
  }
});

test('놓은 줄 따지기: 쌍마다 사이의 자리 수, 맞지 않는 쌍', () => {
  assert.equal(arrangementOk('gap', [3, 1, 2, 1, 3, 2]), true);
  assert.equal(arrangementOk('gap', [4, 1, 3, 1, 2, 4, 3, 2]), true);
  assert.equal(arrangementOk('gap', [3, 1, 2, 1, 3, 0]), false);
  const result = judge('gap', [1, 2, 1, 3, 2, 3]);
  assert.equal(result.full, true);
  assert.deepEqual(result.wrong, [{ k: 3, between: 1 }]);
  assert.deepEqual(judge('gap', [1, 1, 0, 0]).wrong, [{ k: 1, between: 0 }]);
  assert.equal(arrangementOk('near', [1, 1]), true);
  for (const row of [[3, 1, 2, 1, 3, 2], [1, 2, 1, 3, 2, 3], [2, 3, 1, 2, 1, 3]]) assert.equal(arrangementOk('gap', row), rowOk('gap', row));
});

test('맞게 놓는 방법의 수는 왼쪽부터 채우는 다른 방법으로 센 수와 같다(두 규칙, 1~10쌍). 세 쌍 2가지, 네 쌍 2가지, 일곱 쌍 52가지, 여덟 쌍 300가지', () => {
  const counts = { gap: [], near: [] };
  for (const rule of ['gap', 'near']) {
    for (const n of NS) {
      const mine = countCompletions(emptyBoard(n, rule)).count;
      const rows = bruteRows(emptyBoard(n, rule));
      assert.equal(mine, rows.length, `${rule} ${n}쌍`);
      counts[rule].push(mine);
      for (const row of rows) assert.ok(rowOk(rule, row));
      // 거꾸로 놓은 줄도 맞는 줄이다(그래서 한 쌍이 아니면 늘 짝수 개)
      for (const row of rows.slice(0, 20)) assert.ok(rowOk(rule, row.slice().reverse()));
      if (n <= 8) assert.equal(allArrangements(n, rule).length, mine);
      const result = solve(emptyBoard(n, rule));
      assert.equal(result.possible, mine > 0);
      if (result.possible) assert.ok(rowOk(rule, result.seats));
    }
  }
  assert.deepEqual(counts.gap, [0, 0, 2, 2, 0, 0, 52, 300, 0, 0]);
  assert.deepEqual(counts.near, [1, 0, 0, 6, 10, 0, 0, 504, 2656, 0]);
});

test('되는 쌍의 수: 사이에 그 수만큼이면 4로 나눈 나머지가 0이나 3, 하나 적게면 0이나 1. 무늬로 센 것과 같다', () => {
  for (const n of NS) {
    assert.equal(bruteRows(emptyBoard(n, 'gap'), 1).length > 0, n % 4 === 0 || n % 4 === 3, `gap ${n}`);
    assert.equal(bruteRows(emptyBoard(n, 'near'), 1).length > 0, n % 4 === 0 || n % 4 === 1, `near ${n}`);
    assert.equal(patternOk(n, 'gap'), n % 4 === 0 || n % 4 === 3);
    assert.equal(patternOk(n, 'near'), n % 4 === 0 || n % 4 === 1);
    // 안 되는 쌍의 수는 풀이의 까닭이 무늬다
    for (const rule of ['gap', 'near']) if (!patternOk(n, rule)) assert.equal(solve(emptyBoard(n, rule)).reason, 'pattern');
  }
});

test('해와 달: 맞게 놓은 줄에서 같은 무늬 두 자리를 차지하는 쌍은 늘 같다(사이에 그 수만큼이면 1, 3, 5, …). 해 자리는 쌍의 수만큼이다', () => {
  for (const rule of ['gap', 'near']) {
    for (const n of [1, 3, 4, 5, 7, 8]) {
      for (const row of bruteRows(emptyBoard(n, rule))) {
        for (let k = 1; k <= n; k++) assert.equal(sameStripe(row, k), sameNumbers(n, rule).includes(k), `${rule} ${row.join('')} ${k}`);
      }
    }
  }
  assert.deepEqual(sameNumbers(5, 'gap'), [1, 3, 5]);
  assert.deepEqual(mixedNumbers(5, 'gap'), [2, 4]);
  assert.deepEqual(sameNumbers(5, 'near'), [2, 4]);
  // 해 하나 달 하나를 차지하는 쌍을 빼면 남는 해 자리는 같은 무늬를 차지하는 쌍의 수와 같다
  for (const n of NS) for (const rule of ['gap', 'near']) {
    const counts = patternCount(n, rule);
    assert.equal(counts.sun, n);
    assert.equal(counts.left, counts.same.length);
  }
  assert.deepEqual(patternCount(5, 'gap').left, 3);
  assert.deepEqual(emptyByPattern([0, 0, 2, 4, 0, 2, 0, 0, 4, 0]), { sun: 3, moon: 3 });
});

test('짝이 갈 자리와 짝이 갈 자리가 없는 카드: 가장 큰 수를 가운데 두면 짝이 갈 자리가 판 밖이다', () => {
  assert.deepEqual(partnerSpots('gap', [0, 0, 0, 3, 0, 0, 0, 0], 3, 3), [7]);
  assert.deepEqual(partnerSpots('gap', [0, 0, 0, 4, 0, 0, 0, 0], 4, 3), []);
  assert.deepEqual(partnerSpots('gap', [1, 0, 0, 0], 1, 0), [2]);
  assert.deepEqual(partnerSpots('gap', [1, 0, 2, 0], 1, 0), []);
  for (const n of [3, 4, 7, 8]) {
    for (const seat of [n - 1, n]) {
      const given = new Array(2 * n).fill(0);
      given[seat] = n;
      const board = { n, rule: 'gap', given };
      assert.deepEqual(stuckGiven(board), { k: n, seat });
      assert.equal(bruteRows(board).length, 0);
      assert.deepEqual(solve(board).stuck, { k: n, seat });
      assert.equal(solve(board).reason, 'stuck');
    }
  }
});

test('미리 놓인 카드가 있는 판도 다른 방법으로 센 수와 같다(일곱 쌍, 여덟 쌍의 줄에서 몇 자리를 미리 놓은 판)', () => {
  const rows = allArrangements(8, 'gap');
  for (let at = 0; at < 40; at++) {
    const row = rows[(at * 37) % rows.length];
    const given = row.map((value, seat) => ((seat * 7 + at) % 5 === 0 ? value : 0));
    const board = { n: 8, rule: 'gap', given };
    assert.equal(checkBoard(board), null);
    assert.equal(countCompletions(board).count, bruteRows(board).length);
  }
  assert.equal(countCompletions(emptyBoard(8), { limit: 2 }).count, 2);
});
