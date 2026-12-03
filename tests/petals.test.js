// 꽃잎 뜯기 풀이 프로그램 점검: 줄의 값으로 구한 승패를 끝까지 두어 보는 탐색과 견주고, 뜯는 규칙(붙어 있는 두 장, 빈 자리 건너기 안 됨)과
// 선생님의 수, 기록에서 읽는 것들을 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LIMITS,
  besideOf,
  checkBoard,
  lengthsOf,
  lostStreak,
  moveOk,
  movesOf,
  pickMove,
  replay,
  ringValue,
  rowValue,
  rowsOf,
  seatOutcome,
  slipsOf,
  solve,
  startPresent,
  teacherMove,
  twinRows,
  valueOf,
  whyOpen,
  winningMoves,
} from '../src/core/petals.js';
import { createRng } from '../src/core/rng.js';
import { bruteFirstWins, bruteRuns, bruteTable } from './helpers/brute-petals.js';

const ring = (n, gone = [], first = null) => ({ shape: 'ring', n, gone, first });
const line = (n, gone = [], first = null) => ({ shape: 'line', n, gone, first });
const presentOf = (n, mask) => Array.from({ length: n }, (_, at) => at).filter((at) => (mask >> at) & 1);

test('줄 하나의 값은 알려진 수열과 같고, 고리의 값은 꽃잎 3장부터 늘 0이다', () => {
  assert.deepEqual(Array.from({ length: 24 }, (_, k) => rowValue(k)), [0, 1, 2, 3, 1, 4, 3, 2, 1, 4, 2, 6, 4, 1, 2, 7, 1, 4, 3, 2, 1, 4, 6, 7]);
  for (let n = 3; n <= 30; n++) assert.equal(ringValue(n), 0, n);
  // 줄은 꽃잎이 한 장이라도 있으면 값이 0이 아니다(먼저 뜯는 쪽이 이긴다)
  for (let k = 1; k <= 40; k++) assert.notEqual(rowValue(k), 0, k);
});

test('풀이 프로그램의 승패는 끝까지 두어 보는 탐색과 모든 모습에서 같다(꽃 3~12자리, 줄기 2~9자리)', () => {
  for (const [shape, from, to] of [['ring', 3, 12], ['line', LIMITS.line.min, LIMITS.line.max]]) {
    for (let n = from; n <= to; n++) {
      const table = bruteTable(shape, n);
      const board = { shape, n, gone: [], first: null };
      for (let mask = 1; mask < 1 << n; mask++) {
        const present = presentOf(n, mask);
        assert.equal(valueOf(board, present) !== 0, table[mask] === 1, `${shape} ${n} ${present}`);
        // 줄 나누기도 이웃을 따라가며 센 덩이와 같다
        assert.deepEqual([...lengthsOf(board, present)].sort((a, b) => a - b), bruteRuns(board, present));
      }
    }
  }
});

test('한 장도 뜯기지 않은 꽃(3~16장)은 나중에 뜯는 쪽이, 줄기(2~9장)는 먼저 뜯는 쪽이 이기고 한가운데를 뜯는 수가 이기는 수다', () => {
  for (let n = LIMITS.ring.min; n <= LIMITS.ring.max; n++) {
    const board = ring(n);
    assert.equal(bruteFirstWins(board), false, n);
    assert.equal(solve(board).winner, 'second');
    assert.deepEqual(solve(board).wins, []);
    // 어떤 첫 수에도 남은 줄의 한가운데를 뜯어 똑같은 두 줄을 만들 수 있다
    for (const take of movesOf(board, startPresent(board))) {
      const present = startPresent(board).filter((at) => !take.includes(at));
      const [row] = rowsOf(board, present).rows;
      const k = row.length;
      const middle = k % 2 === 1 ? [row[(k - 1) / 2]] : [row[k / 2 - 1], row[k / 2]];
      const after = present.filter((at) => !middle.includes(at));
      assert.ok(after.length === 0 || twinRows(board, after), `${n} ${take}`);
      assert.equal(bruteFirstWins(board, after), false);
    }
  }
  for (let n = 1; n <= LIMITS.line.max; n++) {
    const board = line(n);
    assert.equal(bruteFirstWins(board), true, n);
    const middle = n % 2 === 1 ? [(n - 1) / 2] : [n / 2 - 1, n / 2];
    assert.ok(winningMoves(board, startPresent(board)).some((take) => take.join() === middle.join()), n);
  }
});

