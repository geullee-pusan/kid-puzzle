// 숫자 덩굴: 판의 규칙과 풀이 프로그램. 풀이 프로그램은 다른 방법(tests/helpers/brute-vine.js, 적어 두지 않고 모든 갈래를 끝까지 두어 보기)과 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PLAY_BUDGET,
  STONE,
  canGrow,
  centerOf,
  checkBoard,
  finishedCount,
  halfTurnOf,
  lostStreak,
  mirrorOf,
  moveValues,
  movesOf,
  plainBoard,
  replay,
  seatValues,
  slipsOf,
  solve,
  teacherMove,
  valueAt,
  whyOpen,
  winnerOf,
} from '../src/core/vine.js';
import { bruteFirstMoves, bruteValue } from './helpers/brute-vine.js';

/** 칸 n개에서 k개를 고르는 모든 방법 */
function combos(list, k, from = 0, now = [], out = []) {
  if (now.length === k) {
    out.push(now.slice());
    return out;
  }
  for (let at = from; at < list.length; at++) {
    now.push(list[at]);
    combos(list, k, at + 1, now, out);
    now.pop();
  }
  return out;
}

/** 두 구석을 뺀 칸에 돌을 0~most개 놓은 판들 */
function boardsOf(w, h, most, rule) {
  const inner = Array.from({ length: w * h }, (_, cell) => cell).filter((cell) => cell !== 0 && cell !== w * h - 1);
  const out = [];
  for (let k = 0; k <= most; k++) for (const stones of combos(inner, k)) out.push(plainBoard(w, h, { rule, stones }));
  return out;
}

test('규칙: 내 수의 위아래나 옆 빈칸에, 그 옆의 가장 큰 내 수보다 1 큰 수가 적힌다. 대각선은 옆이 아니다', () => {
  const board = plainBoard(3, 3);
  // 아이 0(1) → 1에 2, 선생님 8(1) → 7에 2, 아이 → 4는 1(2)의 옆이라 3
  const now = replay(board, 'kid', [1, 7, 4]);
  assert.equal(now.ok, true);
  assert.deepEqual(
    now.grown.map((item) => [item.cell, item.value, item.by, item.from]),
    [
      [1, 2, 'kid', 0],
      [7, 2, 'teacher', 8],
      [4, 3, 'kid', 1],
    ],
  );
  // 4는 0의 대각선이라 처음에는 적을 수 없다
  assert.equal(canGrow(board, 'kid', [], 4), false);
  assert.deepEqual(movesOf(board, 'kid', []), [1, 3]);
  // 수가 있는 칸, 돌, 남의 수 옆에는 적을 수 없다
  assert.equal(replay(board, 'kid', [1, 7, 1]).ok, false);
  assert.equal(replay(plainBoard(3, 3, { stones: [1] }), 'kid', [1]).ok, false);
  assert.equal(replay(board, 'kid', [5]).ok, false);
  // 옆에 내 수가 둘이면 큰 수보다 1 크다: 0(1), 1(2), 4(3), 3은 0(1)과 4(3)의 옆이라 4
  assert.equal(replay(board, 'kid', [1, 7, 4, 5, 3]).grown.at(-1).value, 4);
  assert.equal(replay(board, 'kid', []).cells[0], 1);
  assert.equal(replay(board, 'kid', []).cells[8], -1);
  assert.equal(replay(plainBoard(3, 3, { stones: [4] }), 'kid', []).cells[4], STONE);
});

