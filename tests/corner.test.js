// 구석으로 가는 말의 규칙과 풀이 프로그램을 다른 방법(tests/helpers/brute-corner.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LIMITS,
  canMove,
  checkBoard,
  colorsOf,
  copyBoard,
  cutCells,
  lostStreak,
  marksOk,
  movesFrom,
  paintCells,
  paintCheck,
  paintedCount,
  pickMove,
  replay,
  seatOutcome,
  slipsOf,
  solve,
  teacherMove,
  whyOpen,
  winningMoves,
} from '../src/core/corner.js';
import { createRng, randInt, seedFrom } from '../src/core/rng.js';
import { allGames, bruteColors, cellAt, patternColors, queenPairs, reaches, spotOf, stepsOf } from './helpers/brute-corner.js';

const board = (rows, cols, move, blocked = [], start = (rows - 1) * cols, first = null) => ({ rows, cols, move, blocked, start, first, task: 'play' });

/** 막힌 칸을 시드로 흩어 놓은 판(구석까지 갈 수 없는 칸이 생기면 버린다) */
function randomBoards(count, seed) {
  const rng = createRng(seedFrom('corner-test', seed));
  const out = [];
  while (out.length < count) {
    const rows = randInt(rng, 2, 6);
    const cols = randInt(rng, 2, 6);
    const move = ['step', 'rook', 'queen'][randInt(rng, 0, 2)];
    const n = rows * cols;
    const blocked = [...new Set(Array.from({ length: randInt(rng, 0, Math.floor(n / 4)) }, () => randInt(rng, 0, n - 1)))].filter((cell) => cell !== cols - 1).sort((a, b) => a - b);
    const open = Array.from({ length: n }, (_, cell) => cell).filter((cell) => cell !== cols - 1 && !blocked.includes(cell));
    if (open.length === 0) continue;
    const item = board(rows, cols, move, blocked, open[randInt(rng, 0, open.length - 1)]);
    if (checkBoard(item) === null) out.push(item);
  }
  return out;
}

test('가는 법: 한 칸씩은 오른쪽과 위 한 칸, 곧게는 막힌 칸 앞까지, 비스듬히도는 오른쪽 위까지. 자리로 걸어 본 것과 같다', () => {
  const b = board(4, 4, 'rook', [6], 12);
  // 4×4: 위에서 1째 줄 왼쪽에서 2째 칸(6)이 막혔다. 아래 왼쪽 칸(12)에서 위로는 8, 4, 0, 오른쪽으로는 13, 14, 15
  assert.deepEqual(movesFrom(b, 12), [13, 14, 15, 8, 4, 0]);
  // 10에서 위로는 6이 막혀 멈춘다
  assert.deepEqual(movesFrom(b, 10), [11]);
  assert.deepEqual(movesFrom({ ...b, move: 'step' }, 12), [13, 8]);
  assert.deepEqual(movesFrom({ ...b, move: 'queen', blocked: [] }, 12), [13, 14, 15, 8, 4, 0, 9, 6, 3]);
  assert.deepEqual(movesFrom(b, 3), []);
  assert.ok(canMove(b, 12, 0));
  assert.ok(!canMove(b, 12, 9));
  for (const item of randomBoards(60, 'moves')) {
    for (let cell = 0; cell < item.rows * item.cols; cell++) {
      if (item.blocked.includes(cell)) continue;
      const mine = movesFrom(item, cell).slice().sort((a, b) => a - b);
      const theirs = stepsOf(item, spotOf(item, cell)).map((spot) => cellAt(item, spot)).sort((a, b) => a - b);
      assert.deepEqual(mine, theirs, JSON.stringify(item));
    }
  }
});