test('똑같은 두 줄은 늘 차례가 온 쪽이 지고, 길이가 다른 두 줄 가운데에도 그런 것이 있다(1과 4, 3과 6, 2와 7)', () => {
  for (let k = 1; k <= 7; k++) assert.equal(bruteFirstWins(line(2 * k + 1, [k])), false, k);
  for (const [a, b] of [[1, 4], [3, 6], [2, 7]]) {
    const board = line(a + b + 1, [a]);
    assert.equal(bruteFirstWins(board), false);
    assert.equal(solve(board).winner, 'second');
  }
  for (const [a, b] of [[2, 3], [3, 5], [1, 3], [2, 4]]) assert.equal(bruteFirstWins(line(a + b + 1, [a])), true);
});

test('뜯는 규칙: 한 장, 붙어 있는 두 장. 빈 자리를 건넌 두 장은 안 되고, 꽃은 맨 끝과 0번이 붙어 있다', () => {
  const board = ring(6);
  const all = startPresent(board);
  assert.ok(besideOf(board, 5, 0));
  assert.ok(!besideOf(line(6), 5, 0));
  assert.ok(moveOk(board, all, [5, 0]));
  assert.ok(moveOk(board, all, [2]));
  assert.ok(!moveOk(board, all, [1, 3]));
  assert.ok(!moveOk(board, all, [1, 2, 3]));
  // 0번을 뜯으면 5번과 1번은 붙어 있지 않다. 뜯긴 자리는 다시 뜯을 수 없다
  const now = replay(board, [[0]], 'kid');
  assert.ok(now.ok);
  assert.ok(!moveOk(board, now.present, [5, 0]));
  assert.ok(!moveOk(board, now.present, [0]));
  assert.ok(!replay(board, [[0], [5, 1]], 'kid').ok);
  // 2번을 뜯은 뒤 1번과 3번은 붙어 있지 않다
  assert.ok(!replay(board, [[2], [1, 3]], 'kid').ok);
  // 수의 차례와 끝
  const game = replay(ring(3), [[0], [1, 2]], 'teacher');
  assert.ok(game.ok && game.over);
  assert.equal(game.winner, 'kid');
  assert.deepEqual(game.placed.map((move) => move.by), ['teacher', 'kid']);
  assert.deepEqual(replay(ring(6), [[0, 5]], 'kid').placed[0].take, [5, 0]);
  // 할 수 있는 수의 수: 꽃 n자리는 한 장 n가지와 두 장 n가지, 줄기는 n가지와 n − 1가지
  assert.equal(movesOf(ring(7), startPresent(ring(7))).length, 14);
  assert.equal(movesOf(line(7), startPresent(line(7))).length, 13);
});

test('판의 규격: 꼴, 자리 수, 빈 자리, 꽃잎이 한 장은 있어야 한다', () => {
  assert.equal(checkBoard(ring(8)), null);
  assert.equal(checkBoard(ring(2)), 'size');
  assert.equal(checkBoard(ring(17)), 'size');
  assert.equal(checkBoard(line(10)), 'size');
  assert.equal(checkBoard({ shape: 'star', n: 5, gone: [], first: null }), 'shape');
  assert.equal(checkBoard(ring(5, [3, 1])), 'gone');
  assert.equal(checkBoard(ring(3, [0, 1, 2])), 'empty');
  assert.equal(checkBoard(ring(5, [], 'parent')), 'first');
  assert.deepEqual(rowsOf(ring(8, [0, 4]), startPresent(ring(8, [0, 4]))).rows, [[1, 2, 3], [5, 6, 7]]);
  // 빈 자리가 0번이 아니면 줄은 0번을 건너 이어진다
  assert.deepEqual(rowsOf(ring(8, [3]), startPresent(ring(8, [3]))).rows, [[4, 5, 6, 7, 0, 1, 2]]);
  assert.equal(rowsOf(ring(8), startPresent(ring(8))).closed, true);
});