test('쉬는 차례와 끝: 적을 칸이 없는 사람은 쉬고, 둘 다 못 적으면 끝난다. 가장 큰 수가 큰 쪽이 이기고 같으면 비긴다', () => {
  // 선생님의 구석 옆이 모두 돌이라 선생님은 처음부터 적을 칸이 없다
  const board = plainBoard(3, 3, { stones: [5, 7] });
  const start = replay(board, 'teacher', []);
  assert.equal(start.mover, 'kid');
  assert.equal(start.skipped, 'teacher');
  const after = replay(board, 'kid', [1]);
  assert.equal(after.mover, 'kid');
  assert.equal(after.skipped, 'teacher');
  // 0 → 3 → 4 → 1 → 2로 길게 뻗으면 1은 0(1)과 4(3)의 옆이라 4, 2는 5다
  const end = replay(board, 'kid', [3, 4, 1, 2, 6]);
  assert.equal(end.ok, true);
  assert.equal(end.over, true);
  assert.equal(end.mover, null);
  assert.equal(end.kidMax, 5);
  assert.equal(end.teacherMax, 1);
  assert.equal(winnerOf(end), 'kid');
  assert.equal(winnerOf({ kidMax: 3, teacherMax: 3 }), 'tie');
  assert.equal(winnerOf({ kidMax: 2, teacherMax: 3 }), 'teacher');
  // 끝난 뒤에는 더 적을 수 없다
  assert.equal(replay(board, 'kid', [3, 4, 1, 2, 6, 5]).ok, false);
  assert.deepEqual(movesOf(board, 'kid', [3, 4, 1, 2, 6]), []);
});

test('두 번씩 두기: 처음 사람은 한 칸, 그다음부터는 한 사람이 두 칸씩 이어서 적는다. 한 칸만 적을 수 있으면 한 칸만 적는다', () => {
  const board = plainBoard(4, 3, { rule: 'two' });
  const movers = [];
  const trail = [1, 10, 6, 2, 5];
  for (let at = 0; at <= trail.length; at++) movers.push(replay(board, 'kid', trail.slice(0, at)).mover);
  assert.deepEqual(movers, ['kid', 'teacher', 'teacher', 'kid', 'kid', 'teacher']);
  assert.equal(replay(board, 'kid', [1]).left, 2);
  assert.equal(replay(board, 'kid', [1, 10]).left, 1);
  // 2×2 판: 아이가 첫 칸을 적고, 선생님은 남은 한 칸만 적을 수 있다. 그 뒤로 둘 다 적을 칸이 없다
  const tiny = plainBoard(2, 2, { rule: 'two' });
  const end = replay(tiny, 'kid', [1, 2]);
  assert.equal(end.over, true);
  assert.equal(winnerOf(end), 'tie');
});

test('판의 규격: 크기 2~6칸, 규칙 둘, 돌은 판 안의 작은 것부터, 덩굴은 1에서 규칙대로 자란 모습', () => {
  assert.equal(checkBoard(plainBoard(3, 3)), null);
  assert.equal(checkBoard(plainBoard(6, 6, { rule: 'two', stones: [7, 14] })), null);
  assert.equal(checkBoard(plainBoard(1, 3)), 'size');
  assert.equal(checkBoard(plainBoard(7, 3)), 'size');
  assert.equal(checkBoard({ ...plainBoard(3, 3), rule: 'three' }), 'rule');
  assert.equal(checkBoard({ ...plainBoard(3, 3), stones: [4, 2] }), 'stones');
  assert.equal(checkBoard({ ...plainBoard(3, 3), stones: [0] }), 'kid');
  assert.equal(checkBoard({ ...plainBoard(3, 3), kid: [[0, 1], [4, 2]] }), 'vine');
  assert.equal(checkBoard({ ...plainBoard(3, 3), kid: [[0, 1], [1, 2], [4, 3]] }), null);
  assert.equal(checkBoard({ ...plainBoard(3, 3), teacher: [[8, 2]] }), 'vine');
  assert.equal(checkBoard(null), 'board');
});

test('풀이 프로그램은 다른 방법과 같다: 칸 6~9개인 판에 돌을 놓은 모든 판, 두 규칙, 누가 먼저 두든', () => {
  let count = 0;
  for (const rule of ['one', 'two']) {
    for (const board of [...boardsOf(3, 2, 2, rule), ...boardsOf(4, 2, 2, rule), ...boardsOf(3, 3, 2, rule)]) {
      for (const first of ['kid', 'teacher']) {
        assert.equal(solve(board, first).value, bruteValue(board, first), `${JSON.stringify(board)} ${first}`);
        count += 1;
      }
    }
  }
  assert.equal(count, 2 * 2 * (11 + 22 + 29));
  // 칸 12개인 판 몇 개: 빈 4×3 판, 돌 하나와 둘
  for (const board of [plainBoard(4, 3), plainBoard(4, 3, { stones: [5] }), plainBoard(4, 3, { stones: [2, 9] }), plainBoard(4, 3, { rule: 'two', stones: [6] })]) {
    for (const first of ['kid', 'teacher']) assert.equal(solve(board, first).value, bruteValue(board, first), JSON.stringify(board));
  }
});

