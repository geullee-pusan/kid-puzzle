// 번갈아 놓기 게임의 풀이 프로그램 점검: 규칙(두기, 놓을 수 있는 자리, 끝남), 이기고 지는 것, 미리 따져 둔 표, 선생님의 수.
// 다른 방법(tests/helpers/brute-pentogame.js: 그림 글에서 따로 만든 모양, 글로 적은 자리마다 모두 따지는 탐색)으로 다시 구해 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { KINDS, placesOf } from '../src/core/pento.js';
import {
  FULL_TABLE,
  LIMITS,
  canPlace,
  checkBoard,
  finishedCount,
  finishingMoves,
  lostStreak,
  moverOf,
  moverWins,
  movesOf,
  rectBoard,
  replay,
  roomCounts,
  roomsOf,
  seatWins,
  slipsOf,
  solve,
  teacherMove,
  whyOpen,
  winningMoves,
} from '../src/core/pentogame.js';
import { bruteFinishing, bruteLongest, bruteMovesAt, brutePlaces, brutePosition, bruteRooms, bruteShapes, bruteWinning, bruteWins } from './helpers/brute-pentogame.js';

const key = (move) => `${move.kind}${move.cells.join('.')}`;
const keys = (list) => list.map(key).sort();

test('조각 모양: 그림 글에서 따로 만든 모양의 수가 풀이 프로그램과 같고(모두 63가지), 판마다 놓이는 자리도 같다', () => {
  assert.deepEqual(KINDS.map((kind) => bruteShapes(kind).length), [2, 8, 8, 4, 4, 4, 8, 8, 4, 4, 8, 1]);
  for (const [w, h] of [[5, 3], [4, 4], [6, 6], [2, 5]]) {
    const { all } = placesOf(w, h);
    for (const kind of KINDS) assert.deepEqual(all[kind].map((cells) => cells.join('.')).sort(), brutePlaces(w, h, kind).map((cells) => cells.join('.')).sort(), `${w}x${h} ${kind}`);
  }
});

test('판의 규격: 가로와 세로 1~6칸(다섯 칸 이상), 쟁반은 KINDS 차례의 서로 다른 조각, 처음부터 놓인 조각은 판 안에 겹치지 않게', () => {
  assert.deepEqual(LIMITS, { min: 1, max: 6 });
  assert.equal(checkBoard(rectBoard(5, 3)), null);
  assert.equal(checkBoard(rectBoard(1, 5, ['i'])), null);
  assert.equal(checkBoard(rectBoard(2, 2)), 'size');
  assert.equal(checkBoard(rectBoard(7, 3)), 'size');
  assert.equal(checkBoard({ w: 5, h: 3, pieces: ['l', 'i'], fixed: [] }), 'pieces');
  assert.equal(checkBoard({ w: 5, h: 3, pieces: [], fixed: [] }), 'pieces');
  assert.equal(checkBoard({ w: 5, h: 3, pieces: ['i', 'l'], fixed: [{ kind: 'l', cells: [0, 1, 2, 3, 5] }] }), 'pieces');
  assert.equal(checkBoard({ w: 5, h: 3, pieces: ['i'], fixed: [{ kind: 'l', cells: [0, 1, 2, 3, 5] }] }), null);
  assert.equal(checkBoard({ w: 5, h: 3, pieces: ['i'], fixed: [{ kind: 'l', cells: [0, 1, 2, 3, 4] }] }), 'fixed');
  assert.equal(checkBoard({ w: 5, h: 3, pieces: ['i'], fixed: [{ kind: 'l', cells: [0, 1, 2, 3, 5] }, { kind: 'p', cells: [3, 4, 8, 9, 14] }] }), 'fixed');
  assert.equal(checkBoard(null), 'board');
});

