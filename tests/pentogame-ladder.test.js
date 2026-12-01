// 번갈아 놓기 게임의 사다리 점검: 단계마다의 판, 판의 풀이(누가 이기는지, 한 수로 끝내는 수), 더 작은 판.
// 판의 풀이는 다른 방법(tests/helpers/brute-pentogame.js)으로 다시 구해 견준다. 큰 판(6×5, 6×6)은 풀이 프로그램과 다른 방법의 한두 수만 견준다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { GAME_SOLUTIONS, LADDER, MAKE_LEVEL, SMALL_GAMES, SMALL_LAST, TOP_LEVEL, boardOf, fixedOf, fixedText, generateBoard, nextSeed, rungOf, smallBoards, solutionOf } from '../src/core/pentogame-ladder.js';
import { KINDS, boardKey, checkBoard, moverWins, movesOf, replay, sameBoard, solve, teacherMove, winningMoves } from '../src/core/pentogame.js';
import { smallerPentogame } from '../src/core/smaller.js';
import { bruteFinishing, bruteMovesAt, brutePosition, bruteWinning } from './helpers/brute-pentogame.js';

const key = (move) => `${move.kind}${move.cells.join('.')}`;
const entriesOf = (rung) => [rung.first, rung.small, ...rung.boards].filter(Boolean);
const emptyOf = (board) => replay(board, []).empty;

test('사다리는 다섯 단계와 직접 만들기다', () => {
  assert.deepEqual(LADDER.map((rung) => [rung.level, rung.tag, rung.mode, rung.order]), [
    [1, 'basic', 'play', 'first'],
    [2, 'basic', 'last', null],
    [3, 'applied', 'side', 'choose'],
    [4, 'applied', 'center', 'first'],
    [5, 'challenge', 'big', 'first'],
    [6, 'challenge', 'make', 'choose'],
  ]);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
});

test('판의 글: 쟁반의 "*"는 처음부터 놓인 조각을 뺀 모두이고, 처음부터 놓인 조각은 맨 앞 칸의 차례다', () => {
  assert.deepEqual(boardOf([5, 3, 'xli']), { w: 5, h: 3, pieces: ['i', 'l', 'x'], fixed: [] });
  const board = boardOf([5, 5, '*', 'y16.17.18.19.22/l6.11.12.13.14']);
  assert.deepEqual(board.fixed.map((item) => item.kind), ['l', 'y']);
  assert.deepEqual(board.pieces, KINDS.filter((kind) => kind !== 'l' && kind !== 'y'));
  assert.equal(fixedText(fixedOf('l6.11.12.13.14/y16.17.18.19.22')), 'l6.11.12.13.14/y16.17.18.19.22');
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) for (const entry of entriesOf(rung)) assert.equal(checkBoard(boardOf(entry)), null, JSON.stringify(entry));
});

test('같은 번호는 늘 같은 판이고, 다음 번호는 방금 한 판과 다른 판이다. 풀이는 읽을 때 따진다', () => {
  for (let level = 1; level <= TOP_LEVEL; level++) {
    for (let seed = 1; seed <= 24; seed++) {
      const made = generateBoard(level, seed);
      assert.ok(sameBoard(made.board, generateBoard(level, seed).board));
      const next = nextSeed(level, seed);
      assert.ok(!sameBoard(generateBoard(level, next).board, made.board), `${level}단계 ${seed}번`);
    }
    assert.ok(sameBoard(generateBoard(level, 5, { small: true }).board, boardOf(rungOf(level).small)));
  }
  // 풀이는 판을 낼 때가 아니라 읽을 때 따진다(처음 화면은 판만 그린다)
  const descriptor = Object.getOwnPropertyDescriptor(generateBoard(5, 2), 'solution');
  assert.equal(typeof descriptor.get, 'function');
  assert.equal(generateBoard(1, 1).solution.winner, 'first');
});

