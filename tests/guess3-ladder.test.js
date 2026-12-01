// 세 자리 맞히기의 사다리: 단계마다 판 번호 1~100의 판이 규격과 단계의 조건에 맞는지, 숨은 줄이 하나뿐이고 모든 줄이 꼭 필요한지를
// 다른 방법(tests/helpers/brute-guess3.js)으로 다시 센다. 물을 줄 고르기는 처음 남는 수와 하나로 좁혀지는 물음 수, 더 작은 판도 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ASK_SPEC, LADDER, MAKE_LEVEL, MAKE_SHAPES, SMALL_SPEC, SPECS, TOP_LEVEL, generateBoard, madeBoard, nextSeed, rungOf, smallBoards, smallerShape } from '../src/core/guess3-ladder.js';
import { MAX_ASKS, bestAsks, boardKey, checkBoard, offersFor, startAlive } from '../src/core/guess3.js';
import { smallerGuess3 } from '../src/core/smaller.js';
import { bruteAllNeeded, bruteSolve } from './helpers/brute-guess3.js';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);

/** 단계마다 판 번호 1~100의 판(한 번만 만든다) */
const BOARDS = new Map(LADDER.filter((rung) => rung.mode !== 'make').map((rung) => [rung.level, SEEDS.map((seed) => generateBoard(rung.level, seed).board)]));

test('사다리: 다섯 단계와 직접 만들기, 단계마다 표시가 있다', () => {
  assert.deepEqual(LADDER.map((rung) => rung.mode), ['zero', 'pair', 'wide', 'ask', 'four', 'make']);
  assert.deepEqual(LADDER.map((rung) => rung.tag), ['basic', 'basic', 'applied', 'applied', 'challenge', 'challenge']);
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(9));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('적힌 줄만 보고 맞히는 판: 숨은 줄이 하나뿐이고, 어느 줄을 빼도 둘 이상 남는다. 단계의 조건(줄 수, 0자리 줄)에 맞는다', () => {
  for (const rung of LADDER.filter((item) => SPECS[item.mode])) {
    const spec = SPECS[rung.mode];
    BOARDS.get(rung.level).forEach((board, index) => {
      const where = `${rung.level}단계 ${index + 1}번`;
      assert.equal(checkBoard(board), null, where);
      assert.equal(board.kind, 'table', where);
      assert.deepEqual([board.places, board.digits], [spec.places, spec.digits], where);
      assert.ok(board.clues.length >= spec.clues[0] && board.clues.length <= spec.clues[1], `${where}: 줄 ${board.clues.length}개`);
      assert.ok(bruteAllNeeded(board.places, board.digits, board.clues), `${where}: 숨은 줄이 하나뿐이고 모든 줄이 꼭 필요하다`);
      // 숨은 줄 그 자체(모든 자리가 맞는 줄)는 적지 않고, 같은 줄을 두 번 적지 않는다
      assert.ok(board.clues.every((clue) => clue.count < board.places), where);
      assert.equal(new Set(board.clues.map((clue) => clue.guess)).size, board.clues.length, where);
      const zeros = board.clues.filter((clue) => clue.count === 0).length;
      if (spec.zero === 'need') assert.ok(zeros >= 1 && zeros < board.clues.length, where);
      if (spec.zero === 'none') assert.equal(zeros, 0, where);
    });
  }
  // 첫 판: 0자리 판은 0자리 줄이 둘(자리마다 숫자가 둘씩 남는다), 다른 판은 줄이 가장 적다
  const first = BOARDS.get(1)[0];
  assert.equal(first.clues.filter((clue) => clue.count === 0).length, 2);
  assert.equal(bruteSolve(3, '1234', first.clues.filter((clue) => clue.count === 0)).length, 8);
  assert.equal(BOARDS.get(2)[0].clues.length, 3);
  assert.equal(BOARDS.get(3)[0].clues.length, 4);
  assert.equal(BOARDS.get(5)[0].clues.length, 5);
  // 사다리에 여러 가지 판이 나온다
  for (const level of [1, 2, 3, 5]) assert.ok(new Set(BOARDS.get(level).map(boardKey)).size >= 95, `${level}단계`);
});

test('물을 줄 고르기: 처음 남는 숨은 줄이 6~16개(첫 판은 9개). 가장 잘 가르는 줄을 차례로 물으면 하나로 좁혀진다', () => {
  const lefts = new Set();
  BOARDS.get(4).forEach((board, index) => {
    const where = `4단계 ${index + 1}번`;
    assert.equal(checkBoard(board), null, where);
    assert.equal(board.kind, 'ask', where);
    assert.deepEqual([board.places, board.digits], [ASK_SPEC.places, ASK_SPEC.digits], where);
    const alive = bruteSolve(board.places, board.digits, board.clues);
    assert.deepEqual(startAlive(board), alive, where);
    assert.ok(alive.length >= ASK_SPEC.left[0] && alive.length <= ASK_SPEC.left[1], `${where}: ${alive.length}개`);
    lefts.add(alive.length);
    const offers = offersFor(board, alive, 0);
    assert.ok(offers.length >= 2, where);
    const best = bestAsks(board);
    assert.equal(best.alive.length, 1, where);
    assert.ok(best.steps.length >= 2 && best.steps.length <= 3, `${where}: ${best.steps.length}번`);
    assert.ok(best.steps.length <= MAX_ASKS);
  });
  assert.equal(startAlive(BOARDS.get(4)[0]).length, 9);
  assert.ok(lefts.size >= 3);
});

test('같은 번호는 늘 같은 판이고, 다음 판 번호는 방금 한 판과 같은 판을 건너뛴다', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    assert.deepEqual(generateBoard(level, 7).board, BOARDS.get(level)[6]);
    for (const seed of [1, 2, 3]) {
      const next = nextSeed(level, seed);
      assert.ok(next > seed);
      assert.notEqual(boardKey(generateBoard(level, next).board), boardKey(generateBoard(level, seed).board));
    }
  }
  assert.equal(nextSeed(6, 4), 5);
});

