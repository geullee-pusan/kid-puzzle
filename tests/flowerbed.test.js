// 짝수 화단의 판과 풀이를 점검한다: 규격, 꽃 심기, 줄마다 세기, 될 수 있는 꽃의 수(모든 경우를 해 보는 다른 방법과 견준다), 안 되는 까닭.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_SIDE, MIN_SIDE, allEven, bedOfRows, capsOf, checkBoard, freeCount, freeLines, lineCounts, reachable, reasonFor, replay, solve, visibleReason } from '../src/core/flowerbed.js';
import { bruteCheck, bruteCounts } from './helpers/brute-flowerbed.js';

const bed = (w, h, stones = [], goal = null) => ({ w, h, stones, goal });

/** 돌을 k개까지 놓는 모든 경우 */
function stoneSets(n, most) {
  const out = [[]];
  const grow = (start, chosen) => {
    for (let cell = start; cell < n; cell++) {
      const next = [...chosen, cell];
      out.push(next);
      if (next.length < most) grow(cell + 1, next);
    }
  };
  grow(0, []);
  return out;
}

test('판의 규격: 가로와 세로 3~6칸, 돌은 작은 칸 번호부터 한 번씩, 꽃의 수는 0부터 빈칸 수까지(또는 null)', () => {
  assert.equal(MIN_SIDE, 3);
  assert.equal(MAX_SIDE, 6);
  assert.equal(checkBoard(bed(3, 3, [], 4)), null);
  assert.equal(checkBoard(bed(6, 6, [0, 35], 34)), null);
  assert.equal(checkBoard(bed(4, 5, [], null)), null);
  assert.equal(checkBoard(bed(2, 3, [], 2)), 'size');
  assert.equal(checkBoard(bed(7, 3, [], 2)), 'size');
  assert.equal(checkBoard(bed(3, 3, [4, 4], 2)), 'stones');
  assert.equal(checkBoard(bed(3, 3, [5, 4], 2)), 'stones');
  assert.equal(checkBoard(bed(3, 3, [9], 2)), 'stones');
  assert.equal(checkBoard(bed(3, 3, [0], 9)), 'goal');
  assert.equal(checkBoard(bed(3, 3, [], -1)), 'goal');
  assert.equal(checkBoard(bed(3, 3, [], 1.5)), 'goal');
  assert.equal(checkBoard(null), 'no-board');
  assert.equal(freeCount(bed(4, 4, [1, 2])), 14);
});

test('꽃 심기: 같은 칸을 두 번 누르면 뽑힌다. 돌이 놓인 칸과 판 밖의 칸은 누를 수 없다. 줄마다 센다', () => {
  const board = bed(3, 3, [4], 4);
  assert.deepEqual(replay(board, [0, 2, 0, 6]), { ok: true, flowers: [2, 6] });
  assert.equal(replay(board, [4]).ok, false);
  assert.equal(replay(board, [9]).ok, false);
  assert.equal(replay(board, 'x').ok, false);
  assert.deepEqual(lineCounts(3, 3, [0, 1, 3, 4]), { rows: [2, 2, 0], cols: [2, 2, 0] });
  assert.equal(allEven(3, 3, [0, 1, 3, 4]), true);
  assert.equal(allEven(3, 3, [0, 1, 3]), false);
  assert.equal(allEven(3, 3, []), true);
  assert.deepEqual(freeLines(bed(4, 3, [0, 5])), { rows: [3, 3, 4], cols: [2, 2, 3, 3] });
  assert.deepEqual(capsOf(bed(4, 3, [0, 5])), { rows: [2, 2, 4], cols: [2, 2, 2, 2], rowSum: 8, colSum: 8 });
  assert.deepEqual(bedOfRows(['*#.', '...', '..*']), { board: { w: 3, h: 3, stones: [1], goal: 2 }, flowers: [0, 8] });
});

test('돌이 없는 화단 3×3~5×4: 될 수 있는 꽃의 수가 모든 경우를 해 본 것과 같고, 수마다 적어 둔 심는 법이 규칙에 맞는다', () => {
  for (let h = 3; h <= 5; h++) {
    for (let w = 3; w <= 5; w++) {
      if (w * h > 20) continue;
      const board = bed(w, h);
      const { counts, ways } = reachable(board);
      assert.deepEqual(counts, bruteCounts(w, h), `${w}×${h}`);
      counts.forEach((ok, n) => {
        if (!ok) return assert.equal(ways[n], null);
        assert.equal(ways[n].length, n);
        assert.ok(bruteCheck(w, h, [], ways[n]), `${w}×${h} ${n}송이`);
      });
    }
  }
});