test('선생님: 잘 두는 선생님은 이길 수 있으면 늘 이기는 수를 두고, 쉬운 선생님은 꽃잎이 넉 장 이하일 때만 그렇다. 같은 판이면 같은 수다', () => {
  const board = line(9, [], 'teacher');
  const take = teacherMove(board, [], { level: 4, seed: 3, first: 'teacher' });
  assert.equal(bruteFirstWins(board, startPresent(board).filter((at) => !take.includes(at))), false);
  assert.deepEqual(teacherMove(board, [], { level: 4, seed: 3, first: 'teacher' }), take);
  assert.equal(teacherMove(board, [], { first: 'kid' }), null);
  // 여러 모습에서: 잘 두는 선생님이 둔 뒤에는 늘 지는 모습이 남는다(이길 수 있었을 때)
  for (let n = 3; n <= 9; n++) {
    const table = bruteTable('ring', n);
    const b = ring(n);
    for (let mask = 1; mask < 1 << n; mask++) {
      if (!table[mask]) continue;
      const present = presentOf(n, mask);
      const pick = pickMove(b, present, createRng(mask));
      let after = mask;
      for (const at of pick) after &= ~(1 << at);
      assert.equal(table[after], 0, `${n} ${present}`);
      if (present.length <= 4) {
        const easy = pickMove(b, present, createRng(mask), { simple: true });
        let left = mask;
        for (const at of easy) left &= ~(1 << at);
        assert.equal(table[left], 0);
      }
    }
  }
  // 쉬운 선생님은 꽃잎이 많으면 지는 수도 둔다(여러 시드 가운데 하나는)
  const big = ring(10, [0]);
  const kinds = new Set();
  for (let s = 1; s <= 40; s++) {
    const pick = pickMove(big, startPresent(big), createRng(s), { simple: true });
    kinds.add(valueOf(big, startPresent(big).filter((at) => !pick.includes(at))) === 0);
  }
  assert.deepEqual([...kinds].sort(), [false, true]);
});

test('아이의 자리, 놓친 수, "왜 그럴까?"가 열리는 때, 연달아 진 판', () => {
  assert.equal(seatOutcome({ winner: 'second' }, 'teacher'), 'win');
  assert.equal(seatOutcome({ winner: 'second' }, 'kid'), 'lose');
  assert.equal(seatOutcome({ winner: 'first' }, 'kid'), 'win');
  assert.equal(seatOutcome(null, 'kid'), null);
  // 줄기 5장: 아이가 먼저 끝 한 장을 뜯으면(넉 장 줄, 지는 모습이 아니다) 놓친 수다. 한가운데는 놓치지 않은 수다
  assert.deepEqual(slipsOf(line(5), [[0]], 'kid'), [1]);
  assert.deepEqual(slipsOf(line(5), [[2]], 'kid'), []);
  let id = 0;
  const round = (more) => ({ kind: 'round', format: 'petals', outcome: 'solved', id: `r${(id += 1)}`, mode: 'flower', winner: 'kid', ...more });
  assert.equal(whyOpen([round({})]), false);
  assert.equal(whyOpen([round({ mode: 'copy' })]), true);
  assert.equal(whyOpen([round({ mode: 'copy', side: true })]), false);
  assert.equal(lostStreak([round({ winner: 'kid' }), round({ winner: 'teacher' }), round({ winner: 'teacher' })]), 2);
});
