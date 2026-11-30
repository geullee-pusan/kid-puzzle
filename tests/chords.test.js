// 원 위 점 잇기의 규칙과 풀이 프로그램을 점검한다. 풀이 프로그램(조각과 무리로 나누어 따지기)의 값을
// 다른 방법(tests/helpers/brute-chords.js: 점의 실제 자리로 엇갈림을 따지고, 그을 수 있는 선을 모두 하나씩 그어 보는 탐색)과 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LIMITS,
  WHY_AFTER,
  blockOf,
  checkBoard,
  crosses,
  emptyBoard,
  faceRange,
  facesOf,
  freeLeft,
  freeTotal,
  grundy,
  leftRange,
  lostStreak,
  moverWins,
  movesOf,
  onceLeft,
  pastGames,
  replay,
  seatOutcome,
  slipsOf,
  solve,
  teacherMove,
  whyOpen,
} from '../src/core/chords.js';
import { bruteAll, bruteCross, bruteExplore, bruteMoves } from './helpers/brute-chords.js';

const allLines = (n) => {
  const out = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) out.push([a, b]);
  return out;
};
const bits = (mask) => {
  let count = 0;
  for (let rest = mask; rest; rest &= rest - 1) count += 1;
  return count;
};

test('엇갈림: 끝점의 차례로 따진 것이 점의 실제 자리로 따진 것과 같다(점 3~10개의 모든 두 선)', () => {
  for (let n = 3; n <= LIMITS.max; n++) {
    const lines = allLines(n);
    for (const p of lines) for (const q of lines) assert.equal(crosses(p, q), bruteCross(n, p, q), `${n}: ${p} ${q}`);
  }
  // 끝점을 같이 쓰면 엇갈리지 않고, 이웃한 두 점의 선은 어떤 선과도 엇갈리지 않는다
  assert.equal(crosses([0, 2], [2, 4]), false);
  assert.equal(crosses([0, 2], [1, 3]), true);
  assert.equal(crosses([0, 3], [1, 2]), false);
  for (const line of allLines(8)) assert.equal(crosses([3, 4], line), false);
});

test('그을 수 있는 선: 벌써 그은 선, 엇갈리는 선, 점마다 선 하나에서 선이 있는 점은 그을 수 없다. 다른 방법으로 센 것과 같다', () => {
  const free = emptyBoard('free', 6);
  const once = emptyBoard('once', 6);
  assert.equal(blockOf(free, [[0, 3]], [0, 3]), 'taken');
  assert.equal(blockOf(free, [[0, 3]], [1, 4]), 'cross');
  assert.equal(blockOf(free, [[0, 3]], [0, 2]), null);
  assert.equal(blockOf(once, [[0, 3]], [0, 2]), 'used');
  assert.equal(blockOf(once, [[0, 3]], [1, 2]), null);
  for (const kind of ['free', 'once']) {
    for (const lines of [[], [[0, 3]], [[1, 4], [1, 2]], [[0, 5], [2, 4]]]) {
      assert.deepEqual(movesOf(emptyBoard(kind, 6), lines), bruteMoves(kind, 6, lines), `${kind} ${JSON.stringify(lines)}`);
    }
  }
});

test('판의 규격: 규칙, 점 3~10개, 처음 선은 작은 것부터이고 그을 수 있어야 하며, 그을 선이 남아 있어야 한다', () => {
  assert.equal(checkBoard(emptyBoard('free', 3)), null);
  assert.equal(checkBoard(emptyBoard('once', 10)), null);
  assert.equal(checkBoard(emptyBoard('free', 2)), 'size');
  assert.equal(checkBoard(emptyBoard('free', 11)), 'size');
  assert.equal(checkBoard({ kind: 'both', n: 5, given: [] }), 'kind');
  assert.equal(checkBoard({ kind: 'free', n: 5, given: [[2, 1]] }), 'lines');
  assert.equal(checkBoard({ kind: 'free', n: 5, given: [[1, 3], [0, 2]] }), 'lines');
  assert.equal(checkBoard({ kind: 'free', n: 5, given: [[0, 2], [1, 3]] }), 'cross');
  assert.equal(checkBoard({ kind: 'once', n: 5, given: [[0, 2], [2, 4]] }), 'used');
  assert.equal(checkBoard({ kind: 'free', n: 3, given: [[0, 1], [0, 2], [1, 2]] }), 'full');
  assert.equal(checkBoard({ kind: 'once', n: 4, given: [[0, 2]] }), 'full');
  assert.equal(checkBoard(null), 'board');
});

test('다시 두기: 차례, 끝, 마지막에 그은 쪽, 그을 수 없는 수에서 멈춘다', () => {
  const board = emptyBoard('free', 3);
  const done = replay(board, [[0, 1], [1, 2], [0, 2]], 'kid');
  assert.deepEqual([done.ok, done.over, done.last, done.count, done.next], [true, true, 'kid', 3, null]);
  const half = replay(board, [[0, 1]], 'teacher');
  assert.deepEqual([half.ok, half.over, half.next, half.last, half.left], [true, false, 'kid', 'teacher', 2]);
  assert.equal(replay(emptyBoard('free', 5), [[0, 2], [1, 3]], 'kid').ok, false);
  assert.equal(replay(board, [[0, 1]], 'nobody').ok, false);
});