test('두기: 쟁반에 남은 조각을 그 모양대로 빈칸에만 놓고, 조각마다 한 번만 쓴다. 놓을 수 있는 수는 다른 방법과 같다', () => {
  const board = rectBoard(5, 3);
  const bar = { kind: 'i', cells: [5, 6, 7, 8, 9] };
  assert.ok(canPlace(board, [], bar));
  assert.equal(replay(board, [bar]).ok, true);
  assert.equal(replay(board, [bar, bar]).ok, false, '같은 조각을 두 번');
  assert.equal(replay(board, [{ kind: 'l', cells: [5, 6, 7, 8, 9] }]).ok, false, '모양이 다르다');
  assert.equal(replay(board, [{ kind: 'i', cells: [3, 4, 5, 6, 7] }]).ok, false, '줄을 넘어간다');
  assert.equal(replay(board, [{ kind: 'l', cells: [0, 1, 2, 3, 5] }, { kind: 'p', cells: [3, 4, 8, 9, 14] }]).ok, false, '겹친다');
  // 아무렇게나 둔 판 여럿에서, 둘 수 있는 수와 남은 자리의 수가 다른 방법과 같다
  for (const [w, h] of [[5, 3], [4, 4], [5, 5], [6, 6]]) {
    const b = rectBoard(w, h);
    const trail = [];
    for (let step = 0; step < 6; step++) {
      const mine = movesOf(b, trail);
      const now = brutePosition(b, trail);
      assert.deepEqual(keys(mine), keys(bruteMovesAt(b, now.text, now.kinds)), `${w}x${h} ${step}수`);
      assert.deepEqual(roomCounts(b, trail), bruteRooms(b, trail), `${w}x${h} ${step}수 남은 자리`);
      assert.equal(replay(b, trail).over, mine.length === 0);
      if (mine.length === 0) break;
      trail.push(mine[(step * 37 + w * 11) % mine.length]);
    }
  }
});

test('한 수로 끝내는 수: 두고 나면 다음 사람이 어느 조각도 놓을 곳이 없다(다른 방법과 같다)', () => {
  // 빈 5×3 판에 열두 조각: 가운데 줄의 막대 하나뿐이다
  assert.deepEqual(keys(finishingMoves(rectBoard(5, 3), [])), ['i5.6.7.8.9']);
  assert.deepEqual(keys(bruteFinishing(rectBoard(5, 3), [])), ['i5.6.7.8.9']);
  // 4×4 판은 첫 수가 무엇이든 한 수로 끝내는 대답이 있다
  const four = rectBoard(4, 4);
  for (const first of movesOf(four, [])) assert.ok(finishingMoves(four, [first]).length > 0, key(first));
  for (const first of movesOf(four, []).filter((_, at) => at % 17 === 0)) assert.deepEqual(keys(finishingMoves(four, [first])), keys(bruteFinishing(four, [first])));
});

test('이기고 지는 것: 작은 판 여럿에서 이기는 수가 모두 따지는 방법과 같다', () => {
  const boards = [rectBoard(5, 3), rectBoard(4, 4), rectBoard(5, 3, [...'puvx']), rectBoard(4, 4, [...'itzf']), rectBoard(5, 4, [...'iltyz']), rectBoard(6, 3, [...'ilput']), rectBoard(5, 2, [...'lpuny'])];
  for (const board of boards) {
    const mine = winningMoves(board, []);
    assert.deepEqual(keys(mine), keys(bruteWinning(board, [])), JSON.stringify(board.pieces));
    assert.equal(moverWins(board, []), mine.length > 0);
    // 한 수 둔 뒤의 자리 몇 개도
    for (const first of movesOf(board, []).filter((_, at) => at % 13 === 0)) {
      assert.equal(moverWins(board, [first]), bruteWins(board, [first]), `${JSON.stringify(board.pieces)} ${key(first)}`);
    }
  }
});

