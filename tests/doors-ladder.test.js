// 문지기와 문의 사다리: 단계마다 판의 꼴, 첫 판, 같은 번호는 같은 판, 더 작은 판, 직접 만든 판. 열린 문은 다른 방법(나누어 보기)으로 다시 센다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LADDER, LOCK_BOARDS, MAKE_FIRST, MAKE_LEVEL, MAKE_MAX, MAKE_MIN, SPECS, TOP_LEVEL, WHO_OTHER, WHO_SQUARE, generateBoard, madeBoard, nextSeed, rungOf, smallBoards } from '../src/core/doors-ladder.js';
import { ROW_MAX, checkBoard, sameBoard, solve } from '../src/core/doors.js';
import { SMALLER } from '../src/core/smaller.js';
import { bruteOpen, bruteSquare, bruteTouchers } from './helpers/brute-doors.js';

const SEEDS = 30;

test('사다리는 다섯 단계와 직접 만들기다', () => {
  assert.deepEqual(
    LADDER.map((rung) => [rung.level, rung.tag, rung.mode]),
    [
      [1, 'basic', 'walk'],
      [2, 'basic', 'odd'],
      [3, 'applied', 'guess'],
      [4, 'applied', 'who'],
      [5, 'challenge', 'lock'],
      [6, 'challenge', 'make'],
    ],
  );
  assert.equal(TOP_LEVEL, 5);
  assert.equal(MAKE_LEVEL, 6);
  assert.throws(() => rungOf(9));
  assert.throws(() => generateBoard(6, 1));
  assert.throws(() => generateBoard(1, 0));
});

test('단계마다의 판: 종류, 문의 수, 걷는 문지기. 열린 문과 문을 만지는 문지기는 나누어 보는 방법과 같다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { board } = generateBoard(rung.level, seed);
      assert.equal(checkBoard(board), null, `${rung.mode} ${seed}`);
      const solved = solve(board);
      assert.deepEqual(solved.open, bruteOpen(board));
      assert.equal(solved.count, bruteOpen(board).length);
      if (rung.mode === 'walk' || rung.mode === 'odd' || rung.mode === 'guess') {
        assert.equal(board.kind, rung.mode === 'guess' ? 'walk' : rung.mode);
        assert.equal(board.guess, rung.mode === 'guess');
        assert.equal(board.keep, 'all');
        assert.ok(board.n >= SPECS[rung.mode].doors[0] && board.n <= SPECS[rung.mode].doors[1], `${rung.mode} ${seed}`);
      }
      if (rung.mode === 'who') {
        assert.equal(board.kind, 'who');
        assert.ok([12, 16, ...WHO_SQUARE, ...WHO_OTHER].includes(board.door));
        assert.deepEqual(solved.touchers, bruteTouchers(board, board.door));
      }
      if (rung.mode === 'lock') {
        assert.equal(board.kind, 'lock');
        assert.ok(seed === 1 || LOCK_BOARDS.some((item) => item.n === board.n && item.keep === board.keep && item.upto === board.upto));
      }
    }
  }
});

test('첫 판: 문 열 개, 가린 문 열두 개, 짐작하는 문 서른 개, 12번 문(둘째 판은 16번), 문 백 개', () => {
  const first = (level, seed = 1) => generateBoard(level, seed).board;
  assert.deepEqual([first(1).kind, first(1).n], ['walk', 10]);
  assert.deepEqual(bruteOpen(first(1)), [1, 4, 9]);
  assert.deepEqual([first(2).kind, first(2).n], ['odd', 12]);
  assert.deepEqual([first(3).kind, first(3).n, first(3).guess], ['walk', 30, true]);
  assert.deepEqual(bruteOpen(first(3)), [1, 4, 9, 16, 25]);
  assert.deepEqual([first(4).kind, first(4).door], ['who', 12]);
  assert.deepEqual(bruteTouchers(first(4), 12), [1, 2, 3, 4, 6, 12]);
  assert.equal(first(4, 2).door, 16);
  assert.deepEqual([first(5).kind, first(5).n, first(5).keep], ['lock', 100, 'all']);
  assert.equal(bruteOpen(first(5)).length, 10);
  // 누가 만질까요?의 문 목록: 같은 수를 두 번 곱한 문과 그렇지 않은 문
  assert.ok(WHO_SQUARE.every(bruteSquare));
  assert.ok(WHO_OTHER.every((door) => !bruteSquare(door)));
});