test('풀이 프로그램이 알려 준 것: 돌이 없는 화단은 0부터 줄마다의 가장 많은 수의 합까지 짝수 송이가 되고, 2송이와(두 변이 모두 짝수 칸이면) 칸 수보다 2 적은 수만 빠진다', () => {
  for (let h = MIN_SIDE; h <= MAX_SIDE; h++) {
    for (let w = MIN_SIDE; w <= MAX_SIDE; w++) {
      const board = bed(w, h);
      const caps = capsOf(board);
      const most = Math.min(caps.rowSum, caps.colSum);
      const expected = [];
      for (let n = 0; n <= most; n += 2) if (n !== 2 && !(w % 2 === 0 && h % 2 === 0 && n === w * h - 2)) expected.push(n);
      const { counts, ways } = reachable(board);
      assert.deepEqual(counts.flatMap((ok, n) => (ok ? [n] : [])), expected, `${w}×${h}`);
      // 큰 화단도 적어 둔 심는 법은 실제로 규칙에 맞는다
      for (const n of expected) assert.ok(bruteCheck(w, h, [], ways[n]) && ways[n].length === n, `${w}×${h} ${n}송이`);
      // 모든 경우를 해 보아야 아는 수는 없다
      for (let n = 0; n <= w * h; n++) if (!counts[n]) assert.ok(visibleReason(reasonFor(board, n)), `${w}×${h} ${n}송이`);
    }
  }
  // 3×3은 6송이, 3×4는 8송이, 4×4는 16송이까지. 4×4의 14송이와 6×6의 34송이는 안 된다
  assert.equal(reachable(bed(3, 3)).counts.lastIndexOf(true), 6);
  assert.equal(reachable(bed(3, 4)).counts.lastIndexOf(true), 8);
  assert.equal(reachable(bed(4, 4)).counts[16], true);
  assert.equal(reasonFor(bed(4, 4), 14), 'empties');
  assert.equal(reasonFor(bed(6, 6), 34), 'empties');
  assert.equal(reasonFor(bed(3, 3), 8), 'rows');
  assert.equal(reasonFor(bed(4, 3), 10), 'cols');
});

test('돌이 있는 화단(3×3의 모든 돌, 4×4의 돌 두 개까지): 모든 경우를 해 본 것과 같다. 까닭은 그 까닭의 조건에 맞고, 모든 경우를 해 보아야 아는 판도 있다', () => {
  let tried = 0;
  for (const [w, h, most] of [[3, 3, 9], [4, 4, 2]]) {
    for (const stones of stoneSets(w * h, most)) {
      const board = bed(w, h, stones);
      const { counts, ways } = reachable(board);
      assert.deepEqual(counts, bruteCounts(w, h, stones), `${w}×${h} 돌 ${stones}`);
      const free = freeLines(board);
      const caps = capsOf(board);
      for (let n = 0; n <= freeCount(board); n++) {
        const reason = reasonFor(board, n);
        if (counts[n]) {
          assert.equal(reason, null);
          assert.ok(bruteCheck(w, h, stones, ways[n]) && ways[n].length === n);
          continue;
        }
        // 까닭은 차례대로 본 첫 것이다
        if (reason === 'odd') assert.equal(n % 2, 1);
        else if (reason === 'two') assert.equal(n, 2);
        else if (reason === 'rows') assert.ok(n > caps.rowSum);
        else if (reason === 'cols') assert.ok(n > caps.colSum && n <= caps.rowSum);
        else if (reason === 'empties') {
          assert.ok([...free.rows, ...free.cols].every((k) => k % 2 === 0));
          assert.equal(freeCount(board) - n, 2);
        } else {
          assert.equal(reason, 'tried');
          assert.ok(n % 2 === 0 && n !== 2 && n <= Math.min(caps.rowSum, caps.colSum));
          tried += 1;
        }
      }
    }
  }
  // 4×4 화단에 구석 돌 하나, 14송이: 줄마다 많아야 2, 4, 4, 4송이라 합은 14인데도 안 된다
  assert.equal(reasonFor(bed(4, 4, [0]), 14), 'tried');
  assert.equal(visibleReason('tried'), false);
  assert.ok(tried > 0);
});

test('풀이: 꽃의 수가 있는 판은 되는지와 한 가지 심는 법이나 까닭을, "몇 송이까지" 판은 되는 수와 안 되는 수의 까닭을 낸다', () => {
  const yes = solve(bed(4, 4, [5], 10));
  assert.equal(yes.possible, true);
  assert.ok(bruteCheck(4, 4, [5], yes.cells) && yes.cells.length === 10);
  assert.deepEqual(solve(bed(3, 3, [], 5)), { possible: false, cells: [], reason: 'odd', caps: capsOf(bed(3, 3)) });
  assert.equal(solve(bed(3, 3, [], 2)).reason, 'two');
  const range = solve(bed(4, 4));
  assert.equal(range.possible, null);
  assert.deepEqual(range.yes, [0, 4, 6, 8, 10, 12, 16]);
  assert.deepEqual(
    range.no.map((item) => [item.n, item.reason]),
    [[1, 'odd'], [2, 'two'], [3, 'odd'], [5, 'odd'], [7, 'odd'], [9, 'odd'], [11, 'odd'], [13, 'odd'], [14, 'empties'], [15, 'odd']],
  );
});