test('미리 따져 둔 표: 빈 직사각형에 열두 조각. 5×5까지는 모두 따지는 방법으로, 5×6과 6×6은 적어 둔 첫 수로 다시 본다', () => {
  for (const [name, row] of Object.entries(FULL_TABLE)) {
    const [w, h] = name.split('x').map(Number);
    const board = rectBoard(w, h);
    assert.equal(row.moves, movesOf(board, []).length, name);
    if (w * h <= 25) {
      const winning = bruteWinning(board, []);
      assert.equal(row.wins, winning.length, `${name} 이기는 첫 수`);
      assert.equal(row.winner, winning.length > 0 ? 'first' : 'second', name);
      if (row.move) assert.ok(winning.map(key).includes(row.move.replace(':', '').split('.').join('.')), name);
    }
    // 가로가 긴 판은 가로세로를 바꾼 판과 같다
    const wide = solve(rectBoard(h, w));
    assert.equal(wide.winner, row.winner, `${h}x${w}`);
    if (wide.move) assert.ok(replay(rectBoard(h, w), [wide.move]).ok);
  }
  // 5×6과 6×6: 적어 둔 첫 수 뒤에는 상대가 진다(풀이 프로그램, 표를 쓰지 않고)
  for (const name of ['5x6', '6x6']) {
    const [w, h] = name.split('x').map(Number);
    const board = rectBoard(w, h);
    const [kind, list] = FULL_TABLE[name].move.split(':');
    const move = { kind, cells: list.split('.').map(Number) };
    assert.equal(moverWins(board, [move]), false, name);
  }
  // 6×6의 이기는 첫 수 여덟 가지는 한 수를 돌리고 뒤집은 것이다(서로 다른 여덟 자리, 모두 ㄱ자)
  const turnCell = (cell) => (cell % 6) * 6 + (5 - Math.floor(cell / 6));
  const flipCell = (cell) => Math.floor(cell / 6) * 6 + (5 - (cell % 6));
  const images = new Set();
  let cells = [4, 10, 16, 22, 23];
  for (let i = 0; i < 4; i++) {
    images.add(cells.slice().sort((a, b) => a - b).join('.'));
    images.add(cells.map(flipCell).sort((a, b) => a - b).join('.'));
    cells = cells.map(turnCell);
  }
  assert.equal(images.size, FULL_TABLE['6x6'].wins);
  // 6×6의 다른 첫 수 몇 개는 지는 수다(상대에게 이기는 대답이 있다)
  const six = rectBoard(6, 6);
  const others = movesOf(six, []).filter((move) => !(move.kind === 'l' && images.has(move.cells.join('.'))));
  for (const move of others.filter((_, at) => at % 97 === 0)) assert.equal(moverWins(six, [move]), true, key(move));
});

test('4×4 판: 조각은 셋까지 들어가고, 나중에 두는 사람이 이긴다(첫 수 244가지가 모두 진다)', () => {
  const four = rectBoard(4, 4);
  assert.equal(bruteLongest(four), 3);
  assert.equal(movesOf(four, []).length, 244);
  assert.equal(bruteWinning(four, []).length, 0);
  assert.equal(solve(four).winner, 'second');
});

test('5×5 판: 이기는 첫 수는 가운데 줄의 막대 둘뿐이고, 막대 뒤에는 늘 꼭 두 수만 더 둔다(방마다 조각 하나)', () => {
  const five = rectBoard(5, 5);
  assert.deepEqual(keys(bruteWinning(five, [])), ['i10.11.12.13.14', 'i2.7.12.17.22']);
  const bar = { kind: 'i', cells: [10, 11, 12, 13, 14] };
  assert.deepEqual(roomsOf(five, [bar]).map((room) => room.length), [10, 10]);
  for (const reply of movesOf(five, [bar])) {
    const next = movesOf(five, [bar, reply]);
    assert.ok(next.length > 0, key(reply));
    // 대답이 놓인 방에는 더 들어가지 않는다
    const room = reply.cells[0] < 10 ? (cell) => cell < 10 : (cell) => cell > 14;
    assert.ok(next.every((move) => !room(move.cells[0])), key(reply));
    for (const third of next.filter((_, at) => at % 5 === 0)) assert.equal(movesOf(five, [bar, reply, third]).length, 0, `${key(reply)} ${key(third)}`);
  }
});

