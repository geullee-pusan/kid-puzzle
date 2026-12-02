// 숫자 덩굴의 사다리: 단계마다의 판이 단계의 조건에 맞는지(풀이 프로그램과 다른 방법으로), 선생님이 1~4단계에서 늘 끝까지 따지고 두는지.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, MAKE_LEVEL, SMALL_GAMES, TOP_LEVEL, boardOf, generateBoard, nextSeed, rungOf, smallBoards, solutionOf, vineOf, vineText } from '../src/core/vine-ladder.js';
import { PLAY_BUDGET, boardKey, checkBoard, halfTurnOf, moveValues, movesOf, replay, seatValues, solve, teacherMove } from '../src/core/vine.js';
import { createRng, randInt, seedFrom } from '../src/core/rng.js';
import { smallerVine } from '../src/core/smaller.js';
import { bruteCopy, bruteFirstMoves, bruteValue, bruteWorst } from './helpers/brute-vine.js';

const entriesOf = (rung) => [rung.first, rung.small, ...rung.boards].filter(Boolean);
const emptyOf = (board) => board.w * board.h - board.stones.length - board.kid.length - board.teacher.length;

test('사다리: 다섯 단계와 직접 만들기. 단계마다 종류와 차례가 정해져 있다', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode, rung.order]),
    [
      [1, 'basic', 'play', 'first'],
      [2, 'applied', 'grow', 'first'],
      [3, 'applied', 'mirror', 'second'],
      [4, 'applied', 'twice', 'choose'],
      [5, 'challenge', 'big', 'first'],
      [6, 'challenge', 'make', 'choose'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(7));
  assert.throws(() => generateBoard(6, 1));
  for (const rung of LADDER.slice(0, 5)) for (const entry of entriesOf(rung)) assert.equal(checkBoard(boardOf(entry)), null, JSON.stringify(entry));
  assert.deepEqual(vineOf('5:3.0:1.1:2'), [[0, 1], [1, 2], [5, 3]]);
  assert.equal(vineText([[0, 1], [1, 2]]), '0:1.1:2');
});

test('1단계 덩굴 키우기: 모두 아이가 먼저 두어 둘 다 잘 두면 아이가 이기는 판이다. 첫 판은 아이가 어디에 적어도 이긴다', () => {
  const rung = rungOf(1);
  for (const entry of entriesOf(rung)) {
    const board = boardOf(entry);
    assert.equal(board.rule, 'one');
    assert.equal(solve(board, 'kid').value, 1, JSON.stringify(entry));
    if (emptyOf(board) <= 10) assert.equal(bruteValue(board, 'kid'), 1, JSON.stringify(entry));
  }
  const first = boardOf(rung.first);
  assert.equal(bruteWorst(first, 'kid'), 1);
  // 다른 판들은 아무렇게나 두면 질 수 있다
  for (const entry of rung.boards.filter((item) => boardOf(item).w * boardOf(item).h <= 12)) assert.ok(bruteWorst(boardOf(entry), 'kid') < 1, JSON.stringify(entry));
});

test('2단계 어디로 뻗을까: 실제 판에서 나온 자리이고, 아이 차례에 적을 수 있는 칸 3~4개 가운데 이기는 칸은 꼭 하나다(다른 방법으로)', () => {
  const rung = rungOf(2);
  for (const entry of entriesOf(rung)) {
    const board = boardOf(entry);
    assert.ok(board.kid.length >= 3 && board.teacher.length >= 3, JSON.stringify(entry));
    const brute = bruteFirstMoves(board, 'kid');
    assert.ok(brute.length >= 3 && brute.length <= 4, JSON.stringify(entry));
    assert.equal(brute.filter((item) => item.value === 1).length, 1, JSON.stringify(entry));
    assert.deepEqual(moveValues(board, 'kid', []), brute);
    // 풀이가 그 칸을 안다
    assert.equal(solutionOf(board).move, brute.find((item) => item.value === 1).cell);
  }
});

test('3단계 돌려도 같은 판: 반 바퀴 돌려도 같고 한가운데 칸이 열려 있지 않다. 선생님이 먼저 두고, 아이가 따라 적으면 늘 적을 수 있고 비긴다', () => {
  const rung = rungOf(3);
  for (const entry of entriesOf(rung)) {
    const board = boardOf(entry);
    assert.deepEqual(halfTurnOf(board), { same: true, openCenter: false }, JSON.stringify(entry));
    assert.deepEqual(seatValues(board), { first: 0, second: 0 }, JSON.stringify(entry));
    const copy = bruteCopy(board);
    assert.equal(copy.always, true, JSON.stringify(entry));
    assert.deepEqual([...copy.results], [0], JSON.stringify(entry));
    if (emptyOf(board) <= 10) assert.equal(bruteValue(board, 'teacher'), 0, JSON.stringify(entry));
  }
});