test('첫 칸마다의 값도 다른 방법과 같다. 먼저 두는 사람이 그 값을 지키는 첫 칸의 수도 맞다', () => {
  for (const board of [plainBoard(3, 3), plainBoard(3, 3, { rule: 'two' }), plainBoard(4, 3, { stones: [5, 6] }), plainBoard(3, 3, { stones: [2] })]) {
    for (const first of ['kid', 'teacher']) {
      const mine = moveValues(board, first, []);
      const brute = bruteFirstMoves(board, first);
      assert.deepEqual(mine, brute, JSON.stringify(board));
      const result = solve(board, first);
      assert.equal(result.keeps, brute.filter((item) => item.value === result.value).length);
      assert.equal(result.moves, brute.length);
    }
  }
});

test('풀이 프로그램이 알려 준 것: 빈 판에서 한 칸씩이면 3×3, 5×3은 먼저 두는 쪽이 이기고 4×3, 4×4, 6×3은 비긴다. 두 칸씩이면 3×3은 나중에 두는 쪽이 이긴다', () => {
  assert.deepEqual(seatValues(plainBoard(3, 3)), { first: 1, second: -1 });
  assert.deepEqual(seatValues(plainBoard(5, 3)), { first: 1, second: -1 });
  for (const [w, h] of [[4, 3], [4, 4], [6, 3]]) assert.deepEqual(seatValues(plainBoard(w, h)), { first: 0, second: 0 }, `${w}x${h}`);
  assert.deepEqual(seatValues(plainBoard(3, 3, { rule: 'two' })), { first: -1, second: 1 });
  assert.deepEqual(seatValues(plainBoard(5, 3, { rule: 'two' })), { first: 0, second: 0 });
  // 다른 방법으로도: 3×3 두 규칙
  assert.equal(bruteValue(plainBoard(3, 3), 'kid'), 1);
  assert.equal(bruteValue(plainBoard(3, 3, { rule: 'two' }), 'kid'), -1);
  assert.equal(bruteValue(plainBoard(3, 3, { rule: 'two' }), 'teacher'), 1);
});

test('한 칸씩 두는 규칙에서는 먼저 두는 쪽이 나중에 두는 쪽보다 나쁜 판이 없다(칸 9개 이하의 모든 판, 다른 방법으로)', () => {
  for (const board of [...boardsOf(3, 3, 3, 'one'), ...boardsOf(4, 2, 2, 'one')]) {
    assert.ok(bruteValue(board, 'kid') >= bruteValue(board, 'teacher'), JSON.stringify(board));
  }
});

test('반 바퀴 돌린 칸과 한가운데 칸. 돌려도 같은 판인지', () => {
  const board = plainBoard(4, 3);
  assert.equal(mirrorOf(board, 0), 11);
  assert.equal(mirrorOf(board, 6), 5);
  assert.equal(centerOf(board), null);
  assert.equal(centerOf(plainBoard(3, 3)), 4);
  assert.equal(centerOf(plainBoard(5, 3)), 7);
  assert.deepEqual(halfTurnOf(board), { same: true, openCenter: false });
  assert.deepEqual(halfTurnOf(plainBoard(3, 3)), { same: true, openCenter: true });
  assert.deepEqual(halfTurnOf(plainBoard(3, 3, { stones: [4] })), { same: true, openCenter: false });
  assert.equal(halfTurnOf(plainBoard(4, 3, { stones: [5] })).same, false);
  assert.equal(halfTurnOf(plainBoard(4, 3, { stones: [5, 6] })).same, true);
});