test('선생님의 수: 이길 수 있으면 이기는 수를 두고, 같은 자리에서는 늘 같은 수를 둔다. 질 자리에서도 둘 수 있는 수를 둔다', () => {
  for (const board of [rectBoard(4, 5), rectBoard(5, 3, [...'ltyzwf']), rectBoard(4, 4)]) {
    for (const first of movesOf(board, []).filter((_, at) => at % 23 === 0)) {
      const move = teacherMove(board, [first], { level: 1, seed: 3, first: 'kid' });
      // 첫 수로 끝난 판에서는 두지 않는다
      if (replay(board, [first]).over) {
        assert.equal(move, null);
        continue;
      }
      assert.ok(move, key(first));
      assert.ok(replay(board, [first, move]).ok);
      assert.deepEqual(teacherMove(board, [first], { level: 1, seed: 3, first: 'kid' }), move);
      if (bruteWins(board, [first])) assert.equal(bruteWins(board, [first, move]), false, `${key(first)} → ${key(move)}`);
    }
  }
  // 빈 판에서 먼저 두면: 5×5는 가운데 막대, 6×6은 표의 첫 수
  assert.ok(['i10.11.12.13.14', 'i2.7.12.17.22'].includes(key(teacherMove(rectBoard(5, 5), [], { level: 4, seed: 1 }))));
  assert.equal(key(teacherMove(rectBoard(6, 6), [], { level: null, seed: null })), 'l4.10.16.22.23');
  // 끝난 판에서는 두지 않는다
  assert.equal(teacherMove(rectBoard(5, 3), [{ kind: 'i', cells: [5, 6, 7, 8, 9] }]), null);
});

test('아이가 이기는 자리에서 지는 자리로 보낸 수(slips)와 둔 사람', () => {
  const board = rectBoard(5, 3);
  assert.equal(moverOf(0, 'kid'), 'kid');
  assert.equal(moverOf(1, 'kid'), 'teacher');
  assert.equal(moverOf(0, 'teacher'), 'teacher');
  // 막대를 가운데에 놓으면 이긴다. 다른 수는 이기는 자리를 놓친다
  assert.deepEqual(slipsOf(board, [{ kind: 'i', cells: [5, 6, 7, 8, 9] }], 'kid'), []);
  assert.deepEqual(slipsOf(board, [{ kind: 'i', cells: [0, 1, 2, 3, 4] }], 'kid'), [1]);
  assert.equal(seatWins({ winner: 'first' }, 'first'), true);
  assert.equal(seatWins({ winner: 'first' }, 'second'), false);
  assert.equal(seatWins({ winner: null }, 'first'), false);
});

test('직접 만든 판 따지기: 위 끝을 넘으면 다 따지지 못했다고 하고, 열두 조각의 빈 판은 표를 쓴다', () => {
  const big = { w: 6, h: 6, pieces: KINDS.filter((kind) => kind !== 'x'), fixed: [] };
  const cut = solve(big, { budget: 1000 });
  assert.equal(cut.complete, false);
  assert.equal(cut.winner, null);
  assert.deepEqual(solve(rectBoard(6, 6)), { complete: true, winner: 'first', wins: 8, moves: 1024, move: { kind: 'l', cells: [4, 10, 16, 22, 23] }, positions: 0 });
  // 처음부터 놓을 곳이 없는 판은 나중에 두는 사람이 이긴다
  assert.equal(solve({ w: 5, h: 1, pieces: ['l'], fixed: [] }).winner, 'second');
});