test('판의 규격: 크기, 가는 법, 막힌 칸, 처음 칸, 구석까지 갈 수 없는 칸, 먼저 옮기는 쪽', () => {
  assert.equal(checkBoard(board(3, 3, 'rook')), null);
  assert.equal(checkBoard(board(1, 3, 'rook', [], 0)), 'size');
  assert.equal(checkBoard(board(8, 3, 'rook')), 'size');
  assert.equal(checkBoard(board(3, 3, 'knight')), 'move');
  assert.equal(checkBoard(board(3, 3, 'rook', [2])), 'blocked');
  assert.equal(checkBoard(board(3, 3, 'rook', [4, 1])), 'blocked');
  assert.equal(checkBoard(board(3, 3, 'rook', [6])), 'start');
  assert.equal(checkBoard(board(3, 3, 'rook', [], 2)), 'start');
  // 구석 왼쪽과 아래를 막으면 구석에 닿는 칸이 없다
  assert.equal(checkBoard(board(3, 3, 'rook', [1, 5])), 'cut');
  assert.deepEqual(cutCells(board(3, 3, 'rook', [1, 5])), [0, 3, 4, 6, 7, 8]);
  // 비스듬히도 가는 말은 비스듬히 닿지만 맨 윗줄 왼쪽 칸과 오른쪽 아래 칸은 갇힌다
  assert.deepEqual(cutCells(board(3, 3, 'queen', [1, 5])), [0, 8]);
  assert.equal(checkBoard(board(3, 3, 'queen', [4])), null);
  assert.equal(checkBoard({ ...board(3, 3, 'rook'), first: 'someone' }), 'first');
  assert.equal(LIMITS.rows.max, 7);
  assert.equal(LIMITS.cols.max, 7);
  // 구석까지 갈 수 없는 칸은 자리로 걸어 본 것과 같다
  const rng = createRng(seedFrom('corner-cut'));
  for (let i = 0; i < 200; i++) {
    const rows = randInt(rng, 2, 5);
    const cols = randInt(rng, 2, 5);
    const move = ['step', 'rook', 'queen'][randInt(rng, 0, 2)];
    const blocked = [...new Set(Array.from({ length: randInt(rng, 0, 5) }, () => randInt(rng, 0, rows * cols - 1)))].filter((cell) => cell !== cols - 1).sort((a, b) => a - b);
    const item = board(rows, cols, move, blocked, 0);
    const theirs = Array.from({ length: rows * cols }, (_, cell) => cell).filter((cell) => !blocked.includes(cell) && !reaches(item, cell));
    assert.deepEqual(cutCells(item), theirs, JSON.stringify(item));
  }
});

test('풀이 프로그램: 작은 판은 적어 두지 않고 끝까지 두어 본 것과, 큰 판은 자리마다 적어 두는 탐색과 칸마다 같다', () => {
  for (const move of ['step', 'rook', 'queen']) {
    for (let rows = 2; rows <= 5; rows++) {
      for (let cols = 2; cols <= 5; cols++) {
        const item = board(rows, cols, move);
        assert.deepEqual(colorsOf(item), bruteColors(item, { memo: rows * cols > 16 && move !== 'step' }), `${rows}x${cols} ${move}`);
      }
    }
  }
  for (const item of randomBoards(150, 'colors')) assert.deepEqual(colorsOf(item), bruteColors(item), JSON.stringify(item));
  // 적어 두지 않는 탐색으로 막힌 칸이 있는 작은 판도
  for (const item of randomBoards(40, 'colors-small').filter((b) => b.rows * b.cols <= 16)) assert.deepEqual(colorsOf(item), bruteColors(item, { memo: false }), JSON.stringify(item));
});

test('막힌 칸이 없는 판의 무늬: 한 칸씩은 남은 거리의 합이 짝수인 칸, 곧게는 두 거리가 같은 칸, 비스듬히도는 차례로 만든 짝(7×7까지)', () => {
  assert.deepEqual(queenPairs(10).slice(0, 5), [[0, 0], [1, 2], [3, 5], [4, 7], [6, 10]]);
  for (const move of ['step', 'rook', 'queen']) {
    for (let rows = LIMITS.rows.min; rows <= LIMITS.rows.max; rows++) {
      for (let cols = LIMITS.cols.min; cols <= LIMITS.cols.max; cols++) {
        const item = board(rows, cols, move);
        assert.deepEqual(colorsOf(item), patternColors(item), `${rows}x${cols} ${move}`);
      }
    }
  }
});

test('한 칸씩 가는 말은 막힌 칸이 있어도 바둑판 무늬 그대로다. 곧게 가는 말은 막힌 칸 하나로도 비스듬한 줄이 깨질 때가 있다', () => {
  for (const item of randomBoards(200, 'parity').filter((b) => b.move === 'step')) {
    const pattern = patternColors(item);
    colorsOf(item).forEach((color, cell) => assert.equal(color, item.blocked.includes(cell) ? null : pattern[cell], JSON.stringify(item)));
  }
  let broken = 0;
  for (let cell = 0; cell < 25; cell++) {
    const item = board(5, 5, 'rook', [cell], cell === 20 ? 21 : 20);
    if (cell === 4 || checkBoard(item) !== null) continue;
    const pattern = patternColors(item);
    if (colorsOf(item).some((color, at) => color !== null && color !== pattern[at])) broken += 1;
  }
  assert.ok(broken > 0);
});