test('조각 하나: 꼭짓점 3~10개, 둘레가 어떻게 그어져 있어도 더 그을 선의 수는 가장 적을 때와 가장 많을 때가 같다(2 × 꼭짓점 − 3 − 그어진 둘레)', () => {
  for (let k = 3; k <= LIMITS.max; k++) {
    for (let mask = 0; mask < 1 << k; mask++) {
      const range = faceRange(k, mask);
      assert.equal(range.min, range.max, `${k} ${mask}`);
      assert.equal(range.min, 2 * k - 3 - bits(mask), `${k} ${mask}`);
    }
  }
});

test('선 긋기: 점 3~7개의 모든 자리에서 더 그을 선의 수와 이기는 쪽이 모두 그어 보는 방법과 같다. 어떻게 두어도 끝날 때 선은 2 × 점 − 3개다', () => {
  for (let n = 3; n <= 7; n++) {
    const board = emptyBoard('free', n);
    for (const state of bruteAll('free', n)) {
      const range = freeLeft(n, state.lines);
      assert.deepEqual([state.lines.length + range.min, state.lines.length + range.max], [state.finals[0], state.finals.at(-1)], `${n} ${JSON.stringify(state.lines)}`);
      assert.equal(state.finals.length, 1);
      assert.equal(moverWins(board, state.lines), state.win, `${n} ${JSON.stringify(state.lines)}`);
    }
    assert.equal(freeTotal(n), 2 * n - 3);
  }
  // 점 8~10개는 풀이 프로그램으로: 빈 판에서 늘 같은 수, 먼저 긋는 쪽이 이긴다
  for (let n = 8; n <= LIMITS.max; n++) {
    const solved = solve(emptyBoard('free', n));
    assert.deepEqual([solved.min, solved.max, solved.fixed, solved.firstWins, solved.winner], [2 * n - 3, 2 * n - 3, true, true, 'first']);
  }
});

test('끝까지 그은 모습은 모두 안쪽이 세모로만 나뉘고(세모 점 − 2개), 둘레의 선을 모두 쓴다. 그런 모습의 가짓수는 1, 2, 5, 14, 42가지다', () => {
  const counts = [];
  for (let n = 3; n <= 7; n++) {
    const finished = [];
    const walk = (lines, seen) => {
      const key = lines.map(([a, b]) => a * 16 + b).sort((x, y) => x - y).join(',');
      if (seen.has(key)) return;
      seen.add(key);
      const moves = bruteMoves('free', n, lines);
      if (moves.length === 0) finished.push(lines);
      for (const line of moves) walk([...lines, line], seen);
    };
    walk([], new Set());
    counts.push(finished.length);
    for (const lines of finished) {
      const faces = facesOf(n, lines);
      assert.equal(faces.length, n - 2);
      for (const face of faces) assert.deepEqual([face.points.length, face.drawn.every(Boolean)], [3, true]);
    }
    assert.ok(finished.every((lines) => lines.length === 2 * n - 3));
  }
  assert.deepEqual(counts, [1, 2, 5, 14, 42]);
});

test('점마다 선 하나: 점 3~10개의 모든 자리에서 더 그을 선의 폭과 이기는 쪽이 모두 그어 보는 방법과 같다', () => {
  for (let n = 3; n <= LIMITS.max; n++) {
    const board = emptyBoard('once', n);
    for (const state of bruteAll('once', n)) {
      const range = onceLeft(n, state.lines);
      assert.deepEqual([state.lines.length + range.min, state.lines.length + range.max], [state.finals[0], state.finals.at(-1)], `${n} ${JSON.stringify(state.lines)}`);
      assert.equal(moverWins(board, state.lines), state.win, `${n} ${JSON.stringify(state.lines)}`);
    }
  }
  // 빈 판: 먼저 긋는 쪽이 이기는가, 끝날 때 선의 수의 폭
  const table = Array.from({ length: 8 }, (_, index) => {
    const solved = solve(emptyBoard('once', index + 3));
    return [index + 3, solved.firstWins, solved.min, solved.max];
  });
  assert.deepEqual(table, [
    [3, true, 1, 1],
    [4, true, 1, 2],
    [5, false, 2, 2],
    [6, true, 2, 3],
    [7, true, 2, 3],
    [8, true, 3, 4],
    [9, false, 3, 4],
    [10, true, 3, 5],
  ]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(grundy), [0, 0, 1, 1, 2, 0, 3, 1, 1, 0, 3]);
});