test('1단계 번갈아 놓기: 모두 먼저 두는 사람이 이기는 판이다. 첫 판은 어디에 놓아도 이긴다', () => {
  const rung = rungOf(1);
  for (const entry of entriesOf(rung)) {
    const board = boardOf(entry);
    const winning = bruteWinning(board, []);
    const total = movesOf(board, []).length;
    assert.ok(winning.length > 0, JSON.stringify(entry));
    const solution = solutionOf(board, 'play');
    assert.deepEqual([solution.kind, solution.winner, solution.wins, solution.moves], ['game', 'first', winning.length, total], JSON.stringify(entry));
  }
  const first = boardOf(rung.first);
  assert.deepEqual([first.w, first.h, first.pieces.join('')], [5, 2, 'lpuyn']);
  assert.equal(bruteWinning(first, []).length, movesOf(first, []).length);
  // 그다음 판들은 첫 수 열 가운데 둘~넷쯤이 이긴다
  for (const entry of rung.boards) {
    const solution = solutionOf(boardOf(entry), 'play');
    assert.ok(solution.wins / solution.moves >= 0.15 && solution.wins / solution.moves <= 0.4, `${JSON.stringify(entry)} ${solution.wins}/${solution.moves}`);
  }
});

test('2단계 한 수로 끝내기: 판마다 한 수로 끝내는 수가 1~6가지이고 다른 방법과 같다. 처음부터 끝난 판은 없다', () => {
  const rung = rungOf(2);
  const counts = [];
  for (const entry of entriesOf(rung)) {
    const board = boardOf(entry);
    const finish = bruteFinishing(board, []);
    const now = brutePosition(board, []);
    const solution = solutionOf(board, 'last');
    assert.equal(solution.kind, 'last');
    assert.equal(solution.finish, finish.length, JSON.stringify(entry));
    assert.equal(solution.moves, bruteMovesAt(board, now.text, now.kinds).length, JSON.stringify(entry));
    assert.ok(finish.map(key).includes(key(solution.move)));
    assert.ok(finish.length >= 1 && finish.length <= 6, JSON.stringify(entry));
    assert.equal(replay(board, []).over, false);
    counts.push(`${finish.length}/${solution.moves}`);
  }
  // 첫 판은 놓을 수 있는 수가 14가지, 빈 5×3 판은 186가지 가운데 가운데 줄의 막대 하나
  assert.equal(counts[0], '3/14');
  const empty = boardOf([5, 3, '*']);
  assert.deepEqual(bruteFinishing(empty, []).map(key), ['i5.6.7.8.9']);
  assert.equal(solutionOf(empty, 'last').moves, 186);
});

test('3단계 먼저 할까 나중에 할까: 먼저 두는 사람이 이기는 판과 나중에 두는 사람이 이기는 판이 섞여 있다(다른 방법과 같다)', () => {
  const rung = rungOf(3);
  const winners = [];
  for (const entry of rung.boards) {
    const board = boardOf(entry);
    const brute = bruteWinning(board, []).length > 0 ? 'first' : 'second';
    assert.equal(solutionOf(board, 'game').winner, brute, JSON.stringify(entry));
    winners.push(brute);
  }
  assert.deepEqual(winners, ['second', 'first', 'second', 'first', 'second', 'first', 'second', 'first', 'second', 'first']);
  assert.equal(solutionOf(boardOf(rung.small), 'game').winner, 'second');
});

test('4단계 가운데 먼저 놓기: 모두 5×5 판이고, 이기는 첫 수는 가운데 줄의 막대 둘뿐이다', () => {
  const rung = rungOf(4);
  const centers = ['i10.11.12.13.14', 'i2.7.12.17.22'];
  entriesOf(rung).forEach((entry, at) => {
    const board = boardOf(entry);
    assert.deepEqual([board.w, board.h, board.pieces.includes('i')], [5, 5, true]);
    // 두 판은 다른 방법으로, 나머지는 풀이 프로그램으로
    const winning = at < 2 ? bruteWinning(board, []) : winningMoves(board, []);
    assert.deepEqual(winning.map(key).sort(), centers, JSON.stringify(entry));
  });
  assert.equal(rung.first[2], '*');
});