test('선생님: 이길 수 있으면 이기는 칸에, 없으면 비기는 칸에 적는다(다른 방법으로 견준다). 같은 자리에서는 늘 같은 칸이다', () => {
  let checked = 0;
  for (const board of [plainBoard(3, 3), plainBoard(3, 3, { stones: [2] }), plainBoard(4, 3, { stones: [5, 6] }), plainBoard(3, 3, { rule: 'two' }), plainBoard(4, 2)]) {
    // 선생님이 먼저 두는 처음 자리와, 아이의 첫 칸마다의 자리
    const spots = [{ first: 'teacher', trail: [] }, ...movesOf(board, 'kid', []).map((cell) => ({ first: 'kid', trail: [cell] }))];
    for (const { first, trail } of spots) {
      const now = replay(board, first, trail);
      if (now.over || now.mover !== 'teacher') continue;
      const cell = teacherMove(board, first, trail);
      assert.equal(teacherMove(board, first, trail), cell);
      assert.ok(movesOf(board, first, trail).includes(cell));
      const values = moveValues(board, first, trail);
      const best = Math.min(...values.map((item) => item.value));
      assert.equal(values.find((item) => item.cell === cell).value, best, `${JSON.stringify(board)} ${trail}`);
      // 다른 방법: 선생님이 고른 칸 뒤의 값이 지금 자리의 값과 같다
      assert.equal(valueAt(board, first, [...trail, cell]), valueAt(board, first, trail));
      checked += 1;
    }
  }
  assert.ok(checked >= 10);
  // 아이 차례면 선생님은 적지 않는다
  assert.equal(teacherMove(plainBoard(3, 3), 'kid', []), null);
});

test('큰 판: 다 따지지 못하면 몇 수 앞만 보고 적을 수 있는 칸에 적는다. 그때 누가 이기는지는 모른다(null)', () => {
  const board = plainBoard(6, 6, { stones: [14, 21] });
  const result = solve(board, 'kid', { budget: PLAY_BUDGET });
  assert.equal(result.complete, false);
  assert.equal(result.value, null);
  assert.equal(valueAt(board, 'kid', [], { budget: 1000 }), null);
  assert.equal(moveValues(board, 'kid', [], { budget: 1000 }), null);
  const trail = [1];
  const cell = teacherMove(board, 'kid', trail);
  assert.ok(movesOf(board, 'kid', trail).includes(cell));
  assert.equal(teacherMove(board, 'kid', trail), cell);
});

test('놓친 수: 지킬 수 있던 결과를 나쁘게 만든 아이의 수가 몇 번째 수인지', () => {
  const board = plainBoard(3, 3);
  // 아이가 먼저 두면 이긴다. 1에 적고, 선생님이 7에 적은 뒤 아이가 2에 적으면 선생님이 한가운데를 차지한다
  const values = moveValues(board, 'kid', [1, 7]);
  const losing = values.find((item) => item.value < 1);
  assert.ok(losing);
  assert.deepEqual(slipsOf(board, 'kid', [1, 7, losing.cell]), [3]);
  assert.deepEqual(slipsOf(board, 'kid', [1]), []);
});

test('지난 기록: 끝까지 둔 판의 수, "왜 그럴까?"가 열리는 때, 연달아 진 판', () => {
  const round = (id, winner, more = {}) => ({ kind: 'round', id, format: 'vine', outcome: 'solved', winner, ...more });
  assert.equal(whyOpen([round('a', 'kid')]), false);
  assert.equal(whyOpen([round('a', 'kid'), round('b', 'tie')]), true);
  assert.equal(whyOpen([round('a', 'kid'), round('b', 'tie', { side: true })]), false);
  assert.equal(finishedCount([round('a', 'kid'), round('a', 'kid'), { ...round('c', 'kid'), format: 'pentogame' }]), 1);
  assert.equal(lostStreak([round('a', 'kid'), round('b', 'teacher'), round('c', 'teacher')]), 2);
  assert.equal(lostStreak([round('a', 'teacher'), round('b', 'tie')]), 0);
});