test('풀이: 처음 칸이 이기는 칸이면 나중에 옮기는 쪽이 이긴다. 한 칸씩 가는 판의 옮기는 횟수. 이기는 수는 이기는 칸으로 가는 수다', () => {
  for (const item of randomBoards(80, 'solve')) {
    const result = solve(item);
    const first = allGames(item, spotOf(item, item.start));
    assert.equal(result.winner, first ? 'first' : 'second');
    assert.equal(result.start, first ? 'lose' : 'win');
    assert.deepEqual(result.wins, result.colors.flatMap((color, cell) => (color === 'win' ? [cell] : [])));
    if (item.move === 'step') {
      const [x, y] = spotOf(item, item.start);
      assert.equal(result.moves, item.cols - 1 - x + (item.rows - 1 - y));
    } else assert.equal(result.moves, null);
    for (const cell of winningMoves(item, item.start)) assert.ok(!allGames(item, spotOf(item, cell)));
    assert.equal(winningMoves(item, item.start).length > 0, first);
    assert.equal(seatOutcome(result, 'kid'), first ? 'win' : 'lose');
    assert.equal(seatOutcome(result, 'teacher'), first ? 'lose' : 'win');
  }
  assert.equal(seatOutcome(null, 'kid'), null);
});

test('두기: 번갈아 옮기고, 갈 수 없는 칸에서 멈춘다. 말을 구석에 놓은 쪽이 이긴다', () => {
  const b = board(3, 3, 'step', [], 6, 'teacher');
  const now = replay(b, [7, 4, 1, 2], 'teacher');
  assert.ok(now.ok && now.over);
  assert.deepEqual(now.placed.map((move) => move.by), ['teacher', 'kid', 'teacher', 'kid']);
  assert.equal(now.winner, 'kid');
  assert.equal(now.next, null);
  const bad = replay(b, [7, 2], 'teacher');
  assert.equal(bad.ok, false);
  assert.equal(bad.at, 7);
  assert.equal(bad.next, 'kid');
  assert.equal(replay(b, [7, 4, 1, 2, 2], 'teacher').ok, false);
  assert.equal(copyBoard(b).task, 'play');
});

test('선생님: 이길 수 있는 자리에서는 늘 이기는 칸에 놓고, 같은 판과 같은 수들에는 늘 같은 칸에 놓는다', () => {
  for (const item of randomBoards(60, 'teacher')) {
    const colors = colorsOf(item);
    const rng = createRng(seedFrom('corner-pick', item.start));
    for (let cell = 0; cell < item.rows * item.cols; cell++) {
      if (colors[cell] === null || cell === item.cols - 1) continue;
      const move = pickMove(item, cell, rng);
      assert.ok(movesFrom(item, cell).includes(move));
      if (colors[cell] === 'lose') assert.equal(colors[move], 'win', JSON.stringify(item));
    }
    const first = teacherMove(item, [], { level: 3, seed: 7, first: 'teacher' });
    assert.equal(first, teacherMove(item, [], { level: 3, seed: 7, first: 'teacher' }));
    assert.equal(teacherMove(item, [], { first: 'kid' }), null);
  }
});

test('선생님과 끝까지: 아이가 이기는 칸에만 놓으면 선생님이 어떻게 두어도 아이가 이긴다', () => {
  for (const item of randomBoards(40, 'play-out').filter((b) => solve(b).winner === 'first')) {
    const colors = colorsOf(item);
    let trail = [];
    for (let turn = 0; turn < 60; turn++) {
      const now = replay(item, trail, 'kid');
      if (now.over) break;
      const cell = now.next === 'kid' ? winningMoves(item, now.at, colors)[0] : teacherMove(item, trail, { level: 3, seed: 1, first: 'kid' });
      trail = [...trail, cell];
    }
    const end = replay(item, trail, 'kid');
    assert.ok(end.over);
    assert.equal(end.winner, 'kid');
    assert.deepEqual(slipsOf(item, trail, 'kid'), []);
  }
  // 이기는 자리에서 지는 칸에 놓은 수는 미끄러진 수로 적는다
  const b = board(4, 4, 'rook', [], 13, 'kid');
  assert.equal(solve(b).winner, 'first');
  assert.deepEqual(slipsOf(b, [14, 15], 'kid'), [1]);
});