test('5단계 큰 판: 6×5, 6×6에 조각 한두 개가 놓인 판. 먼저 두는 아이에게 이기는 수가 있고(3~40%), 선생님은 빨리 둔다', () => {
  const rung = rungOf(5);
  for (const entry of entriesOf(rung)) {
    const board = boardOf(entry);
    const solution = solutionOf(board, 'big');
    assert.equal(solution.winner, 'first', JSON.stringify(entry));
    assert.ok(solution.wins / solution.moves >= 0.03 && solution.wins / solution.moves <= 0.4, `${JSON.stringify(entry)} ${solution.wins}/${solution.moves}`);
    assert.ok(board.fixed.length >= 1 && board.fixed.length <= 2);
  }
  for (const entry of rung.boards) assert.ok(entry[0] === 6 && entry[1] >= 5);
  // 첫 판은 다른 방법으로도 견준다
  const first = boardOf(rung.first);
  assert.equal(bruteWinning(first, []).length, solutionOf(first, 'big').wins);
  // 아이가 둔 뒤 선생님의 대답(첫 판들의 몇 수)
  for (const entry of rung.boards.slice(0, 3)) {
    const board = boardOf(entry);
    for (const move of movesOf(board, []).filter((_, at) => at % 61 === 0)) assert.ok(replay(board, [move]).over || teacherMove(board, [move], { level: 5, seed: 2, first: 'kid' }));
  }
});

test('더 작은 판: 게임 판은 잘 두면 이기는 쪽이 같고 빈칸이 적은 판, 한 수로 끝내기는 끝내는 수가 있는 더 작은 판이다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const entry of entriesOf(rung)) {
      const board = boardOf(entry);
      const list = smallBoards({ board, mode: rung.mode });
      for (const small of list) {
        assert.equal(checkBoard(small), null);
        assert.ok(emptyOf(small) < emptyOf(board) || (emptyOf(small) === emptyOf(board) && small.pieces.length < board.pieces.length), JSON.stringify(entry));
        if (rung.mode === 'last') assert.ok(bruteFinishing(small, []).length > 0);
        else assert.equal(bruteWinning(small, []).length > 0, solutionOf(board, 'game').winner === 'first', `${JSON.stringify(entry)} → ${JSON.stringify(small)}`);
      }
      for (const turn of [0, 1, 2]) {
        const made = smallerPentogame({ mode: rung.mode, board }, turn);
        if (list.length === 0) assert.equal(made, null);
        else assert.ok(sameBoard(made.board, list[turn % list.length]));
      }
    }
  }
  // 가장 작은 판(5×2, 첫 한 수로 끝내기 판)에는 더 작은 판이 없다
  assert.equal(smallerPentogame({ mode: 'play', board: boardOf([5, 2, 'lpuny']) }, 0), null);
  assert.equal(smallerPentogame({ mode: 'last', board: boardOf(SMALL_LAST[0]) }, 0), null);
  // 작은 판 목록에는 먼저 이기는 판과 나중에 이기는 판이 다 있다
  const winners = new Set(SMALL_GAMES.map((entry) => solutionOf(boardOf(entry), 'game').winner));
  assert.deepEqual([...winners].sort(), ['first', 'second']);
  assert.equal(smallerPentogame({ mode: 'play', board: null }), null);
});

test('미리 따져 둔 게임 판의 풀이(GAME_SOLUTIONS)는 사다리와 작은 판 목록의 게임 판 모두이고, 풀이 프로그램으로 다시 따진 값과 같다', () => {
  const entries = [...LADDER.filter((rung) => ['play', 'side', 'center', 'big'].includes(rung.mode)).flatMap(entriesOf), ...SMALL_GAMES];
  const keys = new Set(entries.map((entry) => boardKey(boardOf(entry))));
  assert.deepEqual([...keys].sort(), Object.keys(GAME_SOLUTIONS).sort());
  for (const entry of entries) {
    const board = boardOf(entry);
    const fresh = solve(board, { table: false });
    const [winner, wins, moves, move] = GAME_SOLUTIONS[boardKey(board)];
    assert.deepEqual([winner, wins, moves], [fresh.winner, fresh.wins, fresh.moves], JSON.stringify(entry));
    // 적어 둔 첫 수는 이기는 수다(가로가 긴 빈 판은 미리 따진 표의 수라 다시 따진 첫 수와 다를 수 있다)
    if (move === null) assert.equal(fresh.move, null);
    else assert.equal(moverWins(board, [fixedOf(move)[0]]), false, move);
  }
});