test('처음 선이 있는 판도 다른 방법과 같다', () => {
  const boards = [
    { kind: 'free', n: 7, given: [[0, 3], [3, 5]] },
    { kind: 'free', n: 6, given: [[1, 2]] },
    { kind: 'once', n: 9, given: [[0, 4]] },
    { kind: 'once', n: 8, given: [[1, 2], [3, 7]] },
  ];
  for (const board of boards) {
    const brute = bruteExplore(board.kind, board.n, board.given);
    const solved = solve(board);
    assert.deepEqual([solved.min, solved.max], [brute.finals[0], brute.finals.at(-1)], JSON.stringify(board));
    assert.equal(solved.firstWins, brute.win, JSON.stringify(board));
    assert.deepEqual(leftRange(board, board.given), { min: solved.min - board.given.length, max: solved.max - board.given.length, ...(board.kind === 'once' ? { value: onceLeft(board.n, board.given).value } : {}) });
  }
  assert.equal(seatOutcome(solve(emptyBoard('free', 5)), 'first'), 'win');
  assert.equal(seatOutcome(solve(emptyBoard('once', 5)), 'first'), 'lose');
  assert.equal(seatOutcome(solve(emptyBoard('once', 5)), 'second'), 'win');
});

test('선생님: 그을 수 있는 선만 긋고, 같은 자리에서는 늘 같은 선이다. 점마다 선 하나에서는 이길 수 있으면 이기는 자리로 보낸다', () => {
  for (const n of [5, 6, 7, 8]) {
    const board = emptyBoard('once', n);
    for (const state of bruteAll('once', n)) {
      if (bruteMoves('once', n, state.lines).length === 0) continue;
      // 그 자리까지 아이와 선생님이 번갈아 둔 것으로 본다(선생님 차례)
      const first = state.lines.length % 2 === 0 ? 'teacher' : 'kid';
      const line = teacherMove(board, state.lines, { first, level: 5, seed: 3 });
      assert.equal(blockOf(board, state.lines, line), null);
      if (state.win) assert.equal(bruteExplore('once', n, [...state.lines, line]).win, false, `${n} ${JSON.stringify(state.lines)}`);
      assert.deepEqual(teacherMove(board, state.lines, { first, level: 5, seed: 3 }), line);
    }
  }
  const free = emptyBoard('free', 7);
  const trail = [];
  for (let turn = 0; turn < 11; turn++) {
    const line = teacherMove(free, trail, { first: 'teacher', level: 1, seed: turn });
    assert.equal(blockOf(free, trail, line), null);
    trail.push(line);
  }
  assert.equal(teacherMove(free, trail, { first: 'teacher' }), null);
  assert.equal(trail.length, 11);
});

test('아이가 이기는 자리에서 지는 자리로 보낸 수를 찾는다', () => {
  const board = emptyBoard('once', 6);
  // 점 6개: 먼저 긋는 아이가 (0, 2)를 그으면 남은 점이 1개와 3개로 갈려 선생님이 이긴다. (0, 3)이면 2개와 2개라 아이가 이긴다
  assert.deepEqual(slipsOf(board, [[0, 2]], 'kid'), [1]);
  assert.deepEqual(slipsOf(board, [[0, 3]], 'kid'), []);
  assert.deepEqual(slipsOf(emptyBoard('free', 6), [[0, 2], [2, 4]], 'kid'), []);
});

/** 끝까지 한 판의 기록 하나 */
function record(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'chords', level: 1, outcome: 'solved', side: false, board: { kind: 'free', n: 5, given: [] }, games: [{ lines: 7, first: 'kid', last: 'kid' }], winner: 'kid', ...more };
}

test('지난 판의 표와 "왜 그럴까?": 같은 규칙의 게임만 최근 것부터 적고, 선 긋기 판을 세 판 끝까지 하면 연다. 연달아 진 수를 센다', () => {
  const records = [
    record({ id: 1 }),
    record({ id: 2, board: { kind: 'once', n: 6, given: [] }, games: [{ lines: 2, first: 'teacher', last: 'teacher' }], winner: 'teacher' }),
    record({ id: 3, board: { kind: 'free', n: 6, given: [] }, games: [{ lines: 9, first: 'teacher', last: 'teacher' }], winner: 'teacher' }),
    record({ id: 4, outcome: 'left' }),
  ];
  assert.deepEqual(pastGames(records, 'free'), [
    { n: 6, lines: 9, first: 'teacher', last: 'teacher' },
    { n: 5, lines: 7, first: 'kid', last: 'kid' },
  ]);
  assert.deepEqual(pastGames(records, 'once'), [{ n: 6, lines: 2, first: 'teacher', last: 'teacher' }]);
  assert.equal(WHY_AFTER, 3);
  assert.equal(whyOpen(records), false);
  assert.equal(whyOpen([...records, record({ id: 5, mode: 'table', games: [] })]), true);
  assert.equal(whyOpen([...records, record({ id: 5, side: true })]), false);
  assert.equal(lostStreak(records), 2);
  assert.equal(lostStreak([...records, record({ id: 6 })]), 0);
});

test('점마다 선 하나, 점의 수가 짝수: 먼저 긋는 쪽이 가운데를 지나는 선을 그으면 남은 자리는 차례가 온 쪽이 지는 자리다(따라 두기)', () => {
  for (const n of [4, 6, 8, 10]) {
    const board = emptyBoard('once', n);
    assert.equal(moverWins(board, [[0, n / 2]]), false, `${n}`);
    assert.equal(bruteExplore('once', n, [[0, n / 2]]).win, false, `${n}`);
  }
});