test('칠하기: 다 칠했는지, 다르게 칠한 칸, 구석에 가장 가까운 다른 칸 하나와 그 칸에 대해 말할 사실', () => {
  for (const item of randomBoards(80, 'paint')) {
    const colors = colorsOf(item);
    const cells = paintCells(item);
    assert.ok(!cells.includes(item.cols - 1));
    const right = Object.fromEntries(cells.map((cell) => [cell, colors[cell]]));
    assert.ok(marksOk(item, right));
    assert.deepEqual(paintCheck(item, right), { full: true, wrong: [], pick: null, fact: null });
    // 두 칸을 뒤집어 칠한다
    const rng = createRng(seedFrom('corner-flip', JSON.stringify(item)));
    const flipped = new Set([cells[randInt(rng, 0, cells.length - 1)], cells[randInt(rng, 0, cells.length - 1)]]);
    const marks = { ...right };
    for (const cell of flipped) marks[cell] = marks[cell] === 'win' ? 'lose' : 'win';
    const result = paintCheck(item, marks);
    assert.deepEqual(result.wrong.slice().sort((a, b) => a - b), [...flipped].sort((a, b) => a - b));
    // 고른 칸에서 한 번에 가는 칸은 모두 풀이대로 칠해져 있고, 말하는 사실은 아이가 칠한 판에서도 참이다
    const nexts = stepsOf(item, spotOf(item, result.pick)).map((spot) => cellAt(item, spot));
    const shown = (cell) => (cell === item.cols - 1 ? 'win' : marks[cell]);
    for (const cell of nexts) assert.equal(shown(cell), colors[cell]);
    if (result.fact === 'has-win') assert.ok(nexts.some((cell) => shown(cell) === 'win'));
    else assert.ok(nexts.every((cell) => shown(cell) === 'lose'));
    // 덜 칠했으면 full이 아니다
    const part = { ...right };
    delete part[cells[0]];
    assert.equal(paintCheck(item, part).full, false);
  }
  const b = board(3, 3, 'step');
  assert.ok(!marksOk(b, { 2: 'win' }));
  assert.ok(!marksOk(b, { 0: 'maybe' }));
  assert.ok(!marksOk(b, []));
});

test('지난 기록: 판 하나를 끝까지 칠하면 "왜 그럴까?"가 열린다. 연달아 진 게임의 수는 두는 판만 센다', () => {
  const round = (more) => ({ kind: 'round', id: `r-${Math.random()}`, format: 'corner', outcome: 'solved', side: false, ...more });
  assert.equal(whyOpen([]), false);
  assert.equal(whyOpen([round({ id: 'a', task: 'play', winner: 'kid' })]), false);
  assert.equal(whyOpen([round({ id: 'b', task: 'paint', side: true })]), false);
  assert.equal(whyOpen([round({ id: 'c', task: 'paint', outcome: 'solution' })]), false);
  assert.equal(whyOpen([round({ id: 'd', task: 'paint' })]), true);
  assert.equal(paintedCount([round({ id: 'd', task: 'paint' }), round({ id: 'e', task: 'paint', format: 'boxes' })]), 1);
  const games = [round({ id: '1', task: 'play', winner: 'kid' }), round({ id: '2', task: 'play', winner: 'teacher' }), round({ id: '3', task: 'paint' }), round({ id: '4', task: 'play', winner: 'teacher' })];
  assert.equal(lostStreak(games), 2);
  assert.equal(lostStreak([...games, round({ id: '5', task: 'play', winner: 'kid' })]), 0);
});

test('곧게 가는 말의 5×5 판에 빗금 칸 하나: 쓸 수 있는 17자리 가운데 9자리에서 비스듬한 줄이 깨지고, 7자리에서 왼쪽 아래 칸이 지는 칸이 된다(다른 방법으로 센다)', () => {
  let usable = 0;
  let broken = 0;
  let flipped = 0;
  for (let cell = 0; cell < 25; cell++) {
    if (cell === 4 || cell === 20) continue;
    const item = board(5, 5, 'rook', [cell], 20);
    if (!Array.from({ length: 25 }, (_, at) => at).every((at) => at === cell || reaches(item, at))) continue;
    usable += 1;
    const colors = bruteColors(item, { memo: false });
    const pattern = patternColors(item);
    if (colors.some((color, at) => color !== null && color !== pattern[at])) broken += 1;
    if (colors[20] === 'lose') flipped += 1;
  }
  assert.deepEqual([usable, broken, flipped], [17, 9, 7]);
  // 빗금 칸이 없는 정사각형 판의 왼쪽 아래 칸: 곧게 가는 말은 이기는 칸(나중에 옮기는 쪽이 이긴다), 비스듬히도 가는 말은 지는 칸
  for (let n = 2; n <= 7; n++) {
    assert.equal(patternColors(board(n, n, 'rook'))[n * (n - 1)], 'win');
    assert.equal(patternColors(board(n, n, 'queen'))[n * (n - 1)], 'lose');
  }
});