test('수준 맞추기의 작은 판(맨 아래 단계): 두 자리, 숫자 1~4. 숨은 줄이 하나뿐이고 모든 줄이 꼭 필요하다', () => {
  for (const seed of SEEDS.slice(0, 30)) {
    const made = generateBoard(1, seed, { small: true });
    assert.equal(made.small, true);
    const { board } = made;
    assert.deepEqual([board.places, board.digits], [SMALL_SPEC.places, SMALL_SPEC.digits]);
    assert.ok(bruteAllNeeded(board.places, board.digits, board.clues), `${seed}번`);
    assert.ok(board.clues.some((clue) => clue.count === 0));
  }
  // 맨 아래 단계가 아니면 작은 판을 내지 않는다
  assert.equal(generateBoard(2, 1, { small: true }).small, false);
});

test('더 작은 판: 자리나 숫자가 적은 같은 종류의 판. 모두 되는 판이고 숨은 줄이 하나뿐이다. 두 자리 판에는 없다', () => {
  assert.deepEqual(smallerShape(4, '123456'), { places: 3, digits: '1234' });
  assert.deepEqual(smallerShape(3, '0123456789'), { places: 3, digits: '1234' });
  assert.deepEqual(smallerShape(3, '1234'), { places: 2, digits: '1234' });
  assert.equal(smallerShape(2, '1234'), null);
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    BOARDS.get(rung.level)
      .slice(0, 40)
      .forEach((board, index) => {
        const where = `${rung.level}단계 ${index + 1}번`;
        const origin = { mode: rung.mode, board };
        const lists = smallBoards(origin);
        assert.equal(lists.no.length, 0, where);
        assert.equal(lists.yes.length, 2, where);
        assert.notDeepEqual(lists.yes[0], lists.yes[1], `${where}: 이어서 여는 두 판은 다르다`);
        const shape = smallerShape(board.places, board.digits);
        for (const turn of [0, 1, 2, 3]) {
          const small = smallerGuess3(origin, turn);
          assert.ok(small, where);
          assert.deepEqual(small, smallerGuess3(origin, turn), `${where}: 같은 판에서는 같은 작은 판`);
          const { board: next } = small;
          assert.equal(checkBoard(next), null, where);
          assert.equal(next.kind, board.kind, where);
          assert.deepEqual([next.places, next.digits], [shape.places, shape.digits], where);
          // 될 수 있는 숨은 줄이 원래 판보다 적다
          assert.ok(next.digits.length ** next.places < board.digits.length ** board.places, where);
          if (next.kind === 'table') {
            assert.ok(bruteAllNeeded(next.places, next.digits, next.clues), `${where} ${turn}번째`);
            if (rung.mode === 'pair') assert.ok(next.clues.every((clue) => clue.count > 0), where);
          } else {
            const alive = bruteSolve(next.places, next.digits, next.clues);
            assert.ok(alive.length >= 3 && alive.length <= 6, where);
            assert.equal(bestAsks(next).alive.length, 1, where);
          }
        }
      });
  }
  // 두 자리 판과 규격에 맞지 않는 판에는 없다
  assert.equal(smallerGuess3({ mode: 'zero', board: generateBoard(1, 1, { small: true }).board }), null);
  assert.equal(smallerGuess3({ mode: 'zero', board: null }), null);
});

test('직접 만든 판: 고를 수 있는 꼴과, 같은 줄이면 늘 같은 판', () => {
  assert.equal(MAKE_SHAPES.length, 5);
  const clues = [{ guess: '123', count: 0 }, { guess: '231', count: 0 }, { guess: '312', count: 0 }];
  const board = madeBoard(3, '1234', clues);
  assert.equal(checkBoard(board), null);
  assert.deepEqual(madeBoard(3, '1234', clues), board);
  assert.deepEqual(bruteSolve(3, '1234', board.clues), ['444']);
});