test('지난 기록: 끝까지 한 판을 세고, 두 판 뒤에 "왜 그럴까?"가 열린다. 연달아 진 게임은 맨 뒤에서부터 센다', () => {
  const round = (id, more = {}) => ({ kind: 'round', id, format: 'pentogame', outcome: 'solved', ...more });
  assert.equal(finishedCount([]), 0);
  assert.equal(whyOpen([round('a', { winner: 'kid' })]), false);
  assert.equal(whyOpen([round('a', { winner: 'kid' }), round('b')]), true);
  assert.equal(finishedCount([round('a'), round('b', { side: true }), round('c', { outcome: 'solution' }), round('d', { format: 'pento' })]), 1);
  assert.equal(lostStreak([round('a', { winner: 'teacher' }), round('b', { winner: 'kid' }), round('c', { winner: 'teacher' }), round('d'), round('e', { winner: 'teacher' })]), 2);
});

test('선생님의 수에는 위 끝이 있다: 새 풀이 기록에 PLAY_BUDGET개까지만 적고, 넘으면 찾은 이기는 수나 아이가 놓을 수 있는 수가 가장 적게 남는 수를 둔다', async () => {
  const { PLAY_BUDGET, pickMove } = await import('../src/core/pentogame.js');
  const { createRng } = await import('../src/core/rng.js');
  const { LADDER, boardOf } = await import('../src/core/pentogame-ladder.js');
  assert.equal(PLAY_BUDGET, 40000);
  const count = (board, trail) => movesOf(board, trail).length;
  // 위 끝이 0이면 하나도 따지지 못한다: 아이가 놓을 수 있는 수가 가장 적게 남는 수(같으면 앞의 것)
  const board = rectBoard(6, 6);
  const first = { kind: 'i', cells: [0, 1, 2, 3, 4] };
  const quick = pickMove(board, [first], createRng(1), { budget: 0 });
  const least = Math.min(...movesOf(board, [first]).map((move) => count(board, [first, move])));
  assert.equal(count(board, [first, quick]), least);
  assert.deepEqual(pickMove(board, [first], createRng(9), { budget: 0 }), quick, '같은 자리에서는 같은 수(시드와 상관없이 하나뿐인 가장 적은 수)');
  // 다 따지지 못해도 찾은 이기는 수는 이기는 수다(큰 판의 첫 수 몇 개 뒤)
  const big = boardOf(LADDER[4].boards[1]);
  for (const move of movesOf(big, []).filter((_, at) => at % 90 === 0)) {
    if (replay(big, [move]).over) continue;
    const reply = pickMove(big, [move], createRng(2), { budget: 5000 });
    assert.ok(replay(big, [move, reply]).ok);
    const full = pickMove(big, [move], createRng(2));
    if (!moverWins(big, [move, full])) assert.ok(moverWins(big, [move]), '이기는 수를 두었으면 이길 수 있는 자리였다');
  }
  // 위 끝 안에서 다 따졌으면 위 끝이 없을 때와 같은 판정이다(작은 판)
  const small = rectBoard(4, 5);
  for (const move of movesOf(small, []).filter((_, at) => at % 41 === 0)) {
    if (replay(small, [move]).over) continue;
    const reply = pickMove(small, [move], createRng(4));
    assert.equal(moverWins(small, [move, reply]), !moverWins(small, [move]) ? true : false);
  }
});

test('끝난 판의 기록과 판정도 위 끝 안에서만 따진다. 넘으면 모른다(null)고 적고 말하지 않는다', () => {
  const six = { w: 6, h: 6, pieces: KINDS.filter((kind) => kind !== 'x'), fixed: [] };
  assert.equal(moverWins(six, [], { budget: 100 }), null);
  assert.equal(slipsOf(six, [{ kind: 'i', cells: [0, 1, 2, 3, 4] }], 'kid', { budget: 100 }), null);
  assert.deepEqual(slipsOf(rectBoard(5, 3), [{ kind: 'i', cells: [0, 1, 2, 3, 4] }], 'kid', { budget: 40000 }), [1]);
  assert.equal(solve(six, { budget: 100, count: false }).winner, null);
});