test('4단계 두 번씩 두기: 먼저 두는 쪽이 이기는 판과 나중에 두는 쪽이 이기는 판이 섞이고, 비기는 판은 없다', () => {
  const rung = rungOf(4);
  const kinds = new Set();
  for (const entry of entriesOf(rung)) {
    const board = boardOf(entry);
    assert.equal(board.rule, 'two');
    const seats = seatValues(board);
    assert.ok((seats.first === 1 && seats.second === -1) || (seats.first === -1 && seats.second === 1), JSON.stringify(entry));
    kinds.add(seats.first === 1 ? 'first' : 'second');
    if (emptyOf(board) <= 10) {
      assert.equal(bruteValue(board, 'kid'), seats.first, JSON.stringify(entry));
      assert.equal(bruteValue(board, 'teacher'), seats.second, JSON.stringify(entry));
    }
  }
  assert.deepEqual([...kinds].sort(), ['first', 'second']);
  // 판 번호 1은 빈 3×3 판: 한 칸씩이면 먼저 두는 쪽이, 두 칸씩이면 나중에 두는 쪽이 이긴다
  assert.equal(boardKey(boardOf(rung.first)), '3x3:two::0:1:8:1');
  assert.deepEqual(seatValues({ ...boardOf(rung.first), rule: 'one' }), { first: 1, second: -1 });
});

test('5단계 큰 판: 판을 두는 동안의 위 끝 안에서는 끝까지 따지지 못한다(누가 이기는지 말하지 않는다)', () => {
  const rung = rungOf(5);
  for (const entry of [rung.first, ...rung.boards]) {
    const board = boardOf(entry);
    assert.ok(board.w * board.h >= 20);
    const solution = solutionOf(board, { budget: PLAY_BUDGET });
    assert.equal(solution.seats.first, null, JSON.stringify(entry));
    assert.equal(solution.complete, false);
  }
});

test('1~4단계: 선생님이 둘 차례마다 위 끝 안에서 끝까지 따진다(판마다 한 판씩 아이가 아무렇게나 두어 본다)', () => {
  for (const rung of LADDER.slice(0, 4)) {
    for (const [index, entry] of entriesOf(rung).entries()) {
      const board = boardOf(entry);
      const firsts = rung.order === 'first' ? ['kid'] : rung.order === 'second' ? ['teacher'] : ['kid', 'teacher'];
      for (const first of firsts) {
        const rng = createRng(seedFrom('vine-ladder-test', rung.level, index, first));
        let trail = [];
        for (let guard = 0; guard < 40; guard++) {
          const now = replay(board, first, trail);
          if (now.over) break;
          if (now.mover === 'teacher') {
            assert.notEqual(moveValues(board, first, trail, { budget: PLAY_BUDGET }), null, `${JSON.stringify(entry)} ${trail}`);
            trail = [...trail, teacherMove(board, first, trail)];
          } else {
            const moves = movesOf(board, first, trail);
            trail = [...trail, moves[randInt(rng, 0, moves.length - 1)]];
          }
        }
        assert.equal(replay(board, first, trail).over, true);
      }
    }
  }
});

test('판 내기: 같은 번호는 늘 같은 판이고, 다음 번호는 다른 판이다. 작은 판을 낼 수 있다', () => {
  for (const rung of LADDER.slice(0, 5)) {
    for (let seed = 1; seed <= 12; seed++) {
      assert.equal(boardKey(generateBoard(rung.level, seed).board), boardKey(generateBoard(rung.level, seed).board));
      const next = nextSeed(rung.level, seed);
      assert.notEqual(boardKey(generateBoard(rung.level, next).board), boardKey(generateBoard(rung.level, seed).board));
    }
    assert.equal(boardKey(generateBoard(rung.level, 5, { small: true }).board), boardKey(boardOf(rung.small)));
    if (rung.first) assert.equal(boardKey(generateBoard(rung.level, 1).board), boardKey(boardOf(rung.first)));
  }
});

test('더 작은 판: 같은 규칙에서 빈칸이 더 적고 같은 꼴인 판이다', () => {
  for (const [index, entry] of SMALL_GAMES.entries()) assert.equal(checkBoard(boardOf(entry)), null, String(index));
  for (const rung of LADDER.slice(0, 5)) {
    const board = boardOf(rung.boards[0]);
    const list = smallBoards({ board, mode: rung.mode });
    for (const small of list) {
      assert.ok(emptyOf(small) < emptyOf(board));
      assert.equal(small.rule, board.rule);
      if (rung.mode === 'play' || rung.mode === 'big') assert.equal(solve(small, 'kid').value, 1);
      if (rung.mode === 'mirror') assert.deepEqual(halfTurnOf(small), { same: true, openCenter: false });
      if (rung.mode === 'grow') assert.equal(moveValues(small, 'kid', []).filter((item) => item.value === 1).length, 1);
      if (rung.mode === 'twice') assert.deepEqual(seatValues(small), seatValues(board));
    }
    if (rung.mode !== 'grow') assert.ok(list.length > 0, rung.mode);
  }
  // 어디로 뻗을까의 가장 작은 자리보다 작은 자리는 없다
  assert.deepEqual(smallBoards({ board: boardOf(rungOf(2).boards[0]), mode: 'grow' }), []);
  assert.ok(smallBoards({ board: boardOf(rungOf(2).boards[4]), mode: 'grow' }).length > 0);
  // 작은 판이 하나뿐이면 "작은 판 하나 더"로 같은 판을 또 내지 않는다
  const only = { board: boardOf(rungOf(1).first), mode: 'play' };
  assert.equal(smallBoards(only).length, 1);
  assert.notEqual(smallerVine(only, 0), null);
  assert.equal(smallerVine(only, 1), null);
  // 직접 만든 판: 먼저 둘 때와 나중에 둘 때의 값이 같은 판
  const made = boardOf([4, 4, [3, 6], 'two']);
  for (const small of smallBoards({ board: made, mode: 'made' })) assert.deepEqual(seatValues(small), seatValues(made));
});