test('열린 문은 몇 개일까요?의 판마다 열린 문의 수(나누어 보는 방법)', () => {
  const counts = LOCK_BOARDS.map((item) => bruteOpen({ kind: 'lock', ...item, door: 0, guess: false }).length);
  // 문 40, 50, 60, 80, 99개(모두), 1~2번 20·30개, 1~3번 20·30개, 1~4번 30개, 1~5번 30개, 홀수 번 20·30개, 짝수 번 20·30개
  assert.deepEqual(counts, [6, 7, 7, 8, 9, 10, 15, 10, 15, 18, 16, 7, 8, 3, 3]);
  for (const item of LOCK_BOARDS) assert.equal(checkBoard({ kind: 'lock', ...item, door: 0, guess: false }), null);
});

test('같은 번호는 늘 같은 판이고, 다음 번호는 방금 한 판과 다른 판이다. 작은 판은 문 여섯 개다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (const seed of [1, 2, 7]) {
      const a = generateBoard(rung.level, seed).board;
      assert.deepEqual(generateBoard(rung.level, seed).board, a);
      const next = nextSeed(rung.level, seed);
      assert.ok(next > seed);
      assert.ok(!sameBoard(generateBoard(rung.level, next).board, a));
    }
  }
  const small = generateBoard(1, 3, { small: true });
  assert.equal(small.small, true);
  assert.deepEqual([small.board.kind, small.board.n], ['walk', 6]);
  assert.equal(generateBoard(2, 1, { small: true }).small, false);
  assert.equal(nextSeed(MAKE_LEVEL, 4), 5);
});

test('더 작은 판: 같은 종류에 문이 적거나(10, 20, 6, 30개 가운데), 더 작은 문이다. 가장 작은 판은 더 작은 판이 없다', () => {
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) {
    for (let seed = 1; seed <= 12; seed++) {
      const { board } = generateBoard(rung.level, seed);
      const { yes, no } = smallBoards({ mode: rung.mode, board });
      assert.deepEqual(no, []);
      assert.ok(yes.length >= 1 && yes.length <= 2, `${rung.mode} ${seed}`);
      for (const item of yes) {
        assert.equal(checkBoard(item), null);
        assert.equal(item.kind, board.kind);
        assert.equal(item.guess, board.guess);
        assert.equal(item.keep, board.keep);
        assert.ok(item.n < board.n);
        if (board.kind === 'who') assert.equal(bruteSquare(item.door), bruteSquare(board.door));
        else assert.ok([10, 20, 6, 30].includes(item.n));
      }
      assert.deepEqual(SMALLER.doors({ mode: rung.mode, board }, 0), { board: yes[0] });
      assert.deepEqual(SMALLER.doors({ mode: rung.mode, board }, 1), { board: yes[1 % yes.length] });
    }
  }
  assert.deepEqual(smallBoards({ mode: 'walk', board: generateBoard(1, 1, { small: true }).board }).yes, []);
  assert.equal(SMALLER.doors({ mode: 'who', board: { kind: 'who', n: 4, keep: 'all', upto: 0, door: 4, guess: false } }), null);
  assert.equal(SMALLER.doors({ mode: 'who', board: { kind: 'who', n: 6, keep: 'all', upto: 0, door: 6, guess: false } }), null);
  // 1번부터 몇 번까지만 걷는 판은 그 문지기가 모두 걷도록 문을 그보다 적게 하지 않는다
  const upto = { kind: 'lock', n: 30, keep: 'upto', upto: 5, door: 0, guess: false };
  assert.deepEqual(smallBoards({ mode: 'lock', board: upto }).yes.map((item) => item.n), [10, 20]);
  assert.deepEqual(smallBoards({ mode: 'who', board: { kind: 'who', n: 36, keep: 'all', upto: 0, door: 36, guess: false } }).yes.map((item) => item.door), [16, 9]);
});

test('직접 만들기: 문은 2~100개, 서른 개까지는 문지기 되어 보기, 더 많으면 열린 문의 수를 맞히는 판', () => {
  assert.deepEqual([MAKE_MIN, MAKE_MAX], [2, 100]);
  assert.deepEqual(MAKE_FIRST, { n: 10, keep: 'all', upto: 0 });
  for (const n of [MAKE_MIN, ROW_MAX, ROW_MAX + 1, MAKE_MAX]) {
    for (const draft of [{ n, keep: 'all', upto: 0 }, { n, keep: 'upto', upto: 2 }, { n, keep: 'odd', upto: 0 }, { n, keep: 'even', upto: 0 }]) {
      const board = madeBoard(draft);
      assert.equal(checkBoard(board), null, JSON.stringify(draft));
      assert.equal(board.kind, n <= ROW_MAX ? 'walk' : 'lock');
      assert.equal(board.guess, false);
    }
  }
});
